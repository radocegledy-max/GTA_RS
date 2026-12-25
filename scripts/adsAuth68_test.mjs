// v68: only the holder of ADS_ADMIN_TOKEN may change the ads all visitors see.
// Runs the real handlers with an in-memory Blob store, no network: node scripts/adsAuth68_test.mjs
import assert from 'node:assert/strict';
import { bearerToken, sameSecret, adminAccess, applyOwnOriginCors, MIN_TOKEN_LENGTH } from '../api/_lib/adsAuth.js';
import { createAdsStateHandler, sanitizePayload } from '../api/_lib/adsStateCore.js';

const TOKEN = 'spravca-rs-2026-dlhy-nahodny-kod';
const BLOB_RW = 'vercel_blob_rw_teststore_c2VjcmV0c2VjcmV0c2VjcmV0';

function mockRes() {
  return {
    statusCode: 200, headers: {}, body: undefined, ended: false,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; this.ended = true; return this; },
    end() { this.ended = true; return this; },
  };
}
const req = (method, { token, body, url = '/api/ads-state', origin, host = 'gta.cegledy.sk', headers = {} } = {}) => ({
  method, url, body,
  headers: { host, ...(origin ? { origin } : {}), ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}), ...headers },
});
async function call(handler, request) {
  const res = mockRes();
  await handler(request, res);
  assert.ok(res.ended, 'handler must answer');
  return res;
}

function memoryBlob() {
  const files = new Map();
  let n = 0;
  return {
    files,
    writes: 0,
    async put(pathname, body) { this.writes++; const url = `mem://${pathname}`; files.set(url, { pathname, url, body, uploadedAt: new Date(1e12 + n++).toISOString() }); return { url, pathname }; },
    async list({ prefix }) { return { blobs: [...files.values()].filter((f) => f.pathname.startsWith(prefix)) }; },
    async del(urls) { for (const u of [].concat(urls)) files.delete(u); },
    async readJson(url) { return files.has(url) ? JSON.parse(files.get(url).body) : null; },
  };
}
function stateHandler(env) {
  const blob = memoryBlob();
  const handler = createAdsStateHandler({
    put: blob.put.bind(blob), list: blob.list.bind(blob), del: blob.del.bind(blob), readJson: blob.readJson.bind(blob), env,
  });
  return { blob, handler };
}
const AD = { assignments: { 'slot-1': 'vis-1' }, media: [{ id: 'vis-1', mediaUrl: 'https://x.public.blob.vercel-storage.com/gta-rs-ads/media/a.jpg', kind: 'image' }] };

// --- the comparison itself -------------------------------------------------------------------
{
  assert.equal(bearerToken({ headers: { authorization: 'Bearer abc' } }), 'abc');
  assert.equal(bearerToken({ headers: { authorization: 'bearer   abc  ' } }), 'abc');
  assert.equal(bearerToken({ headers: { authorization: 'Basic abc' } }), '');
  assert.equal(bearerToken({ headers: {} }), '');
  assert.equal(bearerToken({ headers: { authorization: ['Bearer abc'] } }), '');

  assert.equal(sameSecret(TOKEN, TOKEN), true);
  assert.equal(sameSecret(TOKEN.slice(0, -1), TOKEN), false);   // different length must not throw
  assert.equal(sameSecret(`${TOKEN}x`, TOKEN), false);
  assert.equal(sameSecret('žltý kôň'.repeat(4), TOKEN), false);  // multi-byte input must not throw
  assert.equal(sameSecret('', ''), false);                       // two empty values are never "equal"
  assert.equal(sameSecret(undefined, TOKEN), false);

  assert.equal(adminAccess(req('PUT', { token: TOKEN }), { ADS_ADMIN_TOKEN: TOKEN }), 'ok');
  assert.equal(adminAccess(req('PUT', { token: TOKEN }), { ADS_ADMIN_TOKEN: `  ${TOKEN}\n` }), 'ok'); // pasted with a line break
  assert.equal(adminAccess(req('PUT', { token: 'nie' }), { ADS_ADMIN_TOKEN: TOKEN }), 'denied');
  assert.equal(adminAccess(req('PUT'), { ADS_ADMIN_TOKEN: TOKEN }), 'denied');
  assert.equal(adminAccess(req('PUT', { token: '' }), {}), 'unconfigured');
  assert.equal(adminAccess(req('PUT', { token: 'undefined' }), {}), 'unconfigured');
  assert.equal(adminAccess(req('PUT', { token: '1234' }), { ADS_ADMIN_TOKEN: '1234' }), 'weak');
  assert.ok(TOKEN.length >= MIN_TOKEN_LENGTH);
}

