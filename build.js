import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import matter from 'gray-matter';
import { marked } from 'marked';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SITE_URL = 'https://blog.edyoucate.in';

function escapeAttr(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getImageMetadata(relPath) {
  if (!relPath || relPath.startsWith('http')) return null;
  const fullPath = path.join(__dirname, relPath);
  if (!fs.existsSync(fullPath)) return null;
  try {
    const buf = fs.readFileSync(fullPath);
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), type: 'image/png' };
    }
    if (buf[0] === 0xFF && buf[1] === 0xD8) {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xFF) { i++; continue; }
        const marker = buf[i + 1];
        if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2) {
          return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7), type: 'image/jpeg' };
        }
        const len = buf.readUInt16BE(i + 2);
        i += 2 + len;
      }
    }
    if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8 ') {
        return { width: buf.readUInt16LE(26) & 0x3FFF, height: buf.readUInt16LE(28) & 0x3FFF, type: 'image/webp' };
      }
      if (chunk === 'VP8L') {
        const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
        return {
          width: ((b1 & 0x3F) << 8 | b0) + 1,
          height: ((b3 & 0xF) << 10 | b2 << 2 | (b1 & 0xC0) >> 6) + 1,
          type: 'image/webp'
        };
      }
      if (chunk === 'VP8X') {
        return {
          width: (buf[24] | (buf[25] << 8) | (buf[26] << 16)) + 1,
          height: (buf[27] | (buf[28] << 8) | (buf[29] << 16)) + 1,
          type: 'image/webp'
        };
      }
    }
  } catch (e) {
    // Ignore unreadable headers
  }
  return null;
}

function replaceInlineFaIcons(html) {
  const map = {
    'fa-arrow-up-right-from-square': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
    'fa-bookmark': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>'
  };
  return html.replace(/<i\s+class="([^"]*fa-(?:solid|brands|regular)[^"]*)"([^>]*)><\/i>/g, (match, cls, rest) => {
    const iconName = cls.split(/\s+/).find(c => map[c]);
    if (!iconName) return match;
    return `<i class="${cls} fa-svg-host"${rest} aria-hidden="true">${map[iconName]}</i>`;
  });
}

function formatEdition(dateStr) {
  if (!dateStr) return 'LATEST EDITION';
  const months = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'LATEST EDITION';
  return `${months[d.getUTCMonth()]} ${d.getUTCFullYear()} EDITION`;
}

// Helper to format date: "2026-10-18" -> "OCT 18, 2026"
function formatDate(dateStr) {
  if (!dateStr) return 'OCT 2026';
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr.toUpperCase();
  const month = months[d.getUTCMonth()];
  const day = d.getUTCDate();
  const year = d.getUTCFullYear();
  return `${month} ${day}, ${year}`;
}

