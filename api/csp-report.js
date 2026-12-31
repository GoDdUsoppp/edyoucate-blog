export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }

  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    if (raw) {
      let report = raw;
      try {
        report = JSON.parse(raw);
      } catch {
        // Keep raw body if non-JSON
      }
      console.warn('[CSP-Violation]', JSON.stringify(report));
    }
  } catch (err) {
    console.error('[CSP-Report-Error]', err?.message || err);
  }

  return res.status(204).end();
}
