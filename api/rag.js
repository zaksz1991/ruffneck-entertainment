/**
 * RuffNeck RAG API — Vercel Serverless
 * GET/POST /api/rag?q=...
 *
 * Always: retrieve top chunks from knowledge base (works with zero API keys).
 * Optional: if GROQ_API_KEY or OPENAI_API_KEY is set in Vercel env, rewrite
 * answer with LLM grounded ONLY on retrieved context.
 */

const CORPUS = [
  {
    id: 'brand',
    title: 'About RuffNeck',
    text: 'RuffNeck Entertainment helps Nigerian SMEs get clients, skills, and systems with practical AI. CAC registration 3770977. SMEDAN certified. Est. 2022. Based in Kano, Nigeria. Remote delivery across Nigeria, Africa, and beyond.',
    links: [{ href: '/#about', label: 'About' }, { href: '/#founder', label: 'Founder' }]
  },
  {
    id: 'guide',
    title: 'Free AI prompts guide',
    text: 'Free download: 20 AI prompts for Nigerian businesses. Instant PDF via the homepage free guide section. No payment required for the free guide.',
    links: [{ href: '/#free-guide', label: 'Free guide' }]
  },
  {
    id: 'learn',
    title: 'RuffNeck Learn',
    text: 'RuffNeck Learn LMS: free course with free certificate on completion. Practical AI and digital skills for Nigerian professionals. https://ruffneck-lms.vercel.app',
    links: [{ href: 'https://ruffneck-lms.vercel.app', label: 'Open Learn' }, { href: '/#platforms', label: 'Platforms' }]
  },
  {
    id: 'store',
    title: 'Digital store',
    text: 'Digital store sells guides and templates. Pay in Nigerian naira via Flutterwave. Instant digital delivery. Path: /store. Product prices appear only on store pages.',
    links: [{ href: '/store', label: 'Browse store' }]
  },
  {
    id: 'pricing',
    title: 'Pricing policy',
    text: 'Published packages are on the Pricing section. Store prices are on /store. Custom project fees are never invented by the assistant. Book a free discovery call or WhatsApp for scoped work.',
    links: [
      { href: '/#pricing', label: 'Pricing' },
      { href: '/store', label: 'Store' },
      { href: 'https://calendly.com/hassanzakariyabiz/30min', label: 'Book call' }
    ]
  },
  {
    id: 'platforms-tools',
    title: 'Business tool platforms',
    text: 'Business tools: Learn (ruffneck-lms.vercel.app), Prospector (ruffneck-prospector.vercel.app), Exchange B2B (ruffneck-exchange.vercel.app), Connect (ruffneck-connect.vercel.app), Social Hub (ruffneck-social-hub.vercel.app), Digital Store /store.',
    links: [{ href: '/#platforms', label: 'All platforms' }]
  },
  {
    id: 'platforms-games',
    title: 'Games',
    text: 'Games: Kano Run (kano-run.vercel.app), Kano Keke (kano-keke.vercel.app), Calloria call centre sim (calloria.vercel.app).',
    links: [{ href: '/#platforms', label: 'Platforms' }]
  },
  {
    id: 'services',
    title: 'Services',
    text: 'Services: AI solutions and training, AI content, digital marketing, website development, design and branding, virtual assistance, customer support, operations and logistics, data management, computer and IT support, Microsoft Office and Excel, career services, business consultation.',
    links: [{ href: '/#services', label: 'Services' }]
  },
  {
    id: 'contact',
    title: 'Contact',
    text: 'Email ruffneckhassan@gmail.com. WhatsApp +234 803 380 7856. Free discovery call on Calendly https://calendly.com/hassanzakariyabiz/30min',
    links: [
      { href: 'https://wa.me/2348033807856', label: 'WhatsApp' },
      { href: 'https://calendly.com/hassanzakariyabiz/30min', label: 'Book call' },
      { href: '/#contact', label: 'Contact' }
    ]
  },
  {
    id: 'founder',
    title: 'Founder',
    text: 'Hassan Zakariya is Founder and CEO of RuffNeck Entertainment. Roles: Call Center Agent First Contact Clients Services Group at First Bank of Nigeria Plc (October 2026–Present); AI Technical Content Writing Intern / Platoon Leader at GAO Tek Inc (March–July 2026); Weighbridge Operator / Admin and Logistics Supervisor at Ilera Agro Processing Nigeria Limited Kano (2022–2026). B.Tech Management and Information Technology ATBU Second Class Upper 4.19 CGPA.',
    links: [{ href: '/#founder', label: 'Meet the Founder' }]
  },
  {
    id: 'path',
    title: 'How to start',
    text: 'Path: free guide or free Learn course first, then digital store in naira, then platforms for leads or community, then book a discovery call for hands-on support.',
    links: [{ href: '/#path', label: 'Full path' }, { href: '/#free-guide', label: 'Free guide' }]
  }
];

