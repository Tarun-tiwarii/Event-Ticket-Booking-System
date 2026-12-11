const request = require('supertest');
const app = require('../src/app');
const { run, close } = require('../src/db');

const futureIsoDate = (daysFromNow) =>
  new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

const pastIsoDate = (daysAgo) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

const extractEvents = (body) => (Array.isArray(body) ? body : body.events);
const extractEvent = (body) => body.event ?? body;
const extractBooking = (body) => body.booking ?? body;
const extractBookings = (body) => (Array.isArray(body) ? body : body.bookings);

async function registerAndLogin({ name, email, password, isAdmin = false }) {
  const registerRes = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password });
  expect(registerRes.status).toBe(201);

  if (isAdmin) {
    await run("UPDATE users SET role = 'admin' WHERE email = ?", [email.toLowerCase()]);
  }

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password });
  expect(loginRes.status).toBe(200);

  return {
    token: loginRes.body.token,
    user: loginRes.body.user ?? registerRes.body.user ?? registerRes.body,
  };
}

async function createEvent(adminToken, overrides = {}) {
  const payload = {
    eventCode: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: 'Concert Live',
    venue: 'City Arena',
    category: 'Music',
    dateTime: futureIsoDate(7),
    ticketPrice: 50,
    seatsAvailable: 20,
    ...overrides,
  };

  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(payload);
  expect(res.status).toBe(201);
  return extractEvent(res.body);
}

async function getEventSeats(token, eventId) {
  const res = await request(app)
    .get('/api/events')
    .set('Authorization', `Bearer ${token}`);
  expect(res.status).toBe(200);
  const found = extractEvents(res.body).find((e) => e.id === eventId);
  expect(found).toBeDefined();
  return found.seatsAvailable;
}

