import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import matter from 'gray-matter';
import { marked } from 'marked';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SITE_URL = 'https://blog.edyoucate.in';
const ARTICLES_PER_PAGE = 12;

function slugifyCategory(cat) {
  return String(cat || 'guides')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'guides';
}

const CATEGORY_REGISTRY = [
  {
    key: 'nios',
    label: 'NIOS',
    hubLabel: 'NIOS Guides',
    name: 'NIOS Open Schooling Guidance & Admissions',
    page1Filename: 'nios.html',
    subDirName: 'nios',
    templateFile: 'nios.html',
    gridPlaceholder: '<!-- INJECT:NIOS_GRID -->',
    baseTitle: 'NIOS Open Schooling Guidance & Admissions | edYOUcate Blog',
    baseDesc: 'Explore NIOS Class 10 and 12 admission pathways, on-demand examinations, subject planning, and credit transfer (TOC) with edYOUcate in Surat.',
    page1HeadingHtml: '<h1>NIOS<span class="highlight-blue">.</span></h1>',
    showEyebrow: false,
    defaultSubtitle: 'Deep dives, curriculum updates, and real academic advice for students navigating National Institute of Open Schooling.',
    headingAccentClass: 'highlight-blue',
    ogImage: 'uploads/og/nios-og.jpg',
    match: (cat) => String(cat || '').trim().toLowerCase() === 'nios',
  },
  {
    key: 'distance-learning',
    label: 'Distance Learning',
    hubLabel: 'Distance Learning',
    name: 'Distance & Online Degree Education Guidance',
    page1Filename: 'distance-learning.html',
    subDirName: 'distance-learning',
    templateFile: 'distance-learning.html',
    gridPlaceholder: '<!-- INJECT:DISTANCE_GRID -->',
    baseTitle: 'Distance & Online Degree Education Guidance | edYOUcate Blog',
    baseDesc: 'Compare UGC-DEB accredited online degrees, executive MBA courses, eligibility, fee structures, and university selection in Surat with edYOUcate.',
    page1HeadingHtml: '<h1>Distance Learning<span class="highlight-blue">.</span></h1>',
    showEyebrow: true,
    defaultSubtitle: 'Explore our latest stories, insights, and ideas on distance learning without the fluff.',
    headingAccentClass: 'highlight-blue',
    ogImage: 'uploads/og/distance-learning-og.jpg',
    match: (cat) => {
      const c = String(cat || '').trim().toLowerCase();
      return c === 'distance learning' || c === 'online & distance degrees';
    },
  },
  {
    key: 'career-guidance',
    label: 'Career Guidance',
    hubLabel: 'Career Guidance',
    name: 'Career Guidance After 10th & 12th',
    page1Filename: 'career-guidance.html',
    subDirName: 'career-guidance',
    templateFile: 'career-guidance.html',
    gridPlaceholder: '<!-- INJECT:CAREER_GRID -->',
    baseTitle: 'Career Guidance After 10th & 12th (2027 Guides) | edYOUcate Blog',
    baseDesc: 'Explore unbiased career guidance after 10th and 12th across Science (PCM/PCB), Commerce, Arts, and diplomas in Surat and across India with edYOUcate.',
    page1HeadingHtml: '<h1>Career Guidance<span class="highlight-blue">.</span></h1>',
    showEyebrow: true,
    defaultSubtitle: 'Clear 2027 career roadmaps for students after Class 10 and Class 12 across Science (PCM/PCB), Commerce, Arts, and skill-based diplomas.',
    headingAccentClass: 'highlight-blue',
    ogImage: 'uploads/og/career-guidance-og.jpg',
    match: (cat) => {
      const c = String(cat || '').trim().toLowerCase();
      return c === 'career guidance' || c === 'career';
    },
  },
];

function resolveCategoryConfig(categoryName) {
  for (const cfg of CATEGORY_REGISTRY) {
    if (cfg.match(categoryName)) return cfg;
  }
  const cleanLabel = String(categoryName || 'Guides').trim() || 'Guides';
  const slug = slugifyCategory(cleanLabel);
  return {
    key: slug,
    label: cleanLabel,
    hubLabel: cleanLabel,
    name: `${cleanLabel} Guides & Articles`,
    page1Filename: `${slug}.html`,
    subDirName: slug,
    templateFile: 'career-guidance.html',
    gridPlaceholder: '<!-- INJECT:CAREER_GRID -->',
    baseTitle: `${cleanLabel} Guides & Articles | edYOUcate Blog`,
    baseDesc: `Explore educational articles and practical guides on ${cleanLabel} by edYOUcate.`,
    page1HeadingHtml: '<h1>Career Guidance<span class="highlight-blue">.</span></h1>',
    showEyebrow: true,
    defaultSubtitle: `Explore practical articles and career insights in ${cleanLabel}.`,
    headingAccentClass: 'highlight-blue',
    ogImage: 'uploads/og/home-og.jpg',
    isDynamic: true,
    match: (cat) => slugifyCategory(cat) === slug,
  };
}

function normalizeIsoDate(val, fallback = '2026-01-01') {
  if (!val) return fallback;
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString().split('T')[0];
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parsed = new Date(s);
  return !isNaN(parsed.getTime()) ? parsed.toISOString().split('T')[0] : fallback;
}

const DEFAULT_AUTHOR = 'The edYOUcate Editorial Team';

const OFFICIAL_DOMAIN_LABELS = {
  'sdmis.nios.ac.in': 'NIOS Student Portal (SDMIS)',
  'nios.ac.in': 'National Institute of Open Schooling (NIOS) Official Portal',
  'deb.ugc.ac.in': 'UGC Distance Education Bureau (UGC-DEB) Portal',
  'ugc.gov.in': 'University Grants Commission (UGC)',
  'ncert.nic.in': 'NCERT Official Portal',
  'nta.ac.in': 'National Testing Agency (NTA)',
  'cuet.nta.nic.in': 'CUET (NTA) Official Portal',
  'aicte-india.org': 'All India Council for Technical Education (AICTE)',
  'education.gov.in': 'Ministry of Education, Government of India',
  'icai.org': 'Institute of Chartered Accountants of India (ICAI)',
  'icsi.edu': 'Institute of Company Secretaries of India (ICSI)',
  'consortiumofnlus.ac.in': 'Consortium of National Law Universities',
};

