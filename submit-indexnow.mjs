import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOST = 'blog.edyoucate.in';
const SITE_URL = `https://${HOST}`;
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH_LIMIT = 10000;

function resolveKeyFile() {
  if (process.env.INDEXNOW_KEY) {
    const key = process.env.INDEXNOW_KEY.trim();
    return { key, keyLocation: `${SITE_URL}/${key}.txt` };
  }

  const txtFiles = fs.readdirSync(__dirname).filter(f => /^[a-f0-9]{8,128}\.txt$/i.test(f));
  if (txtFiles.length === 0) {
    throw new Error('No IndexNow key file (*.txt) found in project root and INDEXNOW_KEY env var is not set.');
  }

  const file = txtFiles[0];
  const contentKey = fs.readFileSync(path.join(__dirname, file), 'utf-8').trim();
  const expectedKey = file.replace(/\.txt$/i, '');
  if (contentKey !== expectedKey) {
    throw new Error(`Key mismatch in ${file}: file content "${contentKey}" does not match filename "${expectedKey}".`);
  }

  return { key: contentKey, keyLocation: `${SITE_URL}/${file}` };
}

function extractLocsFromXml(xml) {
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
    .map(m => m[1].trim())
    .filter(Boolean);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const useLiveSitemap = args.includes('--live');
  const explicitUrls = args.filter(a => !a.startsWith('--'));

  const { key, keyLocation } = resolveKeyFile();

  let urls = [];
  if (explicitUrls.length > 0) {
    urls = explicitUrls;
  } else if (useLiveSitemap) {
    const res = await fetch(`${SITE_URL}/sitemap.xml`);
    if (!res.ok) throw new Error(`Failed to fetch live sitemap.xml: HTTP ${res.status}`);
    const xml = await res.text();
    urls = extractLocsFromXml(xml);
  } else {
    const sitemapPath = path.join(__dirname, 'sitemap.xml');
    if (!fs.existsSync(sitemapPath)) {
      throw new Error('Local sitemap.xml not found. Run "npm run build" first or pass --live.');
    }
    const xml = fs.readFileSync(sitemapPath, 'utf-8');
    urls = extractLocsFromXml(xml);
  }

  const validUrls = [...new Set(urls)].filter(u => u.startsWith(`${SITE_URL}/`));
  if (validUrls.length === 0) {
    throw new Error(`No valid URLs matching prefix ${SITE_URL}/ were found to submit.`);
  }

  for (let i = 0; i < validUrls.length; i += BATCH_LIMIT) {
    const batch = validUrls.slice(i, i + BATCH_LIMIT);
    const payload = {
      host: HOST,
      key,
      keyLocation,
      urlList: batch,
    };

    if (dryRun) {
      console.log('--- DRY RUN: IndexNow HTTP Request ---');
      console.log(`POST ${INDEXNOW_ENDPOINT}`);
      console.log('Content-Type: application/json; charset=utf-8');
      console.log(JSON.stringify(payload, null, 2));
      continue;
    }

    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    const bodyText = await res.text();
    console.log(`IndexNow response: HTTP ${res.status} ${res.statusText} (${batch.length} URLs submitted)`);
    if (bodyText.trim()) console.log('Response body:', bodyText.trim());

    if (res.status !== 200 && res.status !== 202) {
      throw new Error(`IndexNow submission failed with HTTP ${res.status}`);
    }
  }
}

main().catch(err => {
  console.error('❌ IndexNow error:', err.message);
  process.exit(1);
});
