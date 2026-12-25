// Global cloud persistence for GTA: Rimavská Sobota virtual advertising billboards.
//   GET      /api/ads-state   public: the published state every visitor's game loads
//   PUT/POST /api/ads-state   replaces the whole state; needs "Authorization: Bearer <ADS_ADMIN_TOKEN>"
// The logic lives in _lib/adsStateCore.js.

import { put, list, del } from '@vercel/blob';
import { createAdsStateHandler } from './_lib/adsStateCore.js';

export default createAdsStateHandler({ put, list, del });