function tokenize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s+]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function retrieve(query, k = 4) {
  const qTokens = tokenize(query);
  if (!qTokens.length) return [];
  const qLower = String(query).toLowerCase();
  const scored = CORPUS.map((doc) => {
    const hay = (doc.title + ' ' + doc.text).toLowerCase();
    let score = 0;
    qTokens.forEach((w) => {
      if (hay.includes(w)) score += 2;
      if (doc.title.toLowerCase().includes(w)) score += 3;
    });
    if (qLower.length > 4 && hay.includes(qLower)) score += 5;
    return { doc, score };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}

function composeLocal(hits, query) {
  if (!hits.length) {
    return {
      answer:
        'No matching content in the knowledge base. Try: free guide, free course, store, platforms, services, WhatsApp, book a call, or pricing. For a custom quote use Calendly or WhatsApp — prices are never invented here.',
      sources: [],
      mode: 'local-empty'
    };
  }
  const q = String(query || '').toLowerCase();
  const priceAsk = /price|pricing|cost|how much|fee|rate|naira|₦/.test(q);
  const lines = hits.map((h, i) => `${i + 1}. ${h.doc.title}: ${h.doc.text}`);
  let answer = lines.join('\n\n');
  if (priceAsk) {
    answer +=
      '\n\nPricing note: only published store/pricing page amounts apply. Custom fees need a human call — not this chat.';
  }
  return {
    answer,
    sources: hits.map((h) => ({
      id: h.doc.id,
      title: h.doc.title,
      score: h.score,
      links: h.doc.links
    })),
    mode: 'local-retrieve'
  };
}

async function llmRewrite(query, hits) {
  const context = hits
    .map((h) => `[${h.doc.id}] ${h.doc.title}: ${h.doc.text}`)
    .join('\n');
  const system =
    'You are the RuffNeck Entertainment website assistant. Answer ONLY using the provided context. If the answer is not in the context, say you do not have that detail and suggest WhatsApp +234 803 380 7856 or booking a call. Never invent prices, fees, or product amounts. Keep answers under 120 words. Plain text only.';
  const userMsg = `Context:\n${context}\n\nQuestion: ${query}\n\nAnswer from context only:`;

  // xAI Grok — env name: GROK_API_KEY or XAI_API_KEY
  const grokKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (grokKey) {
    const res = await fetch('https://api.x.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + grokKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.GROK_MODEL || 'grok-3-mini',
        temperature: 0.2,
        max_tokens: 280,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userMsg }
        ]
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(function () { return ''; });
      throw new Error('Grok/xAI error ' + res.status + ' ' + errText.slice(0, 200));
    }
    const data = await res.json();
    const text = data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : null;
    return text ? String(text).trim() : null;
  }

  if (groqKey) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + groqKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        temperature: 0.2,
        max_tokens: 280,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userMsg }
        ]
      })
    });
    if (!res.ok) throw new Error('Groq error ' + res.status);
    const data = await res.json();
    return (data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : null);
  }

  if (openaiKey) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + openaiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.2,
        max_tokens: 280,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userMsg }
        ]
      })
    });
    if (!res.ok) throw new Error('OpenAI error ' + res.status);
    const data = await res.json();
    return (data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : null);
  }

  return null;
}


module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    let query = '';
    if (req.method === 'GET') {
      query = String(req.query.q || req.query.query || '');
    } else if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      query = String(body.q || body.query || '');
    } else {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    query = query.trim().slice(0, 300);
    if (!query) {
      res.status(400).json({ error: 'Missing query' });
      return;
    }

    const hits = retrieve(query, 4);
    const local = composeLocal(hits, query);

    let mode = local.mode;
    let answer = local.answer;

    try {
      const llm = await llmRewrite(query, hits);
      if (llm) {
        answer = llm;
        if (process.env.GROK_API_KEY || process.env.XAI_API_KEY) mode = 'rag-grok';
        else if (process.env.GROQ_API_KEY) mode = 'rag-groq';
        else if (process.env.OPENAI_API_KEY) mode = 'rag-openai';
        else mode = 'rag-llm';
      }
    } catch (e) {
      // Keep local answer if LLM fails
      mode = local.mode + '+llm-failed';
    }


    res.status(200).json({
      ok: true,
      query,
      answer,
      sources: local.sources,
      mode
    });
  } catch (e) {
    res.status(500).json({ error: 'RAG failed', detail: String(e && e.message) });
  }
};
