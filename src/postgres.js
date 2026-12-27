import pg from 'pg';
import { readFileSync } from 'node:fs';

if (!process.env.DATABASE_URL) throw Error('DATABASE_URL is required');
const ca = readFileSync(process.env.PG_CA_FILE || '/usr/lib/ssl/certs/ca-certificates.crt', 'utf8');
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { ca, rejectUnauthorized: true },
  max: 6, connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000,
  statement_timeout: 20000, application_name: 'papertheater'
});
pool.on('error', err => console.error('Pool error', err.code));
export const query = (sql, ...args) => pool.query(sql, args);
export const all = async (sql, ...args) => (await query(sql, ...args)).rows;
export const one = async (sql, ...args) => (await all(sql, ...args))[0];

export async function transaction(fn, mode = '') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ' + mode);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally { client.release(); }
}
