const { run, get, all, withTransaction } = require('../db');

const BOOKING_COLUMNS = 'id, userId, eventId, tickets, totalPrice, bookedAt, status';

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function findBookingById(id) {
  return get(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = ?`, [id]);
}

async function findBookingsByUserId(userId) {
  const rows = await all(
    `SELECT
       b.id,
       b.userId,
       b.eventId,
       b.tickets,
       b.totalPrice,
       b.bookedAt,
       b.status,
       e.eventCode AS eventCode,
       e.name AS eventName,
       e.venue AS eventVenue,
       e.category AS eventCategory,
       e.dateTime AS eventDateTime,
       e.ticketPrice AS eventTicketPrice
     FROM bookings b
     INNER JOIN events e ON e.id = b.eventId
     WHERE b.userId = ?
     ORDER BY b.bookedAt DESC, b.id DESC`,
    [userId]
  );

  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    tickets: row.tickets,
    totalPrice: row.totalPrice,
    bookedAt: row.bookedAt,
    status: row.status,
    event: {
      id: row.eventId,
      eventCode: row.eventCode,
      name: row.eventName,
      venue: row.eventVenue,
      category: row.eventCategory,
      dateTime: row.eventDateTime,
      ticketPrice: row.eventTicketPrice,
    },
  }));
}

async function bookEventTickets({ userId, eventId, tickets }) {
  return withTransaction(async () => {
    const event = await get(
      'SELECT id, dateTime, ticketPrice, seatsAvailable FROM events WHERE id = ?',
      [eventId]
    );
    if (!event) {
      throw createHttpError(404, 'Event not found');
    }

    if (Date.parse(event.dateTime) <= Date.now()) {
      throw createHttpError(400, 'Cannot book an event that has already started');
    }

    const updateResult = await run(
      'UPDATE events SET seatsAvailable = seatsAvailable - ? WHERE id = ? AND seatsAvailable >= ?',
      [tickets, eventId, tickets]
    );
    if (updateResult.changes === 0) {
      throw createHttpError(400, 'Not enough seats available');
    }

    const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));
    const bookedAt = new Date().toISOString();
    const status = 'confirmed';

    const insertResult = await run(
      `INSERT INTO bookings (userId, eventId, tickets, totalPrice, bookedAt, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, eventId, tickets, totalPrice, bookedAt, status]
    );

    return findBookingById(insertResult.lastID);
  });
}

async function addEventSeats({ eventId, seats }) {
  return withTransaction(async () => {
    const updateResult = await run(
      'UPDATE events SET seatsAvailable = seatsAvailable + ? WHERE id = ?',
      [seats, eventId]
    );
    if (updateResult.changes === 0) {
      throw createHttpError(404, 'Event not found');
    }

    return get(
      'SELECT id, eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable, created_at FROM events WHERE id = ?',
      [eventId]
    );
  });
}

async function cancelBooking({ bookingId, userId }) {
  return withTransaction(async () => {
    const booking = await get(
      `SELECT b.id, b.userId, b.eventId, b.tickets, b.status, e.dateTime AS eventDateTime
       FROM bookings b
       INNER JOIN events e ON e.id = b.eventId
       WHERE b.id = ?`,
      [bookingId]
    );
    if (!booking) {
      throw createHttpError(404, 'Booking not found');
    }

    if (booking.userId !== userId) {
      throw createHttpError(403, 'You can only cancel your own bookings');
    }

    if (booking.status === 'cancelled') {
      throw createHttpError(400, 'Booking is already cancelled');
    }

    if (Date.parse(booking.eventDateTime) <= Date.now()) {
      throw createHttpError(400, 'Cannot cancel a booking after the event has started');
    }

    const cancelResult = await run(
      "UPDATE bookings SET status = 'cancelled' WHERE id = ? AND status = 'confirmed'",
      [bookingId]
    );
    if (cancelResult.changes === 0) {
      throw createHttpError(400, 'Booking cannot be cancelled');
    }

    await run('UPDATE events SET seatsAvailable = seatsAvailable + ? WHERE id = ?', [
      booking.tickets,
      booking.eventId,
    ]);

    return findBookingById(bookingId);
  });
}

module.exports = {
  findBookingById,
  findBookingsByUserId,
  bookEventTickets,
  addEventSeats,
  cancelBooking,
};
