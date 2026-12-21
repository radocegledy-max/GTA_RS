// Vercel Serverless Function: Pro Higgsfield AI Billboard & Megaboard Generator
// Calls Open Higgsfield API (https://api.higgsfield.ai), polls until ready, and proxies
// a CORS-safe base64 dataUrl so the client <canvas> can composite & export 2400px+ HD PNGs cleanly!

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

async function fetchAsDataUrl(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return '';
    const ct = r.headers.get('content-type') || 'image/jpeg';
    const buf = Buffer.from(await r.arrayBuffer());
    // Keep Vercel response safely under 4.2 MB limit
    if (buf.length > 3_200_000) return '';
    return `data:${ct};base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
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
    const {
      prompt,
      aspectRatio = '16:9',
      model = 'higgsfield-ai/soul/standard',
      inline = true,
    } = req.body || {};

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Chýba prompt pre generovanie billboardu.' });
    }

    const submit = await hfJson(`/${model.replace(/^\/+/, '')}`, apiKey, {
      prompt: prompt.slice(0, 1800),
      aspect_ratio: aspectRatio,
      resolution: '1080p',
    });

    const requestId = submit.request_id || submit.id;
    let imageUrl = submit.images?.[0]?.url || submit.output?.url || submit.url || '';

    if (requestId && !imageUrl) {
      const deadline = Date.now() + 52000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 1800));
        const st = await hfJson(`/requests/${requestId}/status`, apiKey);
        const status = (st.status || '').toLowerCase();
        if (status === 'completed' || status === 'succeeded') {
          imageUrl =
            st.images?.[0]?.url ||
            st.output?.images?.[0]?.url ||
            st.result?.images?.[0]?.url ||
            st.output?.url ||
            st.url ||
            '';
          break;
        }
        if (status === 'failed' || status === 'canceled' || status === 'nsfw') {
          return res.status(422).json({ error: `Higgsfield vrátil stav: ${status}`, requestId });
        }
      }
    }

    if (!imageUrl) {
      if (requestId) return res.status(202).json({ pending: true, requestId, statusUrl: `/requests/${requestId}/status` });
      return res.status(502).json({ error: 'Higgsfield nevrátil obrázok.', raw: submit });
    }

    const imageDataUrl = inline ? await fetchAsDataUrl(imageUrl) : '';
    return res.status(200).json({ imageUrl, imageDataUrl: imageDataUrl || undefined, requestId, model });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Chyba pri volaní Higgsfield AI.' });
  }
}
