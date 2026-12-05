import { describe, it, expect, beforeAll } from 'vitest';
import { screenCoverage } from '../src/ads/tracker.js';
import { validateEvents, validateInventory, BadRequest } from '../server/adstore.js';

const SESSION = '3f2b8c1e-7a44-4d0b-9c55-0a1b2c3d4e5f';
const slot = (id) => ({ id, x: 1, z: 2, y: 3, heading: 0, w: 4, h: 2 });

describe('viewability geometry', () => {
  it('measures how much of the ad is on screen and how big it is', () => {
    const full = screenCoverage([{ x: -0.2, y: -0.1 }, { x: 0.2, y: -0.1 }, { x: 0.2, y: 0.1 }, { x: -0.2, y: 0.1 }]);
    expect(full.onScreen).toBeCloseTo(1);
    expect(full.share).toBeCloseTo(0.02);
    const half = screenCoverage([{ x: 0.8, y: -0.1 }, { x: 1.2, y: -0.1 }, { x: 1.2, y: 0.1 }, { x: 0.8, y: 0.1 }]);
    expect(half.onScreen).toBeCloseTo(0.5);
    expect(screenCoverage([{ x: 2, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 1 }, { x: 2, y: 1 }]).onScreen).toBe(0);
  });
});

describe('measurement input is not trusted', () => {
  it('clamps inflated numbers and drops empty rows', () => {
    const { events } = validateEvents({ session: SESSION, events: [
      { slot: 'a', impressions: 9999, seconds: 1e9, clicks: -5 },
      { slot: 'b', impressions: 0, seconds: 0, clicks: 0 },
    ] });
    expect(events).toEqual([{ slot: 'a', campaign: '', impressions: 20, seconds: 60, clicks: 0 }]);
  });
  it('rejects malformed batches', () => {
    expect(() => validateEvents({ session: 'nope', events: [] })).toThrow(BadRequest);
    expect(() => validateEvents({ session: SESSION, events: [{ slot: "x'; drop table ad_stats;--" }] })).toThrow(BadRequest);
    expect(() => validateEvents({ session: SESSION, events: new Array(500).fill({ slot: 'a', impressions: 1 }) })).toThrow(BadRequest);
  });
  it('validates inventory', () => {
    expect(() => validateInventory({ slots: [slot('a'), slot('a')] })).toThrow(/duplicate/);
    expect(() => validateInventory({ slots: [slot('a')], campaigns: [{ id: 'c', slot: 'zzz' }] })).toThrow(/unknown slot/);
    expect(() => validateInventory({ slots: [slot('a')], campaigns: [{ id: 'c', slot: 'a', url: 'javascript:alert(1)' }] })).toThrow(/url/);
    expect(validateInventory({ slots: [slot('a')], campaigns: [{ id: 'c', slot: 'a', url: 'https://example.sk', from: '2026-12-01' }] }).campaigns).toHaveLength(1);
  });
});

// End-to-end through the real HTTP handlers against PostgreSQL. Runs when TEST_DATABASE_URL is set.
describe.skipIf(!process.env.TEST_DATABASE_URL)('API with PostgreSQL', () => {
  let ads, impressions, stats, http;
  const call = async (handler, { method = 'GET', url = '/', body, token } = {}) => {
    const res = { code: 0, payload: null, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(p) { this.payload = p; return this; } };
    await handler({ method, url, body, headers: token ? { authorization: `Bearer ${token}` } : {} }, res);
    return res;
  };
  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.ADMIN_TOKEN = 'test-token-0123456789abcdef';
    http = await import('../server/http.js');
    const q = await http.getQuery();
    await q('truncate ad_slots, ad_campaigns, ad_stats, ad_visits');
    ads = (await import('../api/ads.js')).default;
    impressions = (await import('../api/impressions.js')).default;
    stats = (await import('../api/stats.js')).default;
  });

  it('serves nothing until the owner saves an inventory, and only the owner can save', async () => {
    expect((await call(ads)).code).toBe(404);
    const inv = { slots: [slot('namestie-1'), slot('namestie-2')], campaigns: [
      { id: 'pekaren-jan', slot: 'namestie-1', title: 'Pekáreň', url: 'https://example.sk', from: '2020-01-01', to: '2099-12-31' },
      { id: 'stara', slot: 'namestie-2', title: 'Skončená', from: '2020-01-01', to: '2020-02-01' },
    ] };
    expect((await call(ads, { method: 'PUT', body: inv })).code).toBe(401);
    expect((await call(ads, { method: 'PUT', body: inv, token: 'wrong-token-0123456789abcde' })).code).toBe(401);
    expect((await call(ads, { method: 'PUT', body: inv, token: process.env.ADMIN_TOKEN })).payload).toEqual({ slots: 2, campaigns: 2 });
    const got = (await call(ads)).payload;
    expect(got.slots).toHaveLength(2);
    expect(got.campaigns.map((c) => c.id)).toEqual(['pekaren-jan']); // the expired one is not served
    // a rejected save leaves the stored inventory untouched
    expect((await call(ads, { method: 'PUT', body: { slots: [slot('x'), slot('x')] }, token: process.env.ADMIN_TOKEN })).code).toBe(400);
    expect((await call(ads)).payload.slots).toHaveLength(2);
  });

  it('accumulates impressions, seconds, clicks and unique reach per day', async () => {
    const other = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
    const send = (session, e) => call(impressions, { method: 'POST', body: JSON.stringify({ session, events: [e] }) });
    expect((await send(SESSION, { slot: 'namestie-1', campaign: 'pekaren-jan', impressions: 1, seconds: 4.5, clicks: 0 })).code).toBe(200);
    await send(SESSION, { slot: 'namestie-1', campaign: 'pekaren-jan', impressions: 2, seconds: 3, clicks: 1 });
    await send(other, { slot: 'namestie-1', campaign: 'pekaren-jan', impressions: 1, seconds: 2, clicks: 0 });
    expect((await call(impressions, { method: 'POST', body: { session: 'x', events: [] } })).code).toBe(400);
    // a slot that is not in the saved inventory is ignored
    expect((await send(other, { slot: 'vymyslena', impressions: 5, seconds: 5, clicks: 5 })).payload).toEqual({ recorded: 0 });
    const day = http.today();
    expect((await call(stats, { url: `/api/stats?from=${day}&to=${day}` })).code).toBe(401);
    const rows = (await call(stats, { url: `/api/stats?from=${day}&to=${day}`, token: process.env.ADMIN_TOKEN })).payload;
    expect(rows).toEqual([{ day, slot: 'namestie-1', campaign: 'pekaren-jan', impressions: 4, seconds: 9.5, clicks: 1, reach: 2 }]);
  });
});
