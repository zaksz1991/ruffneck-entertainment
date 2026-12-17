/**
 * POST /api/exchange-request
 * Accepts Exchange sourcing briefs. Primary notify is WhatsApp from the browser.
 * Optional: set FORMSPREE_EXCHANGE_URL in Vercel env to also email the brief.
 */
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const name = String(body.name || '').trim().slice(0, 120);
    const email = String(body.email || '').trim().slice(0, 160);
    const phone = String(body.phone || '').trim().slice(0, 40);
    const category = String(body.category || '').trim().slice(0, 80);
    const brief = String(body.brief || '').trim().slice(0, 4000);

    if (!name || !email || !brief) {
      res.status(400).json({ error: 'name, email, and brief are required' });
      return;
    }

    const payload = {
      name,
      email,
      phone,
      category,
      brief,
      _subject: 'RuffNeck Exchange — new sourcing request',
      receivedAt: new Date().toISOString()
    };

    let emailed = false;
    const formspree = process.env.FORMSPREE_EXCHANGE_URL || process.env.FORMSPREE_URL || '';
    if (formspree) {
      const r = await fetch(formspree, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      emailed = r.ok;
    }

    res.status(200).json({
      ok: true,
      emailed,
      message: emailed
        ? 'Request received and emailed'
        : 'Request logged. Primary notify is WhatsApp from the form.'
    });
  } catch (e) {
    res.status(500).json({ error: 'Failed', detail: String(e && e.message) });
  }
};
