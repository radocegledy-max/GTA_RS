// Ad measurement core (v66): validation and daily aggregation, independent of where the data is kept.
//
// A browser reports, about once a minute, what its visitor could actually see:
//   { session, events: [{ slot, campaign, label, impressions, seconds, clicks }] }
// Each batch is stored as its own small file. Reading the statistics folds the batches of a day
// into one snapshot per day; days that are over are closed (batches deleted, only totals kept).
//
// `store` is a tiny interface so the same code runs on Vercel Blob and in tests:
//   list(prefix) -> [{ pathname, url }]      read(entry) -> object|null
//   write(pathname, object) -> void          remove(entries) -> void

export const RAW_PREFIX = 'gta-rs-ads/metrics/raw/';
export const DAY_PREFIX = 'gta-rs-ads/metrics/day/';
export const LIMITS = { events: 40, impressions: 20, seconds: 120, clicks: 10, rangeDays: 92, daySnapshots: 3 };

const ID = /^[A-Za-z0-9_.:-]{1,120}$/;
const SESSION = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class BadRequest extends Error {}

/** Calendar day in Rimavská Sobota for a timestamp (the town's day, not UTC). */
export function dayOf(ms) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bratislava', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}

/** Check and clamp a batch coming from a browser. The numbers are never trusted as sent. */
export function validateBatch(body) {
  if (!body || typeof body !== 'object' || !SESSION.test(body.session || '') || !Array.isArray(body.events)) {
    throw new BadRequest('session a events[] sú povinné');
  }
  if (body.events.length > LIMITS.events) throw new BadRequest('priveľa záznamov');
  const clamp = (v, max) => Math.max(0, Math.min(max, Number.isFinite(+v) ? +v : 0));
  const events = [];
  for (const e of body.events) {
    if (!e || !ID.test(e.slot || '')) throw new BadRequest('neplatné id plochy');
    if (e.campaign != null && e.campaign !== '' && !ID.test(e.campaign)) throw new BadRequest('neplatné id kampane');
    const row = {
      slot: e.slot,
      campaign: e.campaign || '',
      label: typeof e.label === 'string' ? e.label.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 120) : '',
      impressions: Math.floor(clamp(e.impressions, LIMITS.impressions)),
      seconds: Math.round(clamp(e.seconds, LIMITS.seconds) * 10) / 10,
      clicks: Math.floor(clamp(e.clicks, LIMITS.clicks)),
    };
    if (row.impressions || row.seconds || row.clicks) events.push(row);
  }
  return { session: body.session.toLowerCase(), events };
}

/** Store one validated batch. Returns how many rows were kept. */
export async function recordBatch(store, body, now = Date.now()) {
  const batch = validateBatch(body);
  if (!batch.events.length) return { recorded: 0 };
  const rand = Math.random().toString(36).slice(2, 10);
  await store.write(`${RAW_PREFIX}${dayOf(now)}/${String(now).padStart(15, '0')}_${rand}.json`, batch);
  return { recorded: batch.events.length };
}

function fold(rows, batch) {
  for (const e of batch.events || []) {
    const key = `${e.slot}|${e.campaign || ''}`;
    let r = rows.get(key);
    if (!r) rows.set(key, (r = { slot: e.slot, campaign: e.campaign || '', label: '', impressions: 0, seconds: 0, clicks: 0, sessions: new Set() }));
    r.impressions += e.impressions || 0;
    r.seconds += e.seconds || 0;
    r.clicks += e.clicks || 0;
    if (e.label) r.label = e.label;
    if (e.impressions > 0 && batch.session) r.sessions.add(batch.session);
  }
}

const newest = (entries) => [...entries].sort((a, b) => b.pathname.localeCompare(a.pathname));

/**
 * Totals of one day. Folds in batches that are not in the day's snapshot yet and writes a new
 * snapshot when anything changed. A day that is over is closed: reach becomes a plain number,
 * the visit ids and the batches are dropped.
 */
async function loadDay(store, day, snapshots, raws, today) {
  let snap = null;
  for (const entry of newest(snapshots)) {
    snap = await store.read(entry);
    if (snap) break;
  }
  if (snap?.closed) return snap.rows;

  const rows = new Map();
  const merged = new Set(snap?.merged || []);
  for (const r of snap?.rows || []) {
    rows.set(`${r.slot}|${r.campaign}`, { slot: r.slot, campaign: r.campaign, label: r.label || '', impressions: r.impressions, seconds: r.seconds, clicks: r.clicks, sessions: new Set(r.sessions || []) });
  }
  const fresh = raws.filter((r) => !merged.has(r.pathname));
  for (let i = 0; i < fresh.length; i += 16) {
    const batches = await Promise.all(fresh.slice(i, i + 16).map((r) => store.read(r)));
    batches.forEach((b, k) => {
      if (b) fold(rows, b);
      merged.add(fresh[i + k].pathname);
    });
  }

  const closing = day < today;
  const out = [...rows.values()].map((r) => ({
    slot: r.slot, campaign: r.campaign, label: r.label,
    impressions: r.impressions, seconds: Math.round(r.seconds * 10) / 10, clicks: r.clicks,
    reach: r.sessions.size,
    ...(closing ? {} : { sessions: [...r.sessions] }),
  }));
  if (fresh.length || (closing && (snap || raws.length))) {
    const stamp = `${String(Date.now()).padStart(15, '0')}_${Math.random().toString(36).slice(2, 8)}`;
    await store.write(`${DAY_PREFIX}${day}/${stamp}.json`, closing ? { day, closed: true, rows: out } : { day, closed: false, merged: [...merged], rows: out });
    const stale = newest(snapshots).slice(LIMITS.daySnapshots - 1);
    await store.remove(closing ? [...snapshots, ...raws] : stale);
  }
  return out;
}

/** Daily rows for a range of days: [{ day, slot, campaign, label, impressions, seconds, clicks, reach }]. */
export async function readStats(store, { from, to }, now = Date.now()) {
  if (!DAY.test(from || '') || !DAY.test(to || '') || from > to) throw new BadRequest('from a to musia byť dátumy RRRR-MM-DD');
  const span = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (!(span >= 0) || span > LIMITS.rangeDays) throw new BadRequest(`najviac ${LIMITS.rangeDays} dní naraz`);
  const today = dayOf(now);
  const byDay = (entries, prefix) => {
    const map = new Map();
    for (const e of entries) {
      const day = e.pathname.slice(prefix.length, prefix.length + 10);
      if (!DAY.test(day) || day < from || day > to) continue;
      if (!map.has(day)) map.set(day, []);
      map.get(day).push(e);
    }
    return map;
  };
  const [snapshots, raws] = await Promise.all([store.list(DAY_PREFIX), store.list(RAW_PREFIX)]);
  const snapByDay = byDay(snapshots, DAY_PREFIX), rawByDay = byDay(raws, RAW_PREFIX);
  const days = [...new Set([...snapByDay.keys(), ...rawByDay.keys()])].sort();
  const result = [];
  for (const day of days) {
    const rows = await loadDay(store, day, snapByDay.get(day) || [], rawByDay.get(day) || [], today);
    for (const r of rows) {
      result.push({ day, slot: r.slot, campaign: r.campaign, label: r.label || '', impressions: r.impressions, seconds: r.seconds, clicks: r.clicks, reach: r.reach ?? (r.sessions || []).length });
    }
  }
  return result.sort((a, b) => a.day.localeCompare(b.day) || a.slot.localeCompare(b.slot) || a.campaign.localeCompare(b.campaign));
}
