const fs = require('fs');
const path = require('path');
const pool = require('./db');
const seed = require('./seed');

async function tableExists(tableName) {
  const { rows } = await pool.query(
    `SELECT EXISTS (
       SELECT FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = $1
     ) AS exists`,
    [tableName]
  );
  return rows[0]?.exists === true;
}

async function usersCount() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  return rows[0]?.count ?? 0;
}

async function ensureMigrations() {
  await pool.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS biometric_verified BOOLEAN NOT NULL DEFAULT FALSE
  `);
  await pool.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS moodle_id VARCHAR(64) UNIQUE
  `);
}

async function initDb() {
  const hasUsersTable = await tableExists('users');

  if (!hasUsersTable) {
    const schemaPath = path.join(__dirname, '../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(schema);
    console.log('[DB] Schema inicializado');
  }

  await ensureMigrations();

  const count = await usersCount();
  if (count === 0) {
    await seed({ endPool: false });
    console.log('[DB] Datos iniciales cargados');
  }
}

module.exports = initDb;
