// Vercel Serverless Function: Higgsfield AI Billboard & Megaboard Generator
// Calls Open Higgsfield API (https://api.higgsfield.ai) using server-side HIGGSFIELD_API_KEY
// (or optional user-supplied session key) and polls until the artwork is ready.

const HF_BASE = 'https://api.higgsfield.ai';

async function hfJson(path, apiKey, body = null) {
  const res = await fetch(`${HF_BASE}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const err = new Error(data?.detail || data?.message || `Higgsfield HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Higgsfield-Key');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = (req.headers['x-higgsfield-key'] || process.env.HIGGSFIELD_API_KEY || process.env.HF_KEY || '').trim();
  if (!apiKey) {
    return res.status(503).json({
      error: 'HIGGSFIELD_API_KEY nie je nastavený na serveri (môžeš ho zadať v nastavení štúdia alebo na Verceli).',
      code: 'NO_KEY',
    });
  }

  try {
    const { prompt, aspectRatio = '16:9', model = 'bytedance/seedream/v4/text-to-image' } = req.body || {};
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Chýba prompt pre generovanie billboardu.' });
    }

    const submit = await hfJson(`/${model.replace(/^\/+/, '')}`, apiKey, {
      prompt: prompt.slice(0, 1800),
      aspect_ratio: aspectRatio,
      resolution: '2K',
    });

    const requestId = submit.request_id || submit.id;
    if (!requestId) {
      const directUrl = submit.images?.[0]?.url || submit.output?.url || submit.url;
      if (directUrl) return res.status(200).json({ imageUrl: directUrl, model });
      return res.status(502).json({ error: 'Higgsfield nevrátil request_id ani obrázok.', raw: submit });
    }

    const deadline = Date.now() + 52000;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1800));
      const st = await hfJson(`/requests/${requestId}/status`, apiKey);
      const status = (st.status || '').toLowerCase();
      if (status === 'completed' || status === 'succeeded') {
        const imageUrl =
          st.images?.[0]?.url ||
          st.output?.images?.[0]?.url ||
          st.result?.images?.[0]?.url ||
          st.output?.url ||
          st.url ||
          '';
        if (!imageUrl) return res.status(502).json({ error: 'Higgsfield dokončil úlohu bez URL obrázka.' });
        return res.status(200).json({ imageUrl, requestId, model });
      }
      if (status === 'failed' || status === 'canceled' || status === 'nsfw') {
        return res.status(422).json({ error: `Higgsfield vrátil stav: ${status}`, requestId });
      }
    }
    return res.status(202).json({ pending: true, requestId, statusUrl: `/requests/${requestId}/status` });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Chyba pri volaní Higgsfield AI.' });
  }
}