// --- /api/ads-state: writing needs the code, reading does not ----------------------------------
{
  const { blob, handler } = stateHandler({ ADS_ADMIN_TOKEN: TOKEN, BLOB_READ_WRITE_TOKEN: BLOB_RW });

  for (const method of ['PUT', 'POST']) {
    for (const attempt of [{}, { token: '' }, { token: 'zly-kod' }, { token: TOKEN.slice(0, -1) }, { token: `${TOKEN}x` }, { token: TOKEN.toUpperCase() }]) {
      const res = await call(handler, req(method, { ...attempt, body: AD }));
      assert.equal(res.statusCode, 401, `${method} ${JSON.stringify(attempt)}`);
      assert.equal(res.body.code, 'admin_code_required');
      assert.match(res.headers['www-authenticate'], /^Bearer/);
    }
  }
  assert.equal(blob.writes, 0, 'a refused write must not touch the store');

  // the code in the body or in the address is not accepted, only the header
  const smuggled = await call(handler, req('PUT', { body: { ...AD, token: TOKEN, ADS_ADMIN_TOKEN: TOKEN }, url: `/api/ads-state?token=${TOKEN}` }));
  assert.equal(smuggled.statusCode, 401);

  const ok = await call(handler, req('PUT', { token: TOKEN, body: AD }));
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.body.ok, true);
  assert.equal(ok.body.version, 1);
  assert.deepEqual(ok.body.assignments, { 'slot-1': 'vis-1' });
  assert.equal(blob.writes, 1);

  // a visitor without any code still gets the published ads
  const read = await call(handler, req('GET'));
  assert.equal(read.statusCode, 200);
  assert.equal(read.body.configured, true);
  assert.deepEqual(read.body.assignments, { 'slot-1': 'vis-1' });
  assert.equal(read.body.media.length, 1);

  // and cannot wipe them
  const wipe = await call(handler, req('PUT', { body: {} }));
  assert.equal(wipe.statusCode, 401);
  assert.deepEqual((await call(handler, req('GET'))).body.assignments, { 'slot-1': 'vis-1' });

  // a string body (some clients send text) goes through the same gate
  await new Promise((r) => setTimeout(r, 3)); // snapshots are ordered by the millisecond they were written in
  const second = await call(handler, req('POST', { token: TOKEN, body: JSON.stringify({ assignments: { 'slot-2': 'vis-1' } }) }));
  assert.equal(second.statusCode, 200);
  assert.equal(second.body.version, 2);
  assert.deepEqual((await call(handler, req('GET'))).body.assignments, { 'slot-2': 'vis-1' });

  // checking a typed code changes nothing
  const writesBefore = blob.writes;
  assert.equal((await call(handler, req('GET', { token: TOKEN, url: '/api/ads-state?auth=check' }))).statusCode, 200);
  assert.equal((await call(handler, req('GET', { token: 'zly', url: '/api/ads-state?auth=check' }))).statusCode, 401);
  assert.equal((await call(handler, req('GET', { url: '/api/ads-state?auth=check' }))).statusCode, 401);
  assert.equal(blob.writes, writesBefore);

  assert.equal((await call(handler, req('DELETE', { token: TOKEN }))).statusCode, 405);
  assert.equal((await call(handler, req('OPTIONS'))).statusCode, 204);
}

