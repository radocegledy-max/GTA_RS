// POST /api/impressions   measurement batch from a visit: { session, events: [{ slot, campaign, impressions, seconds, clicks }] }
import { api, today } from '../server/http.js';
import { recordEvents } from '../server/adstore.js';

export default api(async (req, res, query, body) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  res.status(200).json(await recordEvents(query, body, today()));
});
