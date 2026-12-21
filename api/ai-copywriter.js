// Vercel Serverless Function: Senior Slovak OOH Creative Director Copywriter
// Calls Anthropic Claude (or OpenAI / Gemini fallback) to generate real agency-grade
// Slovak OOH billboard concepts (short punchy 3-6 word headlines readable at 70 km/h +
// commercial photography art direction with explicit copy space for Higgsfield Soul).

function extractJsonArray(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const {
    brandName = 'Značka',
    tagline = '',
    manualNotes = '',
    brief = '',
    tone = 'odvazny',
    colors = [],
    count = 4,
  } = req.body || {};

  const toneDesc = {
    odvazny: 'odvážny, vtipný, sebavedomý agentúrny slovenský humor (ako Zaraguza / Wiktor Leo Burnett), bez trápnych klišé',
    premiovy: 'čistý, luxusný, minimalistický, sebavedomý editorial štýl (ako Apple / Audi / prémiová klinika)',
    akcny: 'priamy, úderný predajný / promo OOH štýl s jasným benefitom alebo číslom, čitateľný za 1,5 sekundy',
    lokalny: 'chytrý lokálny gemerský / Rimavská Sobota insight bez gýču, moderný mestský štýl',
  }[tone] || 'odvážny, moderný agentúrny slovenský OOH štýl';

  const systemPrompt = `Si špičkový slovenský Creative Director a OOH art director z top európskej reklamnej agentúry.
Navrhuješ reálne vonkajšie billboardy (Euroboard 510×240 cm, Megaboard, štítová stena), ktoré sa dajú reálne vytlačiť a použiť v kampani.
Pravidlá OOH dokonalosti:
1. "headline" MUSÍ mať maximálne 2 až 6 úderných slovenských slov (čitateľné z auta pri 70 km/h za 1,5 sekundy!). Žiadne dlhé vety!
2. "kicker" je 2–3 slovný nadtitulok (VEĽKÝMI PÍSMENAMI).
3. "subline" je krátky 1-riadkový konkrétny benefit/ponuka (max 42 znakov).
4. "badge" je krátky 1–2 slovný highlight (napr. "1 000 Mbit/s", "BEZ ČAKANIA", "OD 0 €", "NOVINKA", alebo "" ak sa nehodí).
5. "cta" je čistý kontakt / web / výzva (max 28 znakov).
6. "layout" vyber presne jednu z hodnôt: "split_editorial", "cinematic_scrim", "swiss_diagonal", "luxury_frame", "big_promo", "poster_bold".
7. "artDirection" je špičkový anglický fotografický brief pre Higgsfield Soul (commercial editorial studio photography, clean negative space on the left half for typography, zero text, zero letters, zero logos, zero weird surreal AI artifacts, Hasselblad/Leica lighting).
Odpovedaj VÝHRADNE platným JSON poľom objektov bez ďalšieho komentára.`;

  const userPrompt = `Vytvor ${Math.min(6, Math.max(2, Number(count) || 4))} rôznych, reálne použiteľných agentúrnych OOH konceptov pre:
- Značka: ${brandName}
- Web / kontakt / podtitul: ${tagline || 'Rimavská Sobota'}
- Farby dizajnmanuálu: ${Array.isArray(colors) ? colors.join(', ') : ''}
- Poznámky z dizajnmanuálu: ${String(manualNotes || '').slice(0, 800)}
- Zadanie / produkt / ponuka: ${String(brief || 'Hlavná imidžová a predajná OOH kampaň značky').slice(0, 600)}
- Tón komunikácie: ${toneDesc}

Vráť čistý JSON array s poliami: kicker, headline, subline, badge, cta, layout, artDirection.`;

  try {
    const anthKey = (process.env.ANTHROPIC_API_KEY || '').trim();
    const oaiKey = (process.env.OPENAI_API_KEY || '').trim();
    const gemKey = (process.env.GEMINI_API_KEY || '').trim();

    let rawText = '';
    let provider = 'offline';

    if (anthKey) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': anthKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1400,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      });
      if (r.ok) {
        const d = await r.json();
        rawText = d?.content?.[0]?.text || '';
        provider = 'claude';
      }
    }

    if (!rawText && oaiKey) {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${oaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.8,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (r.ok) {
        const d = await r.json();
        rawText = d?.choices?.[0]?.message?.content || '';
        provider = 'openai';
      }
    }

    if (!rawText && gemKey) {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(gemKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          }),
        },
      );
      if (r.ok) {
        const d = await r.json();
        rawText = d?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        provider = 'gemini';
      }
    }

    const concepts = extractJsonArray(rawText);
    if (concepts && concepts.length) {
      return res.status(200).json({ ok: true, provider, concepts });
    }
    return res.status(200).json({ ok: false, provider, concepts: [] });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err?.message || 'Copywriter error', concepts: [] });
  }
}
