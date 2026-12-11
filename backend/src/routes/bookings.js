const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const bookingRepository = require('../repositories/bookingRepository');

const router = express.Router();

function parsePositiveIntegerParam(rawValue) {
  const num = Number(rawValue);
  if (!Number.isInteger(num) || num <= 0) {
    return null;
  }
  return num;
}

function parsePositiveIntegerBodyField(value) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    return null;
  }
  return value;
}

function handleRouteError(res, err) {
  if (err && err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  return res.status(500).json({ error: 'Internal server error' });
}

router.use(authenticate);

router.post('/events/:id/book', async (req, res) => {
  try {
    const eventId = parsePositiveIntegerParam(req.params.id);
    if (!eventId) {
      return res.status(400).json({ error: 'Invalid event ID' });
    }

    const tickets = parsePositiveIntegerBodyField((req.body || {}).tickets);
    if (!tickets) {
      return res.status(400).json({ error: 'tickets must be a positive integer' });
    }

    const booking = await bookingRepository.bookEventTickets({
      userId: req.user.id,
      eventId,
      tickets,
    });

    return res.status(201).json({ booking });
  } catch (err) {
    return handleRouteError(res, err);
  }
});

router.post('/events/:id/add-seats', requireAdmin, async (req, res) => {
  try {
    const eventId = parsePositiveIntegerParam(req.params.id);
    if (!eventId) {
      return res.status(400).json({ error: 'Invalid event ID' });
    }

    const seats = parsePositiveIntegerBodyField((req.body || {}).seats);
    if (!seats) {
      return res.status(400).json({ error: 'seats must be a positive integer' });
    }

    const event = await bookingRepository.addEventSeats({ eventId, seats });
    return res.status(200).json({ event });
  } catch (err) {
    return handleRouteError(res, err);
  }
});

router.get('/bookings/me', async (req, res) => {
  try {
    const bookings = await bookingRepository.findBookingsByUserId(req.user.id);
    return res.status(200).json({ bookings });
  } catch (err) {
    return handleRouteError(res, err);
  }
});

router.post('/bookings/:id/cancel', async (req, res) => {
  try {
    const bookingId = parsePositiveIntegerParam(req.params.id);
    if (!bookingId) {
      return res.status(400).json({ error: 'Invalid booking ID' });
    }

    const booking = await bookingRepository.cancelBooking({
      bookingId,
      userId: req.user.id,
    });

    return res.status(200).json({ booking });
  } catch (err) {
    return handleRouteError(res, err);
  }
});

module.exports = router;
