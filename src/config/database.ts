import { Pool, PoolConfig, types } from 'pg';
import dotenv from 'dotenv';
dotenv.config();
types.setTypeParser(types.builtins.DATE, (val: string) => val);
const poolConfig: PoolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: process.env.NODE_ENV === 'production' ? 20000 : 2000, // Neon cold start için daha uzun
    }
  : {
      host: process.env.DATABASE_HOST || 'localhost',
      port: parseInt(process.env.DATABASE_PORT || '5432', 10),
      database: process.env.DATABASE_NAME || 'job_trackr',
      user: process.env.DATABASE_USER || 'postgres',
      password: process.env.DATABASE_PASSWORD || 'postgres',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    };
export const pool = new Pool(poolConfig);
// An idle connection can be dropped when the database suspends; the pool replaces it,
// so this must not take the server down.
pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

// Waking a suspended database (Neon free tier) can make the first connection fail.
// A connect timeout means the query was never sent, so it is safe to retry once.
const runQuery = pool.query.bind(pool) as (...args: any[]) => any;
(pool as any).query = (...args: any[]) => {
  if (typeof args[args.length - 1] === 'function') return runQuery(...args);
  return runQuery(...args).catch((err: Error) => {
    if (!/connection timeout|timeout exceeded when trying to connect/i.test(err.message)) throw err;
    console.warn('Database connection timed out, retrying once');
    return runQuery(...args);
  });
};
export async function testConnection(): Promise<void> {
  try {
    const client = await pool.connect();
    console.log('Database connection established successfully');
    client.release();
  } catch (err) {
    console.error('Database connection failed:', err);
    throw err;
  }
}
export async function closePool(): Promise<void> {
  await pool.end();
  console.log('Database pool closed');
}
export async function withTransaction<T>(
  callback: (client: any) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