// --- no ADS_ADMIN_TOKEN on the server: writing is refused, not allowed --------------------------
{
  for (const env of [{ BLOB_READ_WRITE_TOKEN: BLOB_RW }, { BLOB_READ_WRITE_TOKEN: BLOB_RW, ADS_ADMIN_TOKEN: '   ' }]) {
    const { blob, handler } = stateHandler(env);
    for (const attempt of [{}, { token: '' }, { token: 'undefined' }, { token: TOKEN }]) {
      const res = await call(handler, req('PUT', { ...attempt, body: AD }));
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.code, 'admin_token_not_set');
      assert.match(res.body.error, /ADS_ADMIN_TOKEN/);
    }
    assert.equal(blob.writes, 0);
    assert.equal((await call(handler, req('GET'))).statusCode, 200); // the game still loads
    assert.equal((await call(handler, req('GET', { token: TOKEN, url: '/api/ads-state?auth=check' }))).body.code, 'admin_token_not_set');
  }
  // a code too short to be safe counts as not set
  const { blob, handler } = stateHandler({ BLOB_READ_WRITE_TOKEN: BLOB_RW, ADS_ADMIN_TOKEN: '1234' });
  const res = await call(handler, req('PUT', { token: '1234', body: AD }));
  assert.equal(res.statusCode, 503);
  assert.match(res.body.error, /krátky/);
  assert.equal(blob.writes, 0);
  // without Blob storage the read is still an empty, valid state
  const noBlob = stateHandler({ ADS_ADMIN_TOKEN: TOKEN });
  assert.deepEqual((await call(noBlob.handler, req('GET'))).body.configured, false);
  assert.equal((await call(noBlob.handler, req('PUT', { body: AD }))).statusCode, 401);
}

// --- CORS: own origin only ----------------------------------------------------------------------
{
  const { handler } = stateHandler({ ADS_ADMIN_TOKEN: TOKEN, BLOB_READ_WRITE_TOKEN: BLOB_RW });
  const foreign = await call(handler, req('OPTIONS', { origin: 'https://zly-web.example' }));
  assert.equal(foreign.headers['access-control-allow-origin'], undefined);
  const foreignGet = await call(handler, req('GET', { origin: 'https://zly-web.example' }));
  assert.equal(foreignGet.headers['access-control-allow-origin'], undefined);
  const lookalike = await call(handler, req('OPTIONS', { origin: 'https://gta.cegledy.sk.zly-web.example' }));
  assert.equal(lookalike.headers['access-control-allow-origin'], undefined);
  const own = await call(handler, req('OPTIONS', { origin: 'https://gta.cegledy.sk' }));
  assert.equal(own.headers['access-control-allow-origin'], 'https://gta.cegledy.sk');
  assert.match(own.headers['access-control-allow-headers'], /Authorization/);
  const preview = await call(handler, req('OPTIONS', { origin: 'https://gta-rs.vercel.app', host: 'gta-rs.vercel.app' }));
  assert.equal(preview.headers['access-control-allow-origin'], 'https://gta-rs.vercel.app');
  assert.equal(own.headers.vary, 'Origin');
  const res = mockRes();
  assert.equal(applyOwnOriginCors({ headers: { origin: 'null', host: 'gta.cegledy.sk' } }, res, 'GET'), false);
  for (const r of [foreign, foreignGet, lookalike, own, preview, res]) assert.notEqual(r.headers['access-control-allow-origin'], '*');
}

// --- sanitizing is unchanged by the move into _lib ----------------------------------------------
{
  const clean = sanitizePayload({ assignments: { a: 'b', '': 'x' }, media: [{ id: 'm', mediaUrl: 'http://nie-https' }], customSurfaces: 'nie' });
  assert.deepEqual(clean, { assignments: { a: 'b' }, customSurfaces: [], surfaceOverrides: {}, media: [] });
}

