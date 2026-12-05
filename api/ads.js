// GET  /api/ads   inventory and the campaigns running today (public)
// PUT  /api/ads   replace inventory + campaigns (admin token)
import { api, isAdmin, today, transaction } from '../server/http.js';
import { getAds, putAds } from '../server/adstore.js';

export default api(async (req, res, query, body) => {
  if (req.method === 'GET') {
    const ads = await getAds(query, today());
    return ads ? res.status(200).json(ads) : res.status(404).json({ configured: true, empty: true });
  }
  if (req.method === 'PUT') {
    if (!isAdmin(req)) return res.status(401).json({ error: 'unauthorized' });
    return res.status(200).json(await putAds(transaction, body));
  }
  res.status(405).json({ error: 'method not allowed' });
});
