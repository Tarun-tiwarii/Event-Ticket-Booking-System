const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const eventRepository = require('../repositories/eventRepository');

const router = express.Router();

const REQUIRED_TEXT_FIELDS = ['eventCode', 'name', 'venue', 'category'];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseDateIso(value, endOfDayIfDateOnly = false) {
  if (!isNonEmptyString(value)) {
    return null;
  }
  const trimmed = value.trim();
  const normalizedInput =
    endOfDayIfDateOnly && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
      ? `${trimmed}T23:59:59.999Z`
      : trimmed;

  const timestamp = Date.parse(normalizedInput);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return new Date(timestamp).toISOString();
}

function parseNonNegativeNumber(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return null;
  }
  return num;
}

function parseNonNegativeInteger(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    return null;
  }
  return num;
}

function validateCreatePayload(body = {}) {
  for (const field of REQUIRED_TEXT_FIELDS) {
    if (!isNonEmptyString(body[field])) {
      return { error: `${field} is required` };
    }
  }

  const dateTime = parseDateIso(body.dateTime);
  if (!dateTime) {
    return { error: 'Valid dateTime is required' };
  }

  const ticketPrice = parseNonNegativeNumber(body.ticketPrice);
  if (ticketPrice === null) {
    return { error: 'Valid non-negative ticketPrice is required' };
  }

  const seatsAvailable = parseNonNegativeInteger(body.seatsAvailable);
  if (seatsAvailable === null) {
    return { error: 'Valid non-negative integer seatsAvailable is required' };
  }

  return {
    data: {
      eventCode: body.eventCode.trim(),
      name: body.name.trim(),
      venue: body.venue.trim(),
      category: body.category.trim(),
      dateTime,
      ticketPrice,
      seatsAvailable,
    },
  };
}

function validateUpdatePayload(body = {}) {
  const updates = {};

  for (const field of REQUIRED_TEXT_FIELDS) {
    if (body[field] !== undefined) {
      if (!isNonEmptyString(body[field])) {
        return { error: `${field} must be a non-empty string` };
      }
      updates[field] = body[field].trim();
    }
  }

  if (body.dateTime !== undefined) {
    const dateTime = parseDateIso(body.dateTime);
    if (!dateTime) {
      return { error: 'Valid dateTime is required' };
    }
    updates.dateTime = dateTime;
  }

  if (body.ticketPrice !== undefined) {
    const ticketPrice = parseNonNegativeNumber(body.ticketPrice);
    if (ticketPrice === null) {
      return { error: 'Valid non-negative ticketPrice is required' };
    }
    updates.ticketPrice = ticketPrice;
  }

  if (body.seatsAvailable !== undefined) {
    const seatsAvailable = parseNonNegativeInteger(body.seatsAvailable);
    if (seatsAvailable === null) {
      return { error: 'Valid non-negative integer seatsAvailable is required' };
    }
    updates.seatsAvailable = seatsAvailable;
  }

  return { data: updates };
}

function buildSearchFilters(query = {}) {
  const filters = {};

  if (isNonEmptyString(query.name)) {
    filters.name = query.name.trim();
  }
  if (isNonEmptyString(query.venue)) {
    filters.venue = query.venue.trim();
  }
  if (isNonEmptyString(query.category)) {
    filters.category = query.category.trim();
  }

  if (query.startDate !== undefined) {
    const startDate = parseDateIso(query.startDate);
    if (!startDate) {
      return { error: 'Invalid startDate query parameter' };
    }
    filters.startDate = startDate;
  }

  if (query.endDate !== undefined) {
    const endDate = parseDateIso(query.endDate, true);
    if (!endDate) {
      return { error: 'Invalid endDate query parameter' };
    }
    filters.endDate = endDate;
  }

  if (query.minPrice !== undefined) {
    const minPrice = parseNonNegativeNumber(query.minPrice);
    if (minPrice === null) {
      return { error: 'Invalid minPrice query parameter' };
    }
    filters.minPrice = minPrice;
  }

  if (query.maxPrice !== undefined) {
    const maxPrice = parseNonNegativeNumber(query.maxPrice);
    if (maxPrice === null) {
      return { error: 'Invalid maxPrice query parameter' };
    }
    filters.maxPrice = maxPrice;
  }

  return { filters };
}

router.use(authenticate);

// Registered before /:id routes so /api/events/search matches properly.
router.get('/search', async (req, res) => {
  try {
    const { filters, error } = buildSearchFilters(req.query);
    if (error) {
      return res.status(400).json({ error });
    }

    const events = await eventRepository.searchEvents(filters);
    return res.status(200).json({ events });
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/', async (req, res) => {
  try {
    const events = await eventRepository.findUpcoming();
    return res.status(200).json({ events });
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const { data, error } = validateCreatePayload(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const existing = await eventRepository.findByCode(data.eventCode);
    if (existing) {
      return res.status(409).json({ error: 'eventCode already exists' });
    }

    const event = await eventRepository.createEvent(data);
    return res.status(201).json({ event });
  } catch (err) {
    if (err && err.code === 'SQLITE_CONSTRAINT') {
      return res.status(409).json({ error: 'eventCode already exists' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Invalid event ID' });
    }

    const existing = await eventRepository.findById(eventId);
    if (!existing) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const { data, error } = validateUpdatePayload(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    if (data.eventCode && data.eventCode !== existing.eventCode) {
      const codeOwner = await eventRepository.findByCode(data.eventCode);
      if (codeOwner && codeOwner.id !== eventId) {
        return res.status(409).json({ error: 'eventCode already exists' });
      }
    }

    const updated = await eventRepository.updateEventById(eventId, data);
    return res.status(200).json({ event: updated });
  } catch (err) {
    if (err && err.code === 'SQLITE_CONSTRAINT') {
      return res.status(409).json({ error: 'eventCode already exists' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Invalid event ID' });
    }

    const result = await eventRepository.deleteEventById(eventId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    return res.status(200).json({ message: 'Event deleted' });
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
