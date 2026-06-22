const { Pool } = require('pg');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'prelo_db',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

pool.on('connect', () => console.log('[DB] PostgreSQL conectado'));
pool.on('error',   (err) => console.error('[DB] Error de pool:', err.message));

module.exports = pool;