function inferTopicCluster(post) {
  if (post.topic_cluster) return String(post.topic_cluster).trim();
  const cat = String(post.category || '').toLowerCase();
  const slug = String(post.slug || '').toLowerCase();
  if (cat === 'career guidance' || slug.startsWith('career-')) {
    return 'Career Guidance After 10th & 12th';
  }
  if (cat === 'nios') {
    if (/(on-demand|ode|toc|transfer-of-credit|tma|practical|exam-registration|public-exam)/.test(slug)) {
      return 'NIOS Exams, ODE, TOC & TMA';
    }
    return 'NIOS Admissions & Eligibility';
  }
  if (/(ugc|recognition|cost|consultant)/.test(slug)) {
    return 'UGC-DEB Recognition & Costs';
  }
  return 'Online & Distance Degree Admissions';
}

function getOfficialDomainLabel(url) {
  try {
    const hostname = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    for (const [domain, label] of Object.entries(OFFICIAL_DOMAIN_LABELS)) {
      if (hostname === domain || hostname.endsWith('.' + domain)) {
        return label;
      }
    }
    return hostname;
  } catch (e) {
    return '';
  }
}

function resolveOfficialReferences(post, bodyHtml) {
  const seen = new Set();
  const refs = [];

  const addRef = (url, label) => {
    if (!url || !/^https:\/\//i.test(url)) return;
    const cleanUrl = url.replace(/#.*$/, '');
    if (seen.has(cleanUrl)) return;
    seen.add(cleanUrl);
    refs.push({ url: cleanUrl, label: label || getOfficialDomainLabel(cleanUrl) || cleanUrl });
  };

  if (Array.isArray(post.references)) {
    for (const item of post.references) {
      if (item && typeof item === 'object' && item.url) {
        addRef(String(item.url).trim(), item.label ? String(item.label).trim() : '');
      } else if (typeof item === 'string') {
        addRef(item.trim(), '');
      }
    }
  }

  const matches = bodyHtml.matchAll(/href="(https:\/\/[^"]+)"/gi);
  for (const m of matches) {
    const u = m[1];
    try {
      const host = new URL(u).hostname.replace(/^www\./, '').toLowerCase();
      if (Object.keys(OFFICIAL_DOMAIN_LABELS).some(d => host === d || host.endsWith('.' + d))) {
        addRef(u, '');
      }
    } catch (e) {
      // Ignore malformed href
    }
  }

  if (refs.length === 0) {
    const catKey = post.categoryCfg?.key;
    if (catKey === 'nios') {
      addRef('https://www.nios.ac.in/', OFFICIAL_DOMAIN_LABELS['nios.ac.in']);
      addRef('https://sdmis.nios.ac.in/', OFFICIAL_DOMAIN_LABELS['sdmis.nios.ac.in']);
    } else if (catKey === 'distance-learning') {
      addRef('https://deb.ugc.ac.in/', OFFICIAL_DOMAIN_LABELS['deb.ugc.ac.in']);
      addRef('https://www.ugc.gov.in/', OFFICIAL_DOMAIN_LABELS['ugc.gov.in']);
    } else {
      addRef('https://www.ugc.gov.in/', OFFICIAL_DOMAIN_LABELS['ugc.gov.in']);
      addRef('https://www.nta.ac.in/', OFFICIAL_DOMAIN_LABELS['nta.ac.in']);
      addRef('https://ncert.nic.in/', OFFICIAL_DOMAIN_LABELS['ncert.nic.in']);
    }
  }

  return refs.slice(0, 5);
}

function resolveServiceBridge(post) {
  const slug = String(post.slug || '').toLowerCase();
  const catKey = post.categoryCfg?.key;

  if (post.service_url && /^https?:\/\//i.test(post.service_url)) {
    return {
      eyebrow: 'RELATED SERVICE PAGE',
      title: 'Explore Structured Admission & Counselling Support',
      description: 'Compare eligibility, documents, and timelines on our dedicated guidance page, or review verified answers before applying.',
      primaryUrl: post.service_url,
      primaryLabel: 'View Matching Service Guide',
      secondaryUrl: '/faqs.html',
      secondaryLabel: 'Browse 120 FAQs',
    };
  }

  if (catKey === 'nios') {
    if (/(on-demand|ode|transfer-of-credit|toc|public-exam-vs-on-demand)/.test(slug)) {
      return {
        eyebrow: 'NIOS ON-DEMAND & CREDIT TRANSFER PATHWAY',
        title: 'Planning NIOS On-Demand Exams (ODE) or Transfer of Credit (TOC)?',
        description: 'Visit our dedicated NIOS ODE & TOC service page for eligibility frameworks, subject rules, and in-person guidance in Surat and Kamrej.',
        primaryUrl: 'https://www.edyoucate.in/nios-on-demand-exam/',
        primaryLabel: 'Explore NIOS ODE & TOC Support',
        secondaryUrl: '/faqs.html',
        secondaryLabel: 'Search NIOS FAQs',
      };
    }
    if (/(tma|practical|track|document|subject-selection)/.test(slug)) {
      return {
        eyebrow: 'NIOS STUDENT & EXAMINATION SUPPORT',
        title: 'Need Help With TMA Deadlines, Practicals, or Document Verification?',
        description: 'Review our NIOS Student Support guide covering Tutor Marked Assignments, practical hall tickets, and document checklist verification.',
        primaryUrl: 'https://www.edyoucate.in/nios-student-support/',
        primaryLabel: 'Explore NIOS Student Support',
        secondaryUrl: '/faqs.html',
        secondaryLabel: 'Search NIOS FAQs',
      };
    }
    if (/class-10/.test(slug)) {
      return {
        eyebrow: 'NIOS CLASS 10 PATHWAY',
        title: 'Looking for NIOS Class 10 Secondary Admission Guidance?',
        description: 'Check Class 10 eligibility rules, required documents, and transparent official fee details on our NIOS Class 10 page.',
        primaryUrl: 'https://www.edyoucate.in/nios-class-10-admission/',
        primaryLabel: 'NIOS Class 10 Admission Guide',
        secondaryUrl: '/faqs.html',
        secondaryLabel: 'Search NIOS FAQs',
      };
    }
    if (/class-12|class-11/.test(slug)) {
      return {
        eyebrow: 'NIOS CLASS 12 PATHWAY',
        title: 'Looking for NIOS Class 12 Senior Secondary Admission Guidance?',
        description: 'Review the 2-year gap requirement, stream combinations, and Senior Secondary admission checklist on www.edyoucate.in.',
        primaryUrl: 'https://www.edyoucate.in/nios-class-12-admission/',
        primaryLabel: 'NIOS Class 12 Admission Guide',
        secondaryUrl: '/faqs.html',
        secondaryLabel: 'Search NIOS FAQs',
      };
    }
    return {
      eyebrow: 'NIOS ADMISSION GUIDANCE IN SURAT & KAMREJ',
      title: 'Explore Complete NIOS Class 10 & 12 Counselling Services',
      description: 'Compare NIOS admission cycles, required documents, and independent counselling offices at Ghod Dod Road and Kamrej.',
      primaryUrl: 'https://www.edyoucate.in/',
      primaryLabel: 'Visit edYOUcate NIOS Hub',
      secondaryUrl: '/nios.html',
      secondaryLabel: 'All NIOS Guides',
    };
  }

  if (catKey === 'distance-learning') {
    if (/mba/.test(slug)) {
      return {
        eyebrow: 'UGC-DEB ONLINE & ODL MBA GUIDANCE',
        title: 'Comparing UGC-DEB Approved Online or Distance MBA Programmes?',
        description: 'Review MBA eligibility frameworks, duration, exam formats, and official UGC-DEB verification steps on online.edyoucate.in.',
        primaryUrl: 'https://online.edyoucate.in/online-mba/',
        primaryLabel: 'Explore Online MBA Guidance',
        secondaryUrl: '/faqs.html',
        secondaryLabel: 'Degree FAQs',
      };
    }
    if (/bca/.test(slug)) {
      return {
        eyebrow: 'UGC-DEB ONLINE BCA GUIDANCE',
        title: 'Exploring Online BCA Admission Requirements and Exam Formats?',
        description: 'View eligibility checks, programme duration, and official UGC-DEB verification steps for Online BCA on online.edyoucate.in.',
        primaryUrl: 'https://online.edyoucate.in/online-bca/',
        primaryLabel: 'Explore Online BCA Guidance',
        secondaryUrl: '/faqs.html',
        secondaryLabel: 'Degree FAQs',
      };
    }
    if (/bba/.test(slug)) {
      return {
        eyebrow: 'UGC-DEB UNDERGRADUATE MANAGEMENT & COMMERCE',
        title: 'Comparing Online BBA and Online B.Com Pathways?',
        description: 'Check eligibility criteria, fee comparisons, and university recognition verification on online.edyoucate.in.',
        primaryUrl: 'https://online.edyoucate.in/online-bba/',
        primaryLabel: 'Explore Online BBA Guidance',
        secondaryUrl: 'https://online.edyoucate.in/online-bcom/',
        secondaryLabel: 'Compare Online B.Com',
      };
    }
    if (/career-guidance-after-class-10/.test(slug)) {
      return {
        eyebrow: 'POST-CLASS 10 ACADEMIC & CAREER PATHWAYS',
        title: 'Need Structured Post-10th Stream or NIOS Open Schooling Clarity?',
        description: 'Explore 2027 career guides or speak with our independent counsellors in Surat and Kamrej.',
        primaryUrl: 'https://blog.edyoucate.in/career-guidance.html',
        primaryLabel: 'Explore Career Guidance Hub',
        secondaryUrl: 'https://www.edyoucate.in/',
        secondaryLabel: 'NIOS Open Schooling',
      };
    }
    if (/career-options-after-class-12|graduation-while-working/.test(slug)) {
      return {
        eyebrow: 'UNDERGRADUATE ONLINE & ODL PATHWAYS',
        title: 'Exploring Flexible UG Degree Options (BBA, BCA, B.Com, BA)?',
        description: 'Compare recognised online and ODL undergraduate programmes tailored for students and working professionals.',
        primaryUrl: 'https://online.edyoucate.in/ug-programmes/',
        primaryLabel: 'Explore Online UG Programmes',
        secondaryUrl: '/career-guidance.html',
        secondaryLabel: 'Career Guidance Hub',
      };
    }
    return {
      eyebrow: 'UGC-DEB ONLINE & DISTANCE EDUCATION HUB',
      title: 'Compare Recognised Online & ODL Degree Programmes',
      description: 'Explore UGC-DEB verification steps, Online vs ODL comparisons, and transparent fee disclosures for UG & PG degrees.',
      primaryUrl: 'https://online.edyoucate.in/',
      primaryLabel: 'Visit online.edyoucate.in',
      secondaryUrl: '/faqs.html',
      secondaryLabel: 'Browse 120 FAQs',
    };
  }

  // Career Guidance
  if (/after-10th/.test(slug)) {
    return {
      eyebrow: 'CAREER & STREAM COUNSELLING IN SURAT',
      title: 'Planning Your Next Step After Class 10?',
      description: 'Need help deciding between regular Class 11 streams or flexible NIOS Senior Secondary schooling? Book an independent counselling session.',
      primaryUrl: 'https://www.edyoucate.in/contact/surat/',
      primaryLabel: 'Visit Surat Counselling Centre',
      secondaryUrl: '/nios.html',
      secondaryLabel: 'Explore NIOS Pathways',
    };
  }

  return {
    eyebrow: 'POST-12TH DEGREE & CAREER COUNSELLING',
    title: 'Evaluating Degree Pathways or Work-Friendly Study Formats After 12th?',
    description: 'Explore flexible UGC-DEB recognised UG degrees alongside regular college or professional prep, or visit our Surat office for unbiased guidance.',
    primaryUrl: 'https://online.edyoucate.in/ug-programmes/',
    primaryLabel: 'Explore Online UG Programmes',
    secondaryUrl: 'https://www.edyoucate.in/contact/surat/',
    secondaryLabel: 'Surat Counselling Office',
  };
}

function renderArticleModules({ post, topicCluster, refs, serviceBridge, bodyHtml }) {
  const alreadyHasQuickAnswerHeading = /<h2[^>]*>\s*Quick Answer:/i.test(bodyHtml);
  const summaryText = post.summary ? String(post.summary).trim() : String(post.description || '').trim();
  const keySummaryBoxHtml = (!alreadyHasQuickAnswerHeading && summaryText)
    ? `
            <aside class="article-summary-card" aria-label="Key Article Summary">
                <div class="article-summary-header">
                    <span class="article-summary-label">KEY TAKEAWAY</span>
                    <span class="article-cluster-badge">${escapeAttr(topicCluster)}</span>
                </div>
                <p class="article-summary-text">${summaryText}</p>
            </aside>`
    : '';

  const sourcesHtml = refs.length > 0
    ? `
            <aside class="article-sources-box" aria-label="Official Sources and References">
                <h3>Official Sources &amp; Verification Portals</h3>
                <ul class="article-sources-list">
${refs.map(r => `                    <li><a href="${escapeAttr(r.url)}" target="_blank" rel="noopener noreferrer">${escapeAttr(r.label)}</a></li>`).join('\n')}
                </ul>
            </aside>`
    : '';

  const isPrimaryExternal = /^https?:\/\//i.test(serviceBridge.primaryUrl);
  const isSecondaryExternal = /^https?:\/\//i.test(serviceBridge.secondaryUrl);
  const primaryAttrs = isPrimaryExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
  const secondaryAttrs = isSecondaryExternal ? ' target="_blank" rel="noopener noreferrer"' : '';

  const serviceBridgeHtml = `
            <aside class="article-service-bridge" aria-label="Related edYOUcate Service Page">
                <div class="service-bridge-copy">
                    <span class="service-bridge-eyebrow">${escapeAttr(serviceBridge.eyebrow)}</span>
                    <h3>${serviceBridge.title}</h3>
                    <p>${serviceBridge.description}</p>
                </div>
                <div class="service-bridge-actions">
                    <a href="${escapeAttr(serviceBridge.primaryUrl)}" class="service-bridge-btn"${primaryAttrs}>${escapeAttr(serviceBridge.primaryLabel)}</a>
                    <a href="${escapeAttr(serviceBridge.secondaryUrl)}" class="service-bridge-faq-link"${secondaryAttrs}>${escapeAttr(serviceBridge.secondaryLabel)}</a>
                </div>
            </aside>`;

  return {
    keySummaryBoxHtml,
    articleBottomModulesHtml: `${sourcesHtml}\n${serviceBridgeHtml}`,
  };
}

function toRootUrl(relPath) {
  if (!relPath) return '/';
  if (/^https?:\/\//i.test(relPath)) return relPath;
  return relPath.startsWith('/') ? relPath : `/${relPath}`;
}

function renderPagination({ currentPage, totalPages, pageUrl, ariaLabel }) {
  if (totalPages <= 1) {
    return { headLinks: '', navHtml: '' };
  }

  const prevUrl = currentPage > 1 ? pageUrl(currentPage - 1) : null;
  const nextUrl = currentPage < totalPages ? pageUrl(currentPage + 1) : null;
  const headParts = [];
  if (prevUrl) headParts.push(`    <link rel="prev" href="${SITE_URL}${prevUrl}">`);
  if (nextUrl) headParts.push(`    <link rel="next" href="${SITE_URL}${nextUrl}">`);

  const items = [];
  if (prevUrl) {
    items.push(
      `<li><a class="page-link page-prev" href="${prevUrl}" rel="prev" aria-label="Previous page">&larr; Previous</a></li>`
    );
  } else {
    items.push(
      `<li><span class="page-link page-prev is-disabled" aria-disabled="true">&larr; Previous</span></li>`
    );
  }

  for (let p = 1; p <= totalPages; p++) {
    const url = pageUrl(p);
    if (p === currentPage) {
      items.push(
        `<li><a class="page-link is-active" href="${url}" aria-current="page" aria-label="Page ${p}">${p}</a></li>`
      );
    } else {
      const relAttr = p === currentPage - 1 ? ' rel="prev"' : p === currentPage + 1 ? ' rel="next"' : '';
      items.push(
        `<li><a class="page-link" href="${url}"${relAttr} aria-label="Page ${p}">${p}</a></li>`
      );
    }
  }

  if (nextUrl) {
    items.push(
      `<li><a class="page-link page-next" href="${nextUrl}" rel="next" aria-label="Next page">Next &rarr;</a></li>`
    );
  } else {
    items.push(
      `<li><span class="page-link page-next is-disabled" aria-disabled="true">Next &rarr;</span></li>`
    );
  }

  const navHtml = `
                <nav class="pagination-nav" aria-label="${escapeAttr(ariaLabel)}">
                    <ul class="pagination-list">
                        ${items.join('\n                        ')}
                    </ul>
                    <p class="pagination-status-text">Page ${currentPage} of ${totalPages}</p>
                </nav>`;

  return { headLinks: headParts.join('\n'), navHtml };
}

function buildCollectionJsonLd({ canonicalUrl, title, description, breadcrumbs }) {
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: title,
        description,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        inLanguage: 'en-IN',
        publisher: { '@id': 'https://www.edyoucate.in/#organization' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((crumb, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: crumb.name,
          item: crumb.item,
        })),
      },
    ],
  };
  return `<script type="application/ld+json">\n    ${JSON.stringify(ld, null, 2)}\n    </script>`;
}