// --- /api/ads-upload: no upload token and no deletion without the code -------------------------
{
  process.env.BLOB_READ_WRITE_TOKEN = BLOB_RW;
  process.env.ADS_ADMIN_TOKEN = TOKEN;
  const { default: upload } = await import('../api/ads-upload.js');
  const tokenRequest = { type: 'blob.generate-client-token', payload: { pathname: 'gta-rs-ads/media/a.jpg', clientPayload: null, multipart: false } };
  const at = (o = {}) => req('POST', { url: '/api/ads-upload', body: tokenRequest, ...o });

  for (const attempt of [{}, { token: 'zly-kod' }]) {
    const res = await call(upload, at(attempt));
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.clientToken, undefined);
    const del = await call(upload, req('DELETE', { url: '/api/ads-upload', body: { urls: [] }, ...attempt }));
    assert.equal(del.statusCode, 401);
  }
  // an unsigned "upload finished" callback is no way around the gate
  assert.equal((await call(upload, req('POST', { url: '/api/ads-upload', body: { type: 'blob.upload-completed', payload: {} } }))).statusCode, 401);

  const granted = await call(upload, at({ token: TOKEN }));
  assert.equal(granted.statusCode, 200);
  assert.equal(typeof granted.body.clientToken, 'string');
  assert.match(granted.body.clientToken, /^vercel_blob_client_/);
  // the path rule still holds for the admin (the handler logs this refusal; keep the output clean)
  const logError = console.error;
  console.error = () => {};
  assert.equal((await call(upload, req('POST', { url: '/api/ads-upload', token: TOKEN, body: { ...tokenRequest, payload: { ...tokenRequest.payload, pathname: 'inde/a.jpg' } } }))).statusCode, 400);
  console.error = logError;
  assert.equal((await call(upload, req('DELETE', { url: '/api/ads-upload', token: TOKEN, body: { urls: ['https://inde.example/a.jpg'] } }))).body.deleted, 0);
  assert.equal((await call(upload, req('GET', { url: '/api/ads-upload', token: TOKEN }))).statusCode, 405);
  assert.equal((await call(upload, req('OPTIONS', { url: '/api/ads-upload', origin: 'https://zly-web.example' }))).headers['access-control-allow-origin'], undefined);

  delete process.env.ADS_ADMIN_TOKEN;
  const closed = await call(upload, at({ token: TOKEN }));
  assert.equal(closed.statusCode, 503);
  assert.equal(closed.body.code, 'admin_token_not_set');
  assert.equal((await call(upload, req('DELETE', { url: '/api/ads-upload', body: { urls: [] } }))).statusCode, 503);
}

// --- /api/ads-metrics: the report uses the same code and the same check -------------------------
{
  delete process.env.BLOB_READ_WRITE_TOKEN; // no storage: the handler answers before any network call
  const { default: metrics } = await import('../api/ads-metrics.js');
  const get = (o = {}) => req('GET', { url: '/api/ads-metrics?from=2026-12-01&to=2026-12-25', ...o });

  delete process.env.ADS_ADMIN_TOKEN; // not set: the report stays open, as in v67
  const open = await call(metrics, get());
  assert.equal(open.statusCode, 200);
  assert.equal(open.body.configured, false);

  process.env.ADS_ADMIN_TOKEN = TOKEN;
  for (const attempt of [{}, { token: 'zly' }, { token: 'ž'.repeat(TOKEN.length) }]) {
    const res = await call(metrics, get(attempt)); // same string length, more bytes: threw in v67
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.protected, true);
  }
  assert.equal((await call(metrics, get({ token: TOKEN }))).statusCode, 200);
  // sending what a visit saw never needs the code (here it stops at "no storage")
  assert.equal((await call(metrics, req('POST', { url: '/api/ads-metrics', body: {} }))).statusCode, 503);
  delete process.env.ADS_ADMIN_TOKEN;
}

