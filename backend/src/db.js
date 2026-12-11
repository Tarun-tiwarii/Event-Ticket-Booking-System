const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbFileName = process.env.NODE_ENV === 'test' ? 'test.sqlite' : 'database.sqlite';
const dbPath = path.join(__dirname, '..', dbFileName);

const db = new sqlite3.Database(dbPath);

/**
 * Initialize database schema and pragmas once on startup.
 * All promisified helpers await this promise to avoid startup race conditions.
 */
const ready = new Promise((resolve, reject) => {
  db.serialize(() => {
    db.run('PRAGMA foreign_keys = ON');
    db.run(
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      (err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve();
      }
    );
  });
});

/**
 * Execute a SQL statement (INSERT, UPDATE, DELETE) and return lastID and changes.
 */
async function run(sql, params = []) {
  await ready;
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) {
        reject(err);
        return;
      }
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

/**
 * Fetch a single row from the database.
 */
async function get(sql, params = []) {
  await ready;
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(row);
    });
  });
}

/**
 * Fetch all matching rows from the database.
 */
async function all(sql, params = []) {
  await ready;
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(rows);
    });
  });
}

/**
 * Close the SQLite database connection cleanly.
 */
async function close() {
  await ready;
  return new Promise((resolve, reject) => {
    db.close((err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
}

module.exports = {
  db,
  dbPath,
  ready,
  run,
  get,
  all,
  close,
};
