const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

let pool = null;
let tableReadyPromise = null;

function getConnectionString() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
}

function hasDb() {
  if (process.env.DISABLE_DB === 'true') return false;
  return Boolean(getConnectionString());
}

function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: getConnectionString(),
      ssl: { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' },
      max: 3,
    });
  }
  return pool;
}

async function ensureTable() {
  if (!tableReadyPromise) {
    tableReadyPromise = getPool()
      .query(
        `CREATE TABLE IF NOT EXISTS app_store (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        )`
      )
      .catch((err) => {
        tableReadyPromise = null;
        throw err;
      });
  }
  return tableReadyPromise;
}

function readLocalJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

function writeLocalJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

async function getStore(key, localFile, fallback) {
  if (!hasDb()) {
    return readLocalJson(localFile, fallback);
  }
  await ensureTable();
  const res = await getPool().query('SELECT value FROM app_store WHERE key = $1', [key]);
  if (res.rows.length > 0) {
    return res.rows[0].value;
  }
  const seed = readLocalJson(localFile, fallback);
  await getPool().query(
    `INSERT INTO app_store (key, value) VALUES ($1, $2::jsonb)
     ON CONFLICT (key) DO NOTHING`,
    [key, JSON.stringify(seed)]
  );
  return seed;
}

async function setStore(key, localFile, data) {
  if (!hasDb()) {
    writeLocalJson(localFile, data);
    return;
  }
  await ensureTable();
  await getPool().query(
    `INSERT INTO app_store (key, value, updated_at) VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, JSON.stringify(data)]
  );
}

module.exports = {
  hasDb,
  getStore,
  setStore,
};