describe('Bookings & Seat Management API', () => {
  let adminAuth;
  let userAuth;
  let otherUserAuth;

  beforeEach(async () => {
    await run('DELETE FROM bookings').catch((err) => {
      if (!String(err.message).includes('no such table')) {
        throw err;
      }
    });
    await run('DELETE FROM events');
    await run('DELETE FROM users');

    adminAuth = await registerAndLogin({
      name: 'Admin User',
      email: 'admin@bookings.test',
      password: 'Password123!',
      isAdmin: true,
    });

    userAuth = await registerAndLogin({
      name: 'Primary User',
      email: 'user1@bookings.test',
      password: 'Password123!',
    });

    otherUserAuth = await registerAndLogin({
      name: 'Other User',
      email: 'user2@bookings.test',
      password: 'Password123!',
    });
  });

  afterAll(async () => {
    await run('DELETE FROM bookings').catch((err) => {
      if (!String(err.message).includes('no such table')) {
        throw err;
      }
    });
    await close();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decreases seatsAvailable, and stores booking metadata', async () => {
      const event = await createEvent(adminAuth.token, {
        ticketPrice: 75,
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAuth.token}`)
        .send({ tickets: 2 });

      expect([200, 201]).toContain(res.status);
      const booking = extractBooking(res.body);
      expect(booking).toMatchObject({
        userId: userAuth.user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 150,
        status: 'confirmed',
      });
      expect(booking.bookedAt).toBeDefined();
      expect(Number.isNaN(Date.parse(booking.bookedAt))).toBe(false);

      const remainingSeats = await getEventSeats(userAuth.token, event.id);
      expect(remainingSeats).toBe(8);
    });

    it('rejects non-integer, < 1, or > seatsAvailable ticket counts with 400 without changing seats', async () => {
      const event = await createEvent(adminAuth.token, { seatsAvailable: 5 });

      for (const invalidTickets of [0, -2, 1.5, 'two', 6]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userAuth.token}`)
          .send({ tickets: invalidTickets });

        expect(res.status).toBe(400);
      }

      const remainingSeats = await getEventSeats(userAuth.token, event.id);
      expect(remainingSeats).toBe(5);
    });

    it('rejects booking an event whose dateTime has already passed with 400', async () => {
      const pastEvent = await createEvent(adminAuth.token, {
        dateTime: pastIsoDate(2),
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userAuth.token}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('returns 403 for regular users and increases seatsAvailable for admin', async () => {
      const event = await createEvent(adminAuth.token, { seatsAvailable: 20 });

      const userRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userAuth.token}`)
        .send({ seats: 50 });
      expect(userRes.status).toBe(403);

      const adminRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ seats: 50 });
      expect(adminRes.status).toBe(200);

      const updatedSeats = await getEventSeats(adminAuth.token, event.id);
      expect(updatedSeats).toBe(70);
    });

    it('rejects non-positive or non-integer seat counts with 400', async () => {
      const event = await createEvent(adminAuth.token, { seatsAvailable: 20 });

      for (const invalidSeats of [0, -10, 4.5, 'fifty']) {
        const res = await request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminAuth.token}`)
          .send({ seats: invalidSeats });
        expect(res.status).toBe(400);
      }

      const seatsAfter = await getEventSeats(adminAuth.token, event.id);
      expect(seatsAfter).toBe(20);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings along with event details', async () => {
      const event1 = await createEvent(adminAuth.token, {
        eventCode: 'EVT-ME-1',
        name: 'Jazz Night',
        venue: 'Blue Note',
        ticketPrice: 40,
        seatsAvailable: 30,
      });
      const event2 = await createEvent(adminAuth.token, {
        eventCode: 'EVT-ME-2',
        name: 'Tech Expo',
        venue: 'Convention Hall',
        ticketPrice: 100,
        seatsAvailable: 40,
      });

      const userBookRes = await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${userAuth.token}`)
        .send({ tickets: 3 });
      expect([200, 201]).toContain(userBookRes.status);

      const otherBookRes = await request(app)
        .post(`/api/events/${event2.id}/book`)
        .set('Authorization', `Bearer ${otherUserAuth.token}`)
        .send({ tickets: 1 });
      expect([200, 201]).toContain(otherBookRes.status);

      const meRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userAuth.token}`);

      expect(meRes.status).toBe(200);
      const bookings = extractBookings(meRes.body);
      expect(Array.isArray(bookings)).toBe(true);
      expect(bookings).toHaveLength(1);

      const booking = bookings[0];
      expect(booking).toMatchObject({
        userId: userAuth.user.id,
        eventId: event1.id,
        tickets: 3,
        totalPrice: 120,
        status: 'confirmed',
      });

      const eventName = booking.event?.name ?? booking.eventName ?? booking.name;
      const eventVenue = booking.event?.venue ?? booking.venue;
      const eventCode = booking.event?.eventCode ?? booking.eventCode;
      expect(eventName).toBe('Jazz Night');
      expect(eventVenue).toBe('Blue Note');
      expect(eventCode).toBe('EVT-ME-1');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('forbids another user from cancelling someone else booking with 403', async () => {
      const event = await createEvent(adminAuth.token, { seatsAvailable: 15 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAuth.token}`)
        .send({ tickets: 2 });
      expect([200, 201]).toContain(bookRes.status);
      const bookingId = extractBooking(bookRes.body).id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserAuth.token}`);
      expect(cancelRes.status).toBe(403);
    });

    it('rejects cancelling a booking once the event has started with 400', async () => {
      const event = await createEvent(adminAuth.token, {
        dateTime: futureIsoDate(3),
        seatsAvailable: 15,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAuth.token}`)
        .send({ tickets: 2 });
      expect([200, 201]).toContain(bookRes.status);
      const bookingId = extractBooking(bookRes.body).id;

      await run('UPDATE events SET dateTime = ? WHERE id = ?', [pastIsoDate(1), event.id]);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAuth.token}`);
      expect(cancelRes.status).toBe(400);
    });

    it('cancels booking, restores seatsAvailable, and rejects double cancellation with 400', async () => {
      const event = await createEvent(adminAuth.token, { seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAuth.token}`)
        .send({ tickets: 4 });
      expect([200, 201]).toContain(bookRes.status);
      const bookingId = extractBooking(bookRes.body).id;

      expect(await getEventSeats(userAuth.token, event.id)).toBe(6);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAuth.token}`);
      expect(cancelRes.status).toBe(200);

      const cancelled = extractBooking(cancelRes.body);
      expect(cancelled.status).toBe('cancelled');
      expect(await getEventSeats(userAuth.token, event.id)).toBe(10);

      const secondCancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAuth.token}`);
      expect(secondCancelRes.status).toBe(400);
    });
  });
});
