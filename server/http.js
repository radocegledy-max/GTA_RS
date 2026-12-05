/**
 * Shared plumbing for the API functions: database pool, JSON replies, admin check.
 * Needs two environment variables in the hosting project:
 *   DATABASE_URL  PostgreSQL connection string (Neon / Supabase / Vercel Postgres ...)
 *   ADMIN_TOKEN   long random secret for inventory changes and reports
 */
import crypto from 'node:crypto';
import pg from 'pg';
import { ensureSchema, BadRequest } from './adstore.js';

let pool = null;
let ready = null;

export function configured() {
  return !!process.env.DATABASE_URL;
}

function getPool() {
  if (!pool) {
    const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, ssl: local ? false : { rejectUnauthorized: true } });
  }
  return pool;
}

export async function getQuery() {
  const p = getPool();
  const query = (text, params) => p.query(text, params);
  if (!ready) ready = ensureSchema(query).catch((err) => { ready = null; throw err; });
  await ready;
  return query;
}

/** Run fn(query) on a single connection inside one transaction. */
export async function transaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    const out = await fn((text, params) => client.query(text, params));
    await client.query('commit');
    return out;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export function isAdmin(req) {
  const expected = process.env.ADMIN_TOKEN || '';
  const got = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (expected.length < 16 || got.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Wrap a handler: consistent JSON errors, 503 when no database is configured. */
export function api(handler) {
  return async (req, res) => {
    res.setHeader('cache-control', 'no-store');
    if (!configured()) return res.status(503).json({ configured: false });
    try {
      let body = req.body;
      if (typeof body === 'string') body = body ? JSON.parse(body) : {};
      await handler(req, res, await getQuery(), body);
    } catch (err) {
      if (err instanceof BadRequest || err instanceof SyntaxError) return res.status(400).json({ error: err.message });
      console.error(err);
      res.status(500).json({ error: 'internal error' });
    }
  };
}
