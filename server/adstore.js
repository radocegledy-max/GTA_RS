/**
 * Ad inventory + measurement storage (PostgreSQL). Pure functions over an injected `query`,
 * so the same code runs in Vercel functions and in tests.
 *
 *   ad_slots      the physical surfaces (owner-managed)
 *   ad_campaigns  what runs on a slot, for whom, between which dates
 *   ad_stats      per day / slot / campaign: viewable impressions, viewable seconds, clicks
 *   ad_visits     which anonymous visits saw a slot that day (for reach = unique visits)
 */
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LIMITS = { events: 60, impressions: 20, seconds: 60, clicks: 10 };

export class BadRequest extends Error {}

export async function ensureSchema(query) {
  await query(`
    create table if not exists ad_slots (id text primary key, data jsonb not null, updated_at timestamptz not null default now());
    create table if not exists ad_campaigns (id text primary key, slot text not null, starts date, ends date, data jsonb not null);
    create table if not exists ad_stats (
      day date not null, slot text not null, campaign text not null default '',
      impressions integer not null default 0, seconds double precision not null default 0, clicks integer not null default 0,
      primary key (day, slot, campaign));
    create table if not exists ad_visits (
      day date not null, slot text not null, campaign text not null default '', session uuid not null,
      primary key (day, slot, campaign, session));
  `);
}

/** Inventory + campaigns running on `today`. Null when the inventory has never been saved. */
export async function getAds(query, today) {
  const slots = await query('select data from ad_slots order by id');
  if (!slots.rows.length) return null;
  const campaigns = await query(
    'select data from ad_campaigns where (starts is null or starts <= $1) and (ends is null or ends >= $1) order by id',
    [today]
  );
  return { version: 1, slots: slots.rows.map((r) => r.data), campaigns: campaigns.rows.map((r) => r.data) };
}

export function validateInventory(body) {
  if (!body || !Array.isArray(body.slots) || !Array.isArray(body.campaigns ?? [])) throw new BadRequest('slots[] and campaigns[] expected');
  if (body.slots.length > 2000 || (body.campaigns || []).length > 5000) throw new BadRequest('too many records');
  const seen = new Set();
  for (const s of body.slots) {
    if (!s || !ID.test(s.id || '')) throw new BadRequest('invalid slot id');
    if (seen.has(s.id)) throw new BadRequest(`duplicate slot ${s.id}`);
    seen.add(s.id);
    for (const k of ['x', 'z', 'y', 'heading', 'w', 'h']) if (!Number.isFinite(s[k])) throw new BadRequest(`slot ${s.id}: ${k} must be a number`);
    if (s.w <= 0 || s.h <= 0 || s.w > 50 || s.h > 30) throw new BadRequest(`slot ${s.id}: unreasonable size`);
  }
  for (const c of body.campaigns || []) {
    if (!c || !ID.test(c.id || '')) throw new BadRequest('invalid campaign id');
    if (!seen.has(c.slot)) throw new BadRequest(`campaign ${c.id}: unknown slot`);
    for (const k of ['from', 'to']) if (c[k] != null && !DATE.test(c[k])) throw new BadRequest(`campaign ${c.id}: ${k} must be YYYY-MM-DD`);
    if (c.url != null && !/^https?:\/\//i.test(c.url)) throw new BadRequest(`campaign ${c.id}: url must be http(s)`);
  }
  return { slots: body.slots, campaigns: body.campaigns || [] };
}

/** Replace the whole inventory atomically. `transaction(fn)` runs fn(query) on one connection inside begin/commit. */
export async function putAds(transaction, body) {
  const { slots, campaigns } = validateInventory(body);
  await transaction(async (query) => {
    await query('delete from ad_campaigns');
    await query('delete from ad_slots');
    for (const s of slots) await query('insert into ad_slots (id, data) values ($1, $2)', [s.id, JSON.stringify(s)]);
    for (const c of campaigns) {
      await query('insert into ad_campaigns (id, slot, starts, ends, data) values ($1, $2, $3, $4, $5)', [c.id, c.slot, c.from || null, c.to || null, JSON.stringify(c)]);
    }
  });
  return { slots: slots.length, campaigns: campaigns.length };
}

/** Check and clamp a measurement batch coming from a browser. Never trust the numbers blindly. */
export function validateEvents(body) {
  if (!body || !UUID.test(body.session || '') || !Array.isArray(body.events)) throw new BadRequest('session and events[] expected');
  if (body.events.length > LIMITS.events) throw new BadRequest('too many events');
  const out = [];
  for (const e of body.events) {
    if (!e || !ID.test(e.slot || '')) throw new BadRequest('invalid slot id');
    if (e.campaign != null && !ID.test(e.campaign)) throw new BadRequest('invalid campaign id');
    const clamp = (v, max) => Math.max(0, Math.min(max, Number.isFinite(+v) ? +v : 0));
    const row = {
      slot: e.slot,
      campaign: e.campaign || '',
      impressions: Math.floor(clamp(e.impressions, LIMITS.impressions)),
      seconds: clamp(e.seconds, LIMITS.seconds),
      clicks: Math.floor(clamp(e.clicks, LIMITS.clicks)),
    };
    if (row.impressions || row.seconds || row.clicks) out.push(row);
  }
  return { session: body.session.toLowerCase(), events: out };
}

/**
 * Add a batch to today's counters. Once an inventory is saved, rows for slots that are not in it
 * are ignored, so nobody can fill the tables with invented slot ids.
 */
export async function recordEvents(query, body, today) {
  const { session, events } = validateEvents(body);
  let recorded = 0;
  for (const e of events) {
    const res = await query(
      `insert into ad_stats (day, slot, campaign, impressions, seconds, clicks)
       select $1::date, $2::text, $3::text, $4::int, $5::float8, $6::int
       where not exists (select 1 from ad_slots) or exists (select 1 from ad_slots where id = $2::text)
       on conflict (day, slot, campaign) do update set
         impressions = ad_stats.impressions + excluded.impressions,
         seconds = ad_stats.seconds + excluded.seconds,
         clicks = ad_stats.clicks + excluded.clicks`,
      [today, e.slot, e.campaign, e.impressions, e.seconds, e.clicks]
    );
    if (!res.rowCount) continue;
    recorded++;
    if (e.impressions > 0) {
      await query('insert into ad_visits (day, slot, campaign, session) values ($1, $2, $3, $4) on conflict do nothing', [today, e.slot, e.campaign, session]);
    }
  }
  return { recorded };
}

/** Daily numbers per slot and campaign: what an advertiser's report is made of. */
export async function getStats(query, { from, to }) {
  if (!DATE.test(from || '') || !DATE.test(to || '')) throw new BadRequest('from and to must be YYYY-MM-DD');
  const res = await query(
    `select to_char(s.day, 'YYYY-MM-DD') as day, s.slot, s.campaign, s.impressions, round(s.seconds::numeric, 1)::float as seconds, s.clicks,
            (select count(*) from ad_visits v where v.day = s.day and v.slot = s.slot and v.campaign = s.campaign)::int as reach
     from ad_stats s where s.day between $1 and $2 order by s.day, s.slot, s.campaign`,
    [from, to]
  );
  return res.rows;
}
