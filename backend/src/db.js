const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbFileName = process.env.NODE_ENV === 'test' ? 'test.sqlite' : 'database.sqlite';
const dbPath = path.join(__dirname, '..', dbFileName);

const db = new sqlite3.Database(dbPath);

const schemaStatements = [
  'PRAGMA foreign_keys = ON',
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eventCode TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    venue TEXT NOT NULL,
    category TEXT NOT NULL,
    dateTime TEXT NOT NULL,
    ticketPrice REAL NOT NULL,
    seatsAvailable INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId INTEGER NOT NULL,
    eventId INTEGER NOT NULL,
    tickets INTEGER NOT NULL,
    totalPrice REAL NOT NULL,
    bookedAt TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed',
    FOREIGN KEY (userId) REFERENCES users(id),
    FOREIGN KEY (eventId) REFERENCES events(id)
  )`,
];

/**
 * Initialize database schema and pragmas once on startup.
 * All promisified helpers await this promise to avoid startup race conditions.
 */
const ready = new Promise((resolve, reject) => {
  db.serialize(() => {
    let settled = false;
    schemaStatements.forEach((sql, index) => {
      db.run(sql, (err) => {
        if (settled) {
          return;
        }
        if (err) {
          settled = true;
          reject(err);
          return;
        }
        if (index === schemaStatements.length - 1) {
          settled = true;
          resolve();
        }
      });
    });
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

let txQueue = Promise.resolve();

/**
 * Run an async callback inside a serialized SQLite transaction.
 */
async function withTransaction(work) {
  const execute = async () => {
    await run('BEGIN IMMEDIATE');
    try {
      const result = await work();
      await run('COMMIT');
      return result;
    } catch (err) {
      await run('ROLLBACK').catch(() => {});
      throw err;
    }
  };

  const next = txQueue.then(execute, execute);
  txQueue = next.catch(() => {});
  return next;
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
  withTransaction,
  close,
};
