const { run, get, all } = require('../db');

const EVENT_COLUMNS =
  'id, eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable, created_at';

/**
 * Data-access repository for events, encapsulating SQL queries and filtering logic.
 */
async function findById(id) {
  return get(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`, [id]);
}

async function findByCode(eventCode) {
  return get(`SELECT ${EVENT_COLUMNS} FROM events WHERE eventCode = ?`, [eventCode]);
}

async function createEvent(eventData) {
  const { eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable } = eventData;
  const result = await run(
    `INSERT INTO events (eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable]
  );
  return findById(result.lastID);
}

async function findUpcoming(nowIso = new Date().toISOString()) {
  return all(
    `SELECT ${EVENT_COLUMNS} FROM events WHERE dateTime > ? ORDER BY dateTime ASC`,
    [nowIso]
  );
}

async function searchEvents(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.name) {
    conditions.push('LOWER(name) LIKE LOWER(?)');
    params.push(`%${filters.name}%`);
  }

  if (filters.venue) {
    conditions.push('LOWER(venue) LIKE LOWER(?)');
    params.push(`%${filters.venue}%`);
  }

  if (filters.category) {
    conditions.push('LOWER(category) = LOWER(?)');
    params.push(filters.category);
  }

  if (filters.startDate) {
    conditions.push('dateTime >= ?');
    params.push(filters.startDate);
  }

  if (filters.endDate) {
    conditions.push('dateTime <= ?');
    params.push(filters.endDate);
  }

  if (filters.minPrice !== undefined) {
    conditions.push('ticketPrice >= ?');
    params.push(filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    conditions.push('ticketPrice <= ?');
    params.push(filters.maxPrice);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return all(
    `SELECT ${EVENT_COLUMNS} FROM events ${whereClause} ORDER BY dateTime ASC`,
    params
  );
}

async function updateEventById(id, updates) {
  const entries = Object.entries(updates);
  if (entries.length === 0) {
    return findById(id);
  }

  const setClause = entries.map(([column]) => `${column} = ?`).join(', ');
  const values = entries.map(([, value]) => value);

  await run(`UPDATE events SET ${setClause} WHERE id = ?`, [...values, id]);
  return findById(id);
}

async function deleteEventById(id) {
  return run('DELETE FROM events WHERE id = ?', [id]);
}

module.exports = {
  findById,
  findByCode,
  createEvent,
  findUpcoming,
  searchEvents,
  updateEventById,
  deleteEventById,
};
