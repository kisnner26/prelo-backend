const { Pool } = require('pg');

// In production (Render, Railway, Neon, Supabase, Heroku, …) the database is
// provided as a single DATABASE_URL connection string and requires SSL.
// Locally we fall back to the discrete DB_* variables with no SSL.
const useConnectionString = !!process.env.DATABASE_URL;

const pool = useConnectionString
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      // Managed Postgres uses certs that aren't in Node's default trust store.
      ssl: { rejectUnauthorized: false },
    })
  : new Pool({
      host:     process.env.DB_HOST     || 'localhost',
      port:     parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME     || 'prelo_db',
      user:     process.env.DB_USER     || 'postgres',
      password: process.env.DB_PASSWORD || '',
    });

pool.on('connect', () => console.log(`[DB] PostgreSQL conectado (${useConnectionString ? 'DATABASE_URL' : 'local'})`));
pool.on('error',   (err) => console.error('[DB] Error de pool:', err.message));

module.exports = pool;