// --- the game's side: the code travels in the header, reading sends none -----------------------
{
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const calls = [];
  let answer = () => ({ status: 200, body: { ok: true, version: 3 } });
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {} });
    const { status, body } = answer();
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
  const sync = await import('../src/engine/cloudAdsSync90.js');
  const state = { assignments: { a: 'b' }, customSurfaces: [], surfaceOverrides: {}, media: [] };

  // no code typed: nothing is sent at all
  await assert.rejects(sync.saveCloudAdsState(state), (e) => e instanceof sync.AdsAuthError && e.reason === 'missing');
  await assert.rejects(sync.uploadBillboardMediaToCloud({ id: 'v', kind: 'image', dataUrl: 'data:image/png;base64,AAAA' }), (e) => e.reason === 'missing');
  await sync.deleteCloudMediaUrls(['https://x.public.blob.vercel-storage.com/gta-rs-ads/media/a.jpg']);
  assert.equal(calls.length, 0);

  // reading the published state never carries the code
  sync.setAdminToken(`  ${TOKEN} `);
  assert.equal(sync.getAdminToken(), TOKEN);
  answer = () => ({ status: 200, body: { version: 2, assignments: { a: 'b' } } });
  assert.deepEqual((await sync.fetchCloudAdsState()).assignments, { a: 'b' });
  assert.equal(calls.at(-1).method, 'GET');
  assert.equal(calls.at(-1).headers.Authorization, undefined);

  answer = () => ({ status: 200, body: { ok: true, version: 3 } });
  assert.equal((await sync.saveCloudAdsState(state)).version, 3);
  assert.equal(calls.at(-1).method, 'PUT');
  assert.equal(calls.at(-1).headers.Authorization, `Bearer ${TOKEN}`);

  await sync.deleteCloudMediaUrls(['https://x.public.blob.vercel-storage.com/gta-rs-ads/media/a.jpg']);
  assert.equal(calls.at(-1).method, 'DELETE');
  assert.equal(calls.at(-1).headers.Authorization, `Bearer ${TOKEN}`);

  // 401 and "variable not set" come back as errors the studio can explain in plain words
  answer = () => ({ status: 401, body: { error: 'x', code: 'admin_code_required' } });
  await assert.rejects(sync.saveCloudAdsState(state), (e) => e instanceof sync.AdsAuthError && e.reason === 'rejected' && /Kód správcu nesedí/.test(e.message));
  assert.equal(await sync.verifyAdminToken('hocico'), 'rejected');
  assert.match(calls.at(-1).url, /auth=check/);
  answer = () => ({ status: 503, body: { error: 'Na serveri nie je nastavený ADS_ADMIN_TOKEN…', code: 'admin_token_not_set' } });
  await assert.rejects(sync.saveCloudAdsState(state), (e) => e instanceof sync.AdsAuthError && e.reason === 'server' && /ADS_ADMIN_TOKEN/.test(e.message));
  assert.equal(await sync.verifyAdminToken('hocico'), 'server');
  answer = () => ({ status: 500, body: { error: 'iná chyba' } });
  await assert.rejects(sync.saveCloudAdsState(state), (e) => !(e instanceof sync.AdsAuthError) && e.message === 'iná chyba');
  assert.equal(await sync.verifyAdminToken('hocico'), 'unreachable');
  answer = () => ({ status: 200, body: { ok: true } });
  assert.equal(await sync.verifyAdminToken(TOKEN), 'ok');
  assert.equal(calls.at(-1).headers.Authorization, `Bearer ${TOKEN}`);
  const before = calls.length;
  assert.equal(await sync.verifyAdminToken('kód s dĺžňom'), 'rejected'); // cannot be a header, never sent
  assert.equal(calls.length, before);

  sync.clearAdminToken();
  assert.equal(sync.getAdminToken(), '');
  assert.equal(store.size, 0, 'the code is kept in sessionStorage only and removed on request');
  globalThis.fetch = realFetch;
}

console.log('adsAuth68: ok');