// Frontmatter parser using gray-matter with automatic BOM stripping
function parseFrontmatter(fileContent) {
  // Strip UTF-8 Byte Order Mark (BOM) if present
  const cleanContent = fileContent.replace(/^\uFEFF/, '').trimStart();
  try {
    const parsed = matter(cleanContent);
    return { data: parsed.data || {}, content: parsed.content || '' };
  } catch (err) {
    console.warn('gray-matter error, using fallback:', err.message);
  }

  // Fallback regex frontmatter parser
  const match = cleanContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { data: {}, content: cleanContent };

  const yamlBlock = match[1];
  const content = match[2];
  const data = {};

  let currentKey = null;
  let inList = false;

  yamlBlock.split(/\r?\n/).forEach(line => {
    const listMatch = line.match(/^\s*-\s+(.*)$/);
    if (listMatch && inList && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(listMatch[1].replace(/^["']|["']$/g, '').trim());
      return;
    }

    const keyValMatch = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (keyValMatch) {
      currentKey = keyValMatch[1].trim();
      let val = keyValMatch[2].trim();
      if (val === '') {
        inList = true;
        data[currentKey] = [];
      } else {
        inList = false;
        if (val === 'true') data[currentKey] = true;
        else if (val === 'false') data[currentKey] = false;
        else data[currentKey] = val.replace(/^["']|["']$/g, '').trim();
      }
    }
  });

  return { data, content };
}

// Markdown to HTML converter
async function renderMarkdown(markdown) {
  try {
    if (typeof marked.parse === 'function') {
      return marked.parse(markdown);
    }
    if (typeof marked === 'function') {
      return marked(markdown);
    }
  } catch (e) {
    // Graceful fallback markdown compiler
  }

  // Regex fallback compiler
  let html = markdown
    // Headings
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    // Bold / Italic
    .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/gim, '<em>$1</em>')
    // Links
    .replace(/\[(.*?)\]\((.*?)\)/gim, '<a href="$2">$1</a>')
    // Paragraphs
    .split(/\r?\n\r?\n/)
    .map(p => {
      p = p.trim();
      if (!p) return '';
      if (p.startsWith('<h') || p.startsWith('<ul') || p.startsWith('<ol') || p.startsWith('<blockquote') || p.startsWith('<div')) return p;
      return `<p>${p}</p>`;
    })
    .filter(Boolean)
    .join('\n');

  return html;
}

// Add IDs and extract Headings for Table of Contents
function processHeadingsAndTOC(html) {
  let sectionIndex = 1;
  const tocEntries = [];

  const processedHtml = html.replace(/<h2([^>]*)>(.*?)<\/h2>/gi, (match, attrs, titleText) => {
    const cleanTitle = titleText.replace(/<[^>]+>/g, '').trim();
    // Don't duplicate ID if already exists
    let idMatch = attrs.match(/id=["'](.*?)["']/);
    let sectionId = idMatch ? idMatch[1] : `section-${sectionIndex++}`;

    // Skip reference heading from basic TOC numbering if it is official resources
    tocEntries.push({ id: sectionId, title: cleanTitle });

    if (!idMatch) {
      return `<h2 id="${sectionId}"${attrs}>${titleText}</h2>`;
    }
    return match;
  });

  const desktopTocHtml = tocEntries
    .map((entry, idx) => `                        <li><a href="#${entry.id}"${idx === 0 ? ' class="active"' : ''}>${entry.title}</a></li>`)
    .join('\n');

  const mobileTocHtml = tocEntries
    .map(entry => `                            <li><a href="#${entry.id}">${entry.title}</a></li>`)
    .join('\n');

  return { html: processedHtml, desktopTocHtml, mobileTocHtml };
}

async function build() {
  console.log('🚀 Starting edYOUcate Blog Static Site Generator...');

  const contentDir = path.join(__dirname, 'content', 'blog');
  const templatesDir = path.join(__dirname, 'templates');

  if (!fs.existsSync(contentDir)) {
    console.error(`❌ Content directory not found at: ${contentDir}`);
    process.exit(1);
  }

  // 1. Read all Markdown files
  const files = fs.readdirSync(contentDir).filter(f => f.endsWith('.md'));
  const posts = [];

  for (const file of files) {
    const filePath = path.join(contentDir, file);
    const raw = fs.readFileSync(filePath, 'utf-8');
    const { data, content } = parseFrontmatter(raw);

    if (data.status === 'draft') {
      console.log(`⏩ Skipping draft: ${file}`);
      continue;
    }

    if (!data.title || !data.slug) {
      console.warn(`⚠️ Warning: Post in ${file} is missing title or slug. Skipping.`);
      continue;
    }

    const imgMeta = getImageMetadata(data.image);
    const dimAttrs = imgMeta ? ` width="${imgMeta.width}" height="${imgMeta.height}"` : '';

    posts.push({
      ...data,
      content,
      filename: file,
      imgMeta,
      dimAttrs,
      dateObj: new Date(data.date || '2026-01-01')
    });
  }

  // Sort posts newest first
  posts.sort((a, b) => b.dateObj - a.dateObj);
  console.log(`📝 Processed ${posts.length} published articles.`);

  // 2. Load Templates
  const articleTpl = fs.readFileSync(path.join(templatesDir, 'article.html'), 'utf-8');
  const indexTpl = fs.readFileSync(path.join(templatesDir, 'index.html'), 'utf-8');
  const niosTpl = fs.readFileSync(path.join(templatesDir, 'nios.html'), 'utf-8');
  const distTpl = fs.readFileSync(path.join(templatesDir, 'distance-learning.html'), 'utf-8');

  // 3. Generate Individual Blog Pages
  for (const post of posts) {
    const renderedBody = replaceInlineFaIcons(await renderMarkdown(post.content));
    const { html: finalBody, desktopTocHtml, mobileTocHtml } = processHeadingsAndTOC(renderedBody);

    const canonicalUrl = `${SITE_URL}/${post.slug}.html`;
    const seoTitle = post.seo_title || `${post.title} | edYOUcate`;
    const seoDesc = post.seo_description || post.description;
    const ogImageRel = post.og_image || post.image;
    const ogImage = ogImageRel.startsWith('http') ? ogImageRel : `${SITE_URL}/${encodeURI(ogImageRel)}`;
    const ogImgMeta = post.og_image ? getImageMetadata(ogImageRel) : post.imgMeta;
    const imageAlt = post.image_alt || post.title;
    const publishedDate = post.date || '2026-10-18';
    const modifiedDate = post.modified_date || publishedDate;
    const catSlug = post.category.toLowerCase().includes('distance') ? 'distance-learning.html' : 'nios.html';
    const catUrl = `${SITE_URL}/${catSlug}`;

    const ogImageMetaTags = ogImgMeta
      ? `\n    <meta property="og:image:type" content="${ogImgMeta.type}">\n    <meta property="og:image:width" content="${ogImgMeta.width}">\n    <meta property="og:image:height" content="${ogImgMeta.height}">`
      : '';

    const ogTags = `
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="edYOUcate Blog">
    <meta property="og:locale" content="en_IN">
    <meta property="og:title" content="${escapeAttr(seoTitle)}">
    <meta property="og:description" content="${escapeAttr(seoDesc)}">
    <meta property="og:image" content="${ogImage}">
    <meta property="og:image:secure_url" content="${ogImage}">${ogImageMetaTags}
    <meta property="og:image:alt" content="${escapeAttr(imageAlt)}">
    <meta property="og:url" content="${canonicalUrl}">
    <meta property="article:published_time" content="${publishedDate}">
    <meta property="article:modified_time" content="${modifiedDate}">
    <meta property="article:section" content="${escapeAttr(post.category)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeAttr(seoTitle)}">
    <meta name="twitter:description" content="${escapeAttr(seoDesc)}">
    <meta name="twitter:image" content="${ogImage}">
    <meta name="twitter:image:alt" content="${escapeAttr(imageAlt)}">`;

    const imageLd = ogImgMeta
      ? {
          "@type": "ImageObject",
          "url": ogImage,
          "width": ogImgMeta.width,
          "height": ogImgMeta.height
        }
      : ogImage;

    const jsonLdObj = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          "@id": `${canonicalUrl}#article`,
          "headline": post.title,
          "description": post.description,
          "image": imageLd,
          "datePublished": publishedDate,
          "dateModified": modifiedDate,
          "inLanguage": "en-IN",
          "author": {
            "@type": "Organization",
            "name": post.author || "The edYOUcate Team",
            "url": "https://www.edyoucate.in/"
          },
          "publisher": {
            "@id": "https://www.edyoucate.in/#organization"
          },
          "mainEntityOfPage": {
            "@type": "WebPage",
            "@id": canonicalUrl
          },
          "isPartOf": {
            "@id": `${SITE_URL}/#blog`
          }
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [
            {
              "@type": "ListItem",
              "position": 1,
              "name": "Home",
              "item": `${SITE_URL}/`
            },
            {
              "@type": "ListItem",
              "position": 2,
              "name": post.category,
              "item": catUrl
            },
            {
              "@type": "ListItem",
              "position": 3,
              "name": post.title,
              "item": canonicalUrl
            }
          ]
        }
      ]
    };

    const jsonLd = `
    <script type="application/ld+json">
    ${JSON.stringify(jsonLdObj, null, 2)}
    </script>`;

    const breadcrumbHtml = `<nav class="breadcrumb" aria-label="Breadcrumb">
                <a href="/">Home</a>
                <span class="breadcrumb-sep" aria-hidden="true">/</span>
                <a href="${catSlug}">${escapeAttr(post.category)}</a>
                <span class="breadcrumb-sep" aria-hidden="true">/</span>
                <span aria-current="page">${escapeAttr(post.title)}</span>
            </nav>`;

    const dateModifiedLabel = post.modified_date && post.modified_date !== post.date
      ? ` &bull; UPDATED ${formatDate(post.modified_date)}`
      : '';

    const coverImageHtml = `<img src="${encodeURI(post.image)}" alt="${escapeAttr(imageAlt)}"${post.dimAttrs} fetchpriority="high">`;

    // Related stories in same category
    const relatedPosts = posts
      .filter(p => p.slug !== post.slug && p.category === post.category)
      .slice(0, 2);

    const relatedStoriesHtml = relatedPosts.map(rel => `
                <a href="${rel.slug}.html" class="sidebar-story-card">
                    <img src="${encodeURI(rel.image)}" alt="${escapeAttr(rel.image_alt || rel.title)}"${rel.dimAttrs} loading="lazy">
                    <div class="sidebar-story-content">
                        <h4>${rel.title}</h4>
                        <span class="sidebar-story-meta">${formatDate(rel.date)}</span>
                    </div>
                </a>`).join('\n');

    let outputHtml = articleTpl
      .replace(/{{SEO_TITLE}}/g, escapeAttr(seoTitle))
      .replace(/{{SEO_DESCRIPTION}}/g, escapeAttr(seoDesc))
      .replace(/{{CANONICAL_URL}}/g, canonicalUrl)
      .replace(/{{CANONICAL_URL_ENCODED}}/g, encodeURIComponent(canonicalUrl))
      .replace(/{{TITLE_ENCODED}}/g, encodeURIComponent(post.title))
      .replace(/{{OG_TAGS}}/g, ogTags)
      .replace(/{{JSON_LD}}/g, jsonLd)
      .replace(/{{BREADCRUMB}}/g, breadcrumbHtml)
      .replace(/{{CATEGORY}}/g, post.category.toUpperCase())
      .replace(/{{READ_TIME}}/g, post.read_time || '11 MIN READ')
      .replace(/{{TITLE}}/g, post.title)
      .replace(/{{SUBTITLE}}/g, post.description)
      .replace(/{{AUTHOR}}/g, (post.author || 'THE EDYOUCATE TEAM').toUpperCase())
      .replace(/{{DATE_FORMATTED}}/g, formatDate(post.date))
      .replace(/{{DATE_MODIFIED_LABEL}}/g, dateModifiedLabel)
      .replace(/{{COVER_IMAGE}}/g, coverImageHtml)
      .replace(/{{IMAGE}}/g, encodeURI(post.image))
      .replace(/{{IMAGE_ALT}}/g, escapeAttr(imageAlt))
      .replace(/{{TOC_DESKTOP}}/g, desktopTocHtml)
      .replace(/{{TOC_MOBILE}}/g, mobileTocHtml)
      .replace(/{{CONTENT}}/g, finalBody)
      .replace(/{{RELATED_STORIES}}/g, relatedStoriesHtml);

    const targetFile = path.join(__dirname, `${post.slug}.html`);
    fs.writeFileSync(targetFile, outputHtml, 'utf-8');
    console.log(`✅ Generated article page: ${post.slug}.html`);
  }

  // 4. Update Homepage (index.html)
  // Strictly chronological newest-to-oldest pipeline:
  // - Hero carousel cards always use H2 (the page has a stable site-topic H1 masthead)
  // - posts[0]: Newest post takes the big left card
  // - posts[1..3]: Next 3 posts move down through the right side list
  // - posts[4..end]: Oldest posts flow into the More Stories archive grid
  function formatHeroTitle(title) {
    const colonIdx = title.indexOf(':');
    if (colonIdx !== -1 && colonIdx < title.length - 1) {
      const firstPart = title.slice(0, colonIdx + 1);
      const secondPart = title.slice(colonIdx + 1).trim();
      return `${firstPart} <span class="highlight-blue">${secondPart}</span>`;
    }
    const words = title.trim().split(/\s+/);
    if (words.length > 3) {
      const splitAt = words.length - 2;
      return `${words.slice(0, splitAt).join(' ')} <span class="highlight-blue">${words.slice(splitAt).join(' ')}</span>`;
    }
    return title;
  }

  const heroPosts = posts.slice(0, Math.min(5, posts.length));
  const heroSlidesHtml = heroPosts.map((heroPost, idx) => {
    const imgAttrs = idx === 0
      ? `${heroPost.dimAttrs} fetchpriority="high"`
      : `${heroPost.dimAttrs} loading="lazy"`;
    return `
                    <div class="hero-slide">
                        <div class="hero-media-stage">
                            <img src="${encodeURI(heroPost.image)}" alt="${escapeAttr(heroPost.image_alt || heroPost.title)}" class="hero-bg-img"${imgAttrs}>
                        </div>
                        <div class="hero-card">
                            <div class="badge">FEATURED / ${heroPost.category.toUpperCase()}</div>
                            <h2 class="hero-slide-title">${formatHeroTitle(heroPost.title)}</h2>
                            <p>${heroPost.description}</p>
                            <div class="hero-card-footer">
                                <div class="meta">
                                    <span class="author">BY ${(heroPost.author || 'THE EDYOUCATE TEAM').toUpperCase()}</span>
                                    <span class="date">${formatDate(heroPost.date)} &bull; ${heroPost.read_time || '11 MIN READ'}</span>
                                </div>
                                <a href="${heroPost.slug}.html" class="btn-dark">READ GUIDE <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg></a>
                            </div>
                        </div>
                    </div>`;
  }).join('\n');

  const heroSectionHtml = `
                <div class="hero-track" id="heroTrack">
${heroSlidesHtml}
                </div>`;

  const featuredLarge = posts[0];
  const sidePosts = posts.slice(1, 4);
  const archivePosts = posts.slice(4);
  const gridPosts = archivePosts.length > 0 ? archivePosts : posts.slice(1, 5);

  const featuredLargeHtml = `
                <article class="featured-large-card">
                    <div class="card-image">
                        <div class="card-badge">${featuredLarge.category.toUpperCase()}</div>
                        <img src="${encodeURI(featuredLarge.image)}" alt="${escapeAttr(featuredLarge.image_alt || featuredLarge.title)}"${featuredLarge.dimAttrs} loading="lazy">
                    </div>
                    <div class="card-content">
                        <h3><a href="${featuredLarge.slug}.html">${featuredLarge.title} <svg class="arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg></a></h3>
                        <p>${featuredLarge.description}</p>
                        <div class="card-meta">${formatDate(featuredLarge.date)} &nbsp;&bull;&nbsp; ${featuredLarge.read_time || '11 MIN READ'}</div>
                    </div>
                </article>`;

  const sidePostsHtml = sidePosts.map((post, idx) => `
                    <article class="small-list-card">
                        <div class="small-card-image">
                            <div class="card-badge">${post.category.toUpperCase()}</div>
                            <img src="${encodeURI(post.image)}" alt="${escapeAttr(post.image_alt || post.title)}"${post.dimAttrs} loading="lazy">
                        </div>
                        <div class="small-card-content">
                            <span class="small-card-eyebrow">${post.category.toUpperCase()}</span>
                            <h4><a href="${post.slug}.html">${post.title} <svg class="arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg></a></h4>
                            <p>${post.description}</p>
                            <div class="card-meta">${formatDate(post.date)} &nbsp;&bull;&nbsp; ${post.read_time || '11 MIN READ'}</div>
                        </div>
                    </article>${idx < sidePosts.length - 1 ? '\n\n                    <div class="list-divider"></div>' : ''}`).join('\n');

  const gridPostsHtml = gridPosts.map(post => `
                <article class="story-card">
                    <div class="card-image">
                        <div class="card-badge">${post.category.toUpperCase()}</div>
                        <img src="${encodeURI(post.image)}" alt="${escapeAttr(post.image_alt || post.title)}"${post.dimAttrs} loading="lazy">
                    </div>
                    <div class="card-content">
                        <h3><a href="${post.slug}.html">${post.title} <svg class="arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg></a></h3>
                        <p>${post.description}</p>
                        <div class="card-meta">${formatDate(post.date)} &nbsp;&bull;&nbsp; ${post.read_time || '11 MIN READ'}</div>
                    </div>
                </article>`).join('\n');

  const postsJson = JSON.stringify(posts.map(p => ({
    title: p.title,
    slug: p.slug,
    description: p.description,
    image: p.image,
    image_alt: p.image_alt || p.title,
    image_width: p.imgMeta ? p.imgMeta.width : null,
    image_height: p.imgMeta ? p.imgMeta.height : null,
    author: p.author || 'The edYOUcate Team',
    category: p.category,
    date: formatDate(p.date),
    read_time: p.read_time || '11 MIN READ'
  })));

  const latestEdition = formatEdition(posts[0]?.date);

  let updatedIndex = indexTpl
    .replace('<!-- INJECT:HERO_SECTION -->', heroSectionHtml)
    .replace('<!-- INJECT:LATEST_EDITION -->', latestEdition)
    .replace('<!-- INJECT:FEATURED_LARGE -->', featuredLargeHtml)
    .replace('<!-- INJECT:FEATURED_LIST -->', sidePostsHtml)
    .replace('<!-- INJECT:STORIES_GRID -->', gridPostsHtml)
    .replace('<!-- INJECT:ARCHIVE_COUNT -->', posts.length.toString())
    .replace('<!-- INJECT:POSTS_JSON -->', postsJson);

  fs.writeFileSync(path.join(__dirname, 'index.html'), updatedIndex, 'utf-8');
  console.log('✅ Generated homepage: index.html');

  // 5. Update NIOS Category Page
  const niosPosts = posts.filter(p => p.category.toLowerCase() === 'nios');
  const niosGridHtml = niosPosts.map((post, idx) => `
                    <article class="cat-card" data-date="${post.date}">
                        <div class="cat-image">
                            <img src="${encodeURI(post.image)}" alt="${escapeAttr(post.image_alt || post.title)}"${post.dimAttrs}${idx > 2 ? ' loading="lazy"' : ' fetchpriority="high"'}>
                        </div>
                        <div class="cat-meta-row">
                            <span class="cat-read-time">${post.read_time || '11 MIN READ'}</span>
                        </div>
                        <h3><a href="${post.slug}.html">${post.title}</a></h3>
                        <p>${post.description}</p>
                    </article>`).join('\n');

  let updatedNios = niosTpl.replace('<!-- INJECT:NIOS_GRID -->', niosGridHtml);
  fs.writeFileSync(path.join(__dirname, 'nios.html'), updatedNios, 'utf-8');
  console.log('✅ Generated category page: nios.html');

  // 6. Update Distance Learning Category Page
  const distPosts = posts.filter(p => p.category.toLowerCase().includes('distance'));
  const distGridHtml = distPosts.map((post, idx) => `
                    <article class="cat-card" data-date="${post.date}">
                        <div class="cat-image">
                            <img src="${encodeURI(post.image)}" alt="${escapeAttr(post.image_alt || post.title)}"${post.dimAttrs}${idx > 2 ? ' loading="lazy"' : ' fetchpriority="high"'}>
                        </div>
                        <div class="cat-meta-row">
                            <span class="cat-eyebrow">DISTANCE LEARNING</span>
                            <span class="cat-read-time">${post.read_time || '12 MIN READ'}</span>
                        </div>
                        <h3><a href="${post.slug}.html">${post.title}</a></h3>
                        <p>${post.description}</p>
                    </article>`).join('\n');

  let updatedDist = distTpl.replace('<!-- INJECT:DISTANCE_GRID -->', distGridHtml);
  fs.writeFileSync(path.join(__dirname, 'distance-learning.html'), updatedDist, 'utf-8');
  console.log('✅ Generated category page: distance-learning.html');

  // 7. Generate sitemap.xml with truthful lastmod dates
  const today = new Date().toISOString().split('T')[0];
  const latestHomeMod = posts[0]?.modified_date || posts[0]?.date || today;
  const latestNiosMod = niosPosts[0]?.modified_date || niosPosts[0]?.date || latestHomeMod;
  const latestDistMod = distPosts[0]?.modified_date || distPosts[0]?.date || latestHomeMod;

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${latestHomeMod}</lastmod>
  </url>
  <url>
    <loc>${SITE_URL}/nios.html</loc>
    <lastmod>${latestNiosMod}</lastmod>
  </url>
  <url>
    <loc>${SITE_URL}/distance-learning.html</loc>
    <lastmod>${latestDistMod}</lastmod>
  </url>
  <url>
    <loc>${SITE_URL}/faqs.html</loc>
    <lastmod>2026-12-26</lastmod>
  </url>
  <url>
    <loc>${SITE_URL}/privacy-policy.html</loc>
    <lastmod>2026-12-26</lastmod>
  </url>
${posts.map(p => `  <url>
    <loc>${SITE_URL}/${p.slug}.html</loc>
    <lastmod>${p.modified_date || p.date || today}</lastmod>
  </url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), sitemapXml.trim(), 'utf-8');
  console.log('✅ Generated sitemap: sitemap.xml');

  // 8. Generate robots.txt
  const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
  fs.writeFileSync(path.join(__dirname, 'robots.txt'), robotsTxt, 'utf-8');
  console.log('✅ Generated robots.txt');

  console.log('🎉 Build completed successfully!');
}

build().catch(err => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
