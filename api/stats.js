// GET /api/stats?from=YYYY-MM-DD&to=YYYY-MM-DD   daily numbers per slot and campaign (admin token)
import { api, isAdmin } from '../server/http.js';
import { getStats } from '../server/adstore.js';

export default api(async (req, res, query) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method not allowed' });
  if (!isAdmin(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = new URL(req.url, 'http://x');
  res.status(200).json(await getStats(query, { from: url.searchParams.get('from'), to: url.searchParams.get('to') }));
});