function renderCatCard(post, idx, { showEyebrow = true, showDate = false } = {}) {
  const eyebrow = showEyebrow
    ? `\n                            <span class="cat-eyebrow">${escapeAttr(post.category.toUpperCase())}</span>`
    : '';
  const readTimeLabel = showDate
    ? `${formatDate(post.date)} &bull; ${escapeAttr(post.read_time || '11 MIN READ')}`
    : escapeAttr(post.read_time || '11 MIN READ');

  return `
                    <article class="cat-card" data-date="${post.date}">
                        <div class="cat-image">
                            <img src="${encodeURI(toRootUrl(post.image))}" alt="${escapeAttr(post.image_alt || post.title)}"${post.dimAttrs}${idx > 2 ? ' loading="lazy"' : ' fetchpriority="high"'}>
                        </div>
                        <div class="cat-meta-row">${eyebrow}
                            <span class="cat-read-time">${readTimeLabel}</span>
                        </div>
                        <h3><a href="/${post.slug}.html">${post.title}</a></h3>
                        <p>${post.description}</p>
                    </article>`;
}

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

    const normalizedDate = normalizeIsoDate(data.date, '2026-01-01');
    const normalizedModifiedDate = data.modified_date ? normalizeIsoDate(data.modified_date, normalizedDate) : '';
    const categoryCfg = resolveCategoryConfig(data.category);

    // Auto-generate missing 1200x630 JPG OG image from featured image for WhatsApp/X compatibility
    let resolvedOgImage = data.og_image;
    const defaultOgRel = `uploads/og/${data.slug}.jpg`;
    const targetOgRel = resolvedOgImage || defaultOgRel;
    if (data.image && !/^https?:\/\//i.test(targetOgRel)) {
      const targetOgAbs = path.join(__dirname, decodeURI(targetOgRel));
      const srcImgAbs = path.join(__dirname, decodeURI(data.image));
      if (!fs.existsSync(targetOgAbs) && fs.existsSync(srcImgAbs)) {
        try {
          const { default: sharp } = await import('sharp');
          fs.mkdirSync(path.dirname(targetOgAbs), { recursive: true });
          await sharp(srcImgAbs).resize(1200, 630, { fit: 'cover', position: 'centre' }).jpeg({ quality: 88 }).toFile(targetOgAbs);
          resolvedOgImage = targetOgRel;
          console.log(`🖼️ Auto-generated OG image: ${targetOgRel}`);
        } catch (err) {
          console.warn(`⚠️ Could not auto-generate OG image for ${data.slug}:`, err.message);
        }
      }
    }

    posts.push({
      ...data,
      og_image: resolvedOgImage || data.og_image,
      date: normalizedDate,
      modified_date: normalizedModifiedDate || undefined,
      categoryCfg,
      content,
      filename: file,
      imgMeta,
      dimAttrs,
      dateObj: new Date(normalizedDate)
    });
  }

  // Sort posts newest first
  posts.sort((a, b) => b.dateObj - a.dateObj);
  console.log(`📝 Processed ${posts.length} published articles.`);

  // Build ordered list of active categories (known order first, plus any newly added CMS categories)
  const activeCategoryMap = new Map();
  for (const cfg of CATEGORY_REGISTRY) {
    activeCategoryMap.set(cfg.key, cfg);
  }
  for (const p of posts) {
    if (!activeCategoryMap.has(p.categoryCfg.key)) {
      activeCategoryMap.set(p.categoryCfg.key, p.categoryCfg);
    }
  }
  const activeCategories = Array.from(activeCategoryMap.values());

  // 2. Load Templates
  const articleTpl = fs.readFileSync(path.join(templatesDir, 'article.html'), 'utf-8');
  const indexTpl = fs.readFileSync(path.join(templatesDir, 'index.html'), 'utf-8');
  const archiveTpl = fs.readFileSync(path.join(templatesDir, 'archive.html'), 'utf-8');

  // Remove stale generated pagination directories before regenerating
  for (const dir of new Set(['archive', ...activeCategories.map(c => c.subDirName)])) {
    fs.rmSync(path.join(__dirname, dir), { recursive: true, force: true });
  }

  // 3. Generate Individual Blog Pages
  for (const post of posts) {
    const rawHtml = await renderMarkdown(post.content);
    const responsiveTablesHtml = rawHtml.replace(/<table\b[\s\S]*?<\/table>/gi, '<div class="story-table-scroll">$&</div>');
    const renderedBody = replaceInlineFaIcons(responsiveTablesHtml);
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
    const authorName = post.author || DEFAULT_AUTHOR;
    const reviewerName = post.reviewed_by ? String(post.reviewed_by).trim() : '';
    const topicCluster = inferTopicCluster(post);
    const officialRefs = resolveOfficialReferences(post, finalBody);
    const serviceBridge = resolveServiceBridge(post);
    const { keySummaryBoxHtml, articleBottomModulesHtml } = renderArticleModules({
      post,
      topicCluster,
      refs: officialRefs,
      serviceBridge,
      bodyHtml: finalBody,
    });
    const catSlug = post.categoryCfg.page1Filename;
    const catLabel = post.categoryCfg.label;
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

    const blogPostingNode = {
      "@type": "BlogPosting",
      "@id": `${canonicalUrl}#article`,
      "headline": post.title,
      "description": post.description,
      "articleSection": post.category,
      "about": {
        "@type": "Thing",
        "name": topicCluster
      },
      "image": imageLd,
      "datePublished": publishedDate,
      "dateModified": modifiedDate,
      "inLanguage": "en-IN",
      "author": {
        "@type": "Organization",
        "@id": `${SITE_URL}/#editorial-team`,
        "name": authorName,
        "url": `${SITE_URL}/privacy-policy.html#editorial`,
        "parentOrganization": {
          "@id": "https://www.edyoucate.in/#organization"
        }
      },
      "publisher": {
        "@id": "https://www.edyoucate.in/#organization"
      },
      "publishingPrinciples": `${SITE_URL}/privacy-policy.html#editorial`,
      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": canonicalUrl
      },
      "isPartOf": {
        "@id": `${SITE_URL}/#blog`
      }
    };

    if (reviewerName) {
      blogPostingNode.reviewedBy = {
        "@type": "Organization",
        "name": reviewerName,
        "parentOrganization": {
          "@id": "https://www.edyoucate.in/#organization"
        }
      };
    }

    if (officialRefs.length > 0) {
      blogPostingNode.citation = officialRefs.map(r => r.url);
    }

    const jsonLdObj = {
      "@context": "https://schema.org",
      "@graph": [
        blogPostingNode,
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
              "name": catLabel,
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
                <a href="${catSlug}">${escapeAttr(catLabel)}</a>
                <span class="breadcrumb-sep" aria-hidden="true">/</span>
                <span aria-current="page">${escapeAttr(post.title)}</span>
            </nav>`;

    const dateModifiedLabel = post.modified_date && post.modified_date !== post.date
      ? ` &bull; UPDATED ${formatDate(post.modified_date)}`
      : '';

    const coverImageHtml = `<img src="${encodeURI(post.image)}" alt="${escapeAttr(imageAlt)}"${post.dimAttrs} fetchpriority="high">`;

    // Related stories strictly isolated to same category
    const relatedPosts = posts
      .filter(p => p.slug !== post.slug && p.categoryCfg.key === post.categoryCfg.key)
      .slice(0, 2);

    const relatedStoriesHtml = relatedPosts.map(rel => `
                <a href="${rel.slug}.html" class="sidebar-story-card">
                    <img src="${encodeURI(rel.image)}" alt="${escapeAttr(rel.image_alt || rel.title)}"${rel.dimAttrs} loading="lazy">
                    <div class="sidebar-story-content">
                        <h4>${rel.title}</h4>
                        <span class="sidebar-story-meta">${formatDate(rel.date)}</span>
                    </div>
                </a>`).join('\n');

    const reviewedByBar = reviewerName
      ? `\n                <span>REVIEWED BY ${escapeAttr(reviewerName.toUpperCase())}</span>`
      : '';
    const reviewedByNote = reviewerName
      ? ` and reviewed by <strong>${escapeAttr(reviewerName)}</strong>`
      : '';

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
      .replace(/{{AUTHOR}}/g, authorName.toUpperCase())
      .replace(/{{REVIEWED_BY_BAR}}/g, reviewedByBar)
      .replace(/{{REVIEWED_BY_NOTE}}/g, reviewedByNote)
      .replace(/{{DATE_FORMATTED}}/g, formatDate(post.date))
      .replace(/{{DATE_MODIFIED_LABEL}}/g, dateModifiedLabel)
      .replace(/{{COVER_IMAGE}}/g, coverImageHtml)
      .replace(/{{KEY_SUMMARY_BOX}}/g, keySummaryBoxHtml)
      .replace(/{{COVER_IMAGE_PRELOAD}}/g, `<link rel="preload" as="image" href="${encodeURI(post.image)}" fetchpriority="high">`)
      .replace(/{{IMAGE}}/g, encodeURI(post.image))
      .replace(/{{IMAGE_ALT}}/g, escapeAttr(imageAlt))
      .replace(/{{TOC_DESKTOP}}/g, desktopTocHtml)
      .replace(/{{TOC_MOBILE}}/g, mobileTocHtml)
      .replace(/{{CONTENT}}/g, finalBody)
      .replace(/{{ARTICLE_BOTTOM_MODULES}}/g, articleBottomModulesHtml)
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
                                    <span class="author">BY ${(heroPost.author || DEFAULT_AUTHOR).toUpperCase()}</span>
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
    author: p.author || DEFAULT_AUTHOR,
    category: p.category,
    date: formatDate(p.date),
    read_time: p.read_time || '11 MIN READ'
  })));

  const filterTabsHtml = [
    '                    <button class="filter-btn active" type="button">ALL STORIES</button>',
    ...activeCategories.map(cfg => `                    <button class="filter-btn" type="button">${escapeAttr(cfg.label)}</button>`)
  ].join('\n');

  const heroLcpPreload = heroPosts[0]
    ? `    <link rel="preload" as="image" href="${encodeURI(heroPosts[0].image)}" fetchpriority="high">`
    : '';

  let updatedIndex = indexTpl
    .replace('<!-- INJECT:HERO_LCP_PRELOAD -->', heroLcpPreload)
    .replace('<!-- INJECT:HERO_SECTION -->', heroSectionHtml)
    .replace('<!-- INJECT:FILTER_TABS -->', filterTabsHtml)
    .replace('<!-- INJECT:FEATURED_LARGE -->', featuredLargeHtml)
    .replace('<!-- INJECT:FEATURED_LIST -->', sidePostsHtml)
    .replace('<!-- INJECT:STORIES_GRID -->', gridPostsHtml)
    .replace('<!-- INJECT:ARCHIVE_COUNT -->', posts.length.toString())
    .replace('<!-- INJECT:POSTS_JSON -->', postsJson);

  fs.writeFileSync(path.join(__dirname, 'index.html'), updatedIndex, 'utf-8');
  console.log('✅ Generated homepage: index.html');

  const today = new Date().toISOString().split('T')[0];

  // Shared helper to generate paginated category pages (page 1 keeps legacy .html path; page 2+ at /<dir>/page/<n>/)
  function generatePaginatedCategory({
    cfg = {},
    catPosts,
    templateHtml,
    gridPlaceholder,
    categoryName,
    categoryLabel,
    page1Filename,
    subDirName,
    baseTitle,
    baseDesc,
    page1HeadingHtml,
    showEyebrow,
    defaultSubtitle,
    headingAccentClass,
  }) {
    const totalPages = Math.max(1, Math.ceil(catPosts.length / ARTICLES_PER_PAGE));
    const pageUrl = (p) => (p === 1 ? `/${page1Filename}` : `/${subDirName}/page/${p}/`);
    const sitemapEntries = [];

    for (let page = 1; page <= totalPages; page++) {
      const start = (page - 1) * ARTICLES_PER_PAGE;
      const slice = catPosts.slice(start, start + ARTICLES_PER_PAGE);
      const startNum = catPosts.length === 0 ? 0 : start + 1;
      const endNum = start + slice.length;
      const relUrl = pageUrl(page);
      const canonicalUrl = `${SITE_URL}${relUrl}`;

      const seoTitle = page === 1
        ? baseTitle
        : `${categoryName} — Page ${page} of ${totalPages} | edYOUcate Blog`;
      const seoDesc = page === 1
        ? baseDesc
        : `Page ${page} of ${totalPages} — Explore ${categoryLabel} guides ${startNum} to ${endNum} of ${catPosts.length} on edYOUcate Blog.`;

      const { headLinks, navHtml } = renderPagination({
        currentPage: page,
        totalPages,
        pageUrl,
        ariaLabel: `${categoryLabel} pagination`,
      });

      const summaryHtml = catPosts.length > 0
        ? `<div class="archive-meta-summary"><span>Showing ${startNum}&ndash;${endNum} of ${catPosts.length} ${escapeAttr(categoryLabel)} guides</span><span>Sorted newest to oldest &bull; Page ${page} of ${totalPages}</span></div>`
        : '';

      const gridHtml = slice.map((post, idx) => renderCatCard(post, idx, { showEyebrow })).join('\n');

      const breadcrumbs = [
        { name: 'Home', item: `${SITE_URL}/` },
        { name: categoryLabel, item: `${SITE_URL}/${page1Filename}` },
      ];
      if (page > 1) {
        breadcrumbs.push({ name: `Page ${page}`, item: canonicalUrl });
      }
      const jsonLdHtml = buildCollectionJsonLd({
        canonicalUrl,
        title: seoTitle,
        description: seoDesc,
        breadcrumbs,
      });

      let html = templateHtml
        .replace('<!-- INJECT:HEAD_PAGINATION -->', headLinks)
        .replace('<!-- INJECT:CATEGORY_SUMMARY -->', summaryHtml)
        .replace(gridPlaceholder, gridHtml)
        .replace('<!-- INJECT:CATEGORY_PAGINATION -->', navHtml);

      if (page > 1 || cfg.isDynamic) {
        const breadcrumbNav = page > 1
          ? `<a href="/">Home</a>\n                    <span class="breadcrumb-sep" aria-hidden="true">/</span>\n                    <a href="/${page1Filename}">${escapeAttr(categoryLabel)}</a>\n                    <span class="breadcrumb-sep" aria-hidden="true">/</span>\n                    <span class="breadcrumb-current">Page ${page}</span>`
          : `<a href="/">Home</a>\n                    <span class="breadcrumb-sep" aria-hidden="true">/</span>\n                    <span aria-current="page">${escapeAttr(categoryLabel)}</span>`;
        const pagedHeading = page > 1
          ? `<h1>${escapeAttr(categoryLabel)}<span class="${headingAccentClass}">.</span> <span class="archive-page-pill">Page ${page} of ${totalPages}</span></h1>`
          : `<h1>${escapeAttr(categoryLabel)}<span class="${headingAccentClass}">.</span></h1>`;
        const subText = page > 1 ? `Page ${page} of ${totalPages} &mdash; ${defaultSubtitle}` : defaultSubtitle;

        html = html
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeAttr(seoTitle)}</title>`)
          .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${escapeAttr(seoDesc)}">`)
          .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${canonicalUrl}">`)
          .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${escapeAttr(seoTitle)}">`)
          .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${escapeAttr(seoDesc)}">`)
          .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${canonicalUrl}">`)
          .replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${escapeAttr(seoTitle)}">`)
          .replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${escapeAttr(seoDesc)}">`)
          .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, jsonLdHtml)
          .replace(/<nav class="breadcrumb" aria-label="Breadcrumb">[\s\S]*?<\/nav>/, `<nav class="breadcrumb" aria-label="Breadcrumb">\n                    ${breadcrumbNav}\n                </nav>`)
          .replace(page1HeadingHtml, pagedHeading)
          .replace(/<div class="header-content">([\s\S]*?)<p>[\s\S]*?<\/p>/, `<div class="header-content">$1<p>${subText}</p>`);
      }

      const outPath = page === 1
        ? path.join(__dirname, page1Filename)
        : path.join(__dirname, subDirName, 'page', String(page), 'index.html');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, html, 'utf-8');
      console.log(`✅ Generated category page: ${page === 1 ? page1Filename : `${subDirName}/page/${page}/index.html`} (${slice.length} articles)`);

      sitemapEntries.push({
        loc: canonicalUrl,
        lastmod: slice[0]?.modified_date || slice[0]?.date || today,
      });
    }

    return sitemapEntries;
  }

  // 5 & 6. Generate Strictly Isolated Paginated Category Pages for all active categories
  const categorySitemapEntries = [];
  for (const cfg of activeCategories) {
    const catPosts = posts.filter(p => p.categoryCfg.key === cfg.key);
    const tplHtml = fs.readFileSync(path.join(templatesDir, cfg.templateFile), 'utf-8');
    const entries = generatePaginatedCategory({
      cfg,
      catPosts,
      templateHtml: tplHtml,
      gridPlaceholder: cfg.gridPlaceholder,
      categoryName: cfg.name,
      categoryLabel: cfg.label,
      page1Filename: cfg.page1Filename,
      subDirName: cfg.subDirName,
      baseTitle: cfg.baseTitle,
      baseDesc: cfg.baseDesc,
      page1HeadingHtml: cfg.page1HeadingHtml,
      showEyebrow: cfg.showEyebrow,
      defaultSubtitle: cfg.defaultSubtitle,
      headingAccentClass: cfg.headingAccentClass,
    });
    categorySitemapEntries.push(...entries);
  }

  // 7. Generate Crawlable Archive Pages (/archive/ and /archive/page/2/ ...)
  const totalArchivePages = Math.max(1, Math.ceil(posts.length / ARTICLES_PER_PAGE));
  const archivePageUrl = (p) => (p === 1 ? '/archive/' : `/archive/page/${p}/`);
  const archiveSitemapEntries = [];

  for (let page = 1; page <= totalArchivePages; page++) {
    const start = (page - 1) * ARTICLES_PER_PAGE;
    const slice = posts.slice(start, start + ARTICLES_PER_PAGE);
    const startNum = posts.length === 0 ? 0 : start + 1;
    const endNum = start + slice.length;
    const relUrl = archivePageUrl(page);
    const canonicalUrl = `${SITE_URL}${relUrl}`;

    const seoTitle = page === 1
      ? 'All Articles & Education Guides Archive | edYOUcate Blog'
      : `All Articles Archive — Page ${page} of ${totalArchivePages} | edYOUcate Blog`;
    const seoDesc = page === 1
      ? `Browse all ${posts.length} published guides on NIOS Open Schooling, UGC-DEB online and distance degrees, admissions, and career planning by edYOUcate.`
      : `Page ${page} of ${totalArchivePages} — Articles ${startNum} to ${endNum} of ${posts.length} education guides on NIOS Open Schooling and distance degrees.`;

    const { headLinks, navHtml } = renderPagination({
      currentPage: page,
      totalPages: totalArchivePages,
      pageUrl: archivePageUrl,
      ariaLabel: 'Article archive pagination',
    });

    const breadcrumbHtml = page === 1
      ? `<a href="/">Home</a>\n                    <span class="breadcrumb-sep" aria-hidden="true">/</span>\n                    <span class="breadcrumb-current">All Articles</span>`
      : `<a href="/">Home</a>\n                    <span class="breadcrumb-sep" aria-hidden="true">/</span>\n                    <a href="/archive/">All Articles</a>\n                    <span class="breadcrumb-sep" aria-hidden="true">/</span>\n                    <span class="breadcrumb-current">Page ${page}</span>`;

    const archiveHeading = page === 1
      ? 'All Articles<span class="highlight-red">.</span>'
      : `All Articles<span class="highlight-red">.</span> <span class="archive-page-pill">Page ${page} of ${totalArchivePages}</span>`;

    const archiveSubtitle = page === 1
      ? `Explore all ${posts.length} published educational guides sorted newest to oldest across NIOS Open Schooling and Distance Learning.`
      : `Page ${page} of ${totalArchivePages} &mdash; Articles ${startNum} to ${endNum} sorted newest to oldest.`;

    const archiveSummary = `<div class="archive-meta-summary"><span>Showing ${startNum}&ndash;${endNum} of ${posts.length} published articles</span><span>Sorted newest to oldest &bull; Page ${page} of ${totalArchivePages}</span></div>`;

    const breadcrumbs = [
      { name: 'Home', item: `${SITE_URL}/` },
      { name: 'All Articles', item: `${SITE_URL}/archive/` },
    ];
    if (page > 1) {
      breadcrumbs.push({ name: `Page ${page}`, item: canonicalUrl });
    }
    const jsonLdHtml = buildCollectionJsonLd({
      canonicalUrl,
      title: seoTitle,
      description: seoDesc,
      breadcrumbs,
    });

    const gridHtml = slice.map((post, idx) => renderCatCard(post, idx, { showEyebrow: true, showDate: true })).join('\n');

    const archiveTopicPillsHtml = activeCategories
      .map(cfg => `                        <a href="/${cfg.page1Filename}" class="archive-topic-pill">${escapeAttr(cfg.hubLabel)}</a>`)
      .join('\n');

    const archiveHtml = archiveTpl
      .replace(/{{SEO_TITLE}}/g, escapeAttr(seoTitle))
      .replace(/{{SEO_DESCRIPTION}}/g, escapeAttr(seoDesc))
      .replace(/{{CANONICAL_URL}}/g, canonicalUrl)
      .replace('{{PREV_NEXT_LINKS}}', headLinks)
      .replace('{{JSON_LD}}', jsonLdHtml)
      .replace('{{BREADCRUMB}}', breadcrumbHtml)
      .replace('<!-- INJECT:ARCHIVE_TOPIC_PILLS -->', archiveTopicPillsHtml)
      .replace('{{ARCHIVE_HEADING}}', archiveHeading)
      .replace('{{ARCHIVE_SUBTITLE}}', archiveSubtitle)
      .replace('{{ARCHIVE_SUMMARY}}', archiveSummary)
      .replace('{{ARCHIVE_GRID}}', gridHtml)
      .replace('{{ARCHIVE_PAGINATION}}', navHtml);

    const outPath = page === 1
      ? path.join(__dirname, 'archive', 'index.html')
      : path.join(__dirname, 'archive', 'page', String(page), 'index.html');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, archiveHtml, 'utf-8');
    console.log(`✅ Generated archive page: ${page === 1 ? 'archive/index.html' : `archive/page/${page}/index.html`} (${slice.length} articles)`);

    archiveSitemapEntries.push({
      loc: canonicalUrl,
      lastmod: slice[0]?.modified_date || slice[0]?.date || today,
    });
  }

  // 8. Generate sitemap.xml with truthful lastmod dates (including all archive & paginated category URLs)
  const latestHomeMod = posts[0]?.modified_date || posts[0]?.date || today;
  const sitemapEntries = [
    { loc: `${SITE_URL}/`, lastmod: latestHomeMod },
    ...archiveSitemapEntries,
    ...categorySitemapEntries,
    { loc: `${SITE_URL}/faqs.html`, lastmod: '2026-12-26' },
    { loc: `${SITE_URL}/privacy-policy.html`, lastmod: '2026-12-26' },
    ...posts.map(p => ({
      loc: `${SITE_URL}/${p.slug}.html`,
      lastmod: p.modified_date || p.date || today,
    })),
  ];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries.map(entry => `  <url>
    <loc>${entry.loc}</loc>
    <lastmod>${entry.lastmod}</lastmod>
  </url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), sitemapXml.trim(), 'utf-8');
  console.log(`✅ Generated sitemap: sitemap.xml (${sitemapEntries.length} URLs)`);

  // 9. Generate robots.txt (AI search crawlers allowed explicitly; model training crawlers unchanged pending owner approval)
  const robotsTxt = `User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: OAI-SearchBot
Allow: /

# Model training bots (e.g., GPTBot, Google-Extended, CCBot) remain governed
# by the default policy below until explicit owner approval is confirmed.
User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
  fs.writeFileSync(path.join(__dirname, 'robots.txt'), robotsTxt, 'utf-8');
  console.log('✅ Generated robots.txt');

  // 10. Generate dynamic llms.txt (machine-readable index for LLMs; optional discovery aid)
  const llmsCategoryList = activeCategories
    .map(cfg => `- [${cfg.hubLabel}](${SITE_URL}/${cfg.page1Filename}): ${cfg.baseDesc}`)
    .join('\n');

  const topPillarPosts = [
    ...posts.filter(p => p.categoryCfg.key === 'nios').slice(0, 4),
    ...posts.filter(p => p.categoryCfg.key === 'distance-learning').slice(0, 4),
    ...posts.filter(p => p.categoryCfg.key === 'career-guidance').slice(0, 4),
  ];
  const llmsGuidesList = topPillarPosts
    .map(p => `- [${p.title}](${SITE_URL}/${p.slug}.html): ${p.description}`)
    .join('\n');

  const llmsTxt = `# edYOUcate Blog

> Independent educational guides on NIOS Open Schooling, UGC-DEB recognised online & distance degrees, and career guidance after Class 10 and Class 12 by edYOUcate — A Great Place For Education (Surat & Kamrej, Gujarat, India).

**Important Disclosure**: edYOUcate is an independent education consultancy. It is not an official NIOS government study centre, examination board, or degree-awarding university. Official admissions, examinations, approvals, and certificates are governed strictly by NIOS and the respective UGC-DEB recognised universities.

- **Editorial Authorship**: ${DEFAULT_AUTHOR}
- **Editorial Standards & Corrections**: ${SITE_URL}/privacy-policy.html#editorial

## Connected edYOUcate Properties

- **NIOS Open Schooling Services**: https://www.edyoucate.in/
  - [NIOS Class 10 Admission](https://www.edyoucate.in/nios-class-10-admission/)
  - [NIOS Class 12 Admission](https://www.edyoucate.in/nios-class-12-admission/)
  - [NIOS On-Demand Exam (ODE) & TOC](https://www.edyoucate.in/nios-on-demand-exam/)
  - [NIOS TMA & Practical Support](https://www.edyoucate.in/nios-student-support/)
- **Online & Distance Degree Counselling**: https://online.edyoucate.in/
  - [Undergraduate (UG) Programmes](https://online.edyoucate.in/ug-programmes/) (BBA, BCA, B.Com, BA)
  - [Postgraduate (PG) Programmes](https://online.edyoucate.in/pg-programmes/) (MBA, MCA, M.Com, MA)
- **Education & Career Guidance Blog**: ${SITE_URL}/ (${posts.length} published guides)

## Primary Hubs & Archives

- [All Articles Archive](${SITE_URL}/archive/): Chronological paginated index of all ${posts.length} published guides.
${llmsCategoryList}
- [120-Question FAQ Knowledge Base](${SITE_URL}/faqs.html): Centralized Q&A hub covering NIOS admissions, ODE, TOC, TMA, UGC-DEB recognition, and career pathways.

## Featured & Recent Guides

${llmsGuidesList}

## Offices & Contact

- **Surat Head Office**: C-1 Purnima Society, Near Kotak House, Ghod Dod Road, Surat - 395007 (+91 8866230077)
- **Kamrej Branch Office**: 441, 4th Floor Kashi Plaza, Kamrej Char Rasta, Kamrej, Surat - 394180 (+91 8866230088)
- **Email**: info@edyoucate.in
`;
  fs.writeFileSync(path.join(__dirname, 'llms.txt'), llmsTxt, 'utf-8');
  console.log('✅ Generated llms.txt');

  console.log('🎉 Build completed successfully!');
}

build().catch(err => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
