const request = require('supertest');
const app = require('../src/app');
const { run, close } = require('../src/db');

const futureIsoDate = (daysFromNow) =>
  new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

const pastIsoDate = (daysAgo) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

const extractEvents = (body) => (Array.isArray(body) ? body : body.events);
const extractEvent = (body) => body.event ?? body;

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
  return loginRes.body.token;
}

describe('Events API', () => {
  let adminToken;
  let userToken;

  beforeEach(async () => {
    await run('DELETE FROM events').catch((err) => {
      if (!String(err.message).includes('no such table')) {
        throw err;
      }
    });
    await run('DELETE FROM users');

    adminToken = await registerAndLogin({
      name: 'Admin User',
      email: 'admin@events.test',
      password: 'Password123!',
      isAdmin: true,
    });

    userToken = await registerAndLogin({
      name: 'Regular User',
      email: 'user@events.test',
      password: 'Password123!',
      isAdmin: false,
    });
  });

  afterAll(async () => {
    await close();
  });

  const makeEventPayload = (overrides = {}) => ({
    eventCode: 'EVT-001',
    name: 'Summer Music Festival',
    venue: 'Central Park',
    category: 'Music',
    dateTime: futureIsoDate(10),
    ticketPrice: 99.5,
    seatsAvailable: 250,
    ...overrides,
  });

  describe('POST /api/events', () => {
    it('returns 401 when unauthenticated and 403 for non-admin users', async () => {
      const payload = makeEventPayload();

      const unauthRes = await request(app).post('/api/events').send(payload);
      expect(unauthRes.status).toBe(401);

      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);
      expect(userRes.status).toBe(403);
    });

    it('returns 400 when required fields are missing', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-MISSING',
          name: 'Incomplete Event',
        });

      expect(res.status).toBe(400);
    });

    it('creates an event as admin and rejects duplicate eventCode with 400 or 409', async () => {
      const payload = makeEventPayload({ eventCode: 'EVT-UNIQUE-1' });

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(createRes.status).toBe(201);
      const created = extractEvent(createRes.body);
      expect(created).toHaveProperty('id');
      expect(created).toMatchObject({
        eventCode: payload.eventCode,
        name: payload.name,
        venue: payload.venue,
        category: payload.category,
        ticketPrice: payload.ticketPrice,
        seatsAvailable: payload.seatsAvailable,
      });

      const duplicateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(makeEventPayload({ eventCode: 'EVT-UNIQUE-1', name: 'Duplicate Code Event' }));

      expect([400, 409]).toContain(duplicateRes.status);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events where dateTime is in the future', async () => {
      const pastEvent = makeEventPayload({
        eventCode: 'EVT-PAST',
        name: 'Past Gala',
        dateTime: pastIsoDate(5),
      });
      const upcomingEvent1 = makeEventPayload({
        eventCode: 'EVT-UP-1',
        name: 'Upcoming Gala 1',
        dateTime: futureIsoDate(3),
      });
      const upcomingEvent2 = makeEventPayload({
        eventCode: 'EVT-UP-2',
        name: 'Upcoming Gala 2',
        dateTime: futureIsoDate(12),
      });

      for (const evt of [pastEvent, upcomingEvent1, upcomingEvent2]) {
        const res = await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(evt);
        expect(res.status).toBe(201);
      }

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(listRes.status).toBe(200);
      const events = extractEvents(listRes.body);
      expect(Array.isArray(events)).toBe(true);

      const codes = events.map((e) => e.eventCode);
      expect(codes).toContain('EVT-UP-1');
      expect(codes).toContain('EVT-UP-2');
      expect(codes).not.toContain('EVT-PAST');
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const seedEvents = [
        makeEventPayload({
          eventCode: 'EVT-S1',
          name: 'Rock Concert Night',
          venue: 'Madison Square Garden',
          category: 'Music',
          dateTime: futureIsoDate(5),
          ticketPrice: 120,
          seatsAvailable: 200,
        }),
        makeEventPayload({
          eventCode: 'EVT-S2',
          name: 'Tech Summit 2027',
          venue: 'Moscone Center',
          category: 'Conference',
          dateTime: futureIsoDate(15),
          ticketPrice: 250,
          seatsAvailable: 500,
        }),
        makeEventPayload({
          eventCode: 'EVT-S3',
          name: 'Jazz Evening',
          venue: 'Blue Note Club',
          category: 'Music',
          dateTime: futureIsoDate(30),
          ticketPrice: 60,
          seatsAvailable: 80,
        }),
      ];

      for (const evt of seedEvents) {
        const res = await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(evt);
        expect(res.status).toBe(201);
      }
    });

    it('filters by name, venue, and category', async () => {
      const byName = await request(app)
        .get('/api/events/search')
        .query({ name: 'Rock' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(extractEvents(byName.body).map((e) => e.eventCode)).toEqual(['EVT-S1']);

      const byVenue = await request(app)
        .get('/api/events/search')
        .query({ venue: 'Moscone' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(extractEvents(byVenue.body).map((e) => e.eventCode)).toEqual(['EVT-S2']);

      const byCategory = await request(app)
        .get('/api/events/search')
        .query({ category: 'Music' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(extractEvents(byCategory.body).map((e) => e.eventCode)).toEqual(
        expect.arrayContaining(['EVT-S1', 'EVT-S3'])
      );
      expect(extractEvents(byCategory.body)).toHaveLength(2);
    });

    it('filters by startDate, endDate, minPrice, and maxPrice', async () => {
      const byDateRange = await request(app)
        .get('/api/events/search')
        .query({
          startDate: futureIsoDate(10),
          endDate: futureIsoDate(20),
        })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.status).toBe(200);
      expect(extractEvents(byDateRange.body).map((e) => e.eventCode)).toEqual(['EVT-S2']);

      const byPriceRange = await request(app)
        .get('/api/events/search')
        .query({
          minPrice: 100,
          maxPrice: 200,
        })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPriceRange.status).toBe(200);
      expect(extractEvents(byPriceRange.body).map((e) => e.eventCode)).toEqual(['EVT-S1']);

      const combined = await request(app)
        .get('/api/events/search')
        .query({
          category: 'Music',
          maxPrice: 80,
        })
        .set('Authorization', `Bearer ${userToken}`);
      expect(combined.status).toBe(200);
      expect(extractEvents(combined.body).map((e) => e.eventCode)).toEqual(['EVT-S3']);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('returns 403 for non-admin users', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(makeEventPayload({ eventCode: 'EVT-PUT-AUTH' }));
      expect(createRes.status).toBe(201);
      const eventId = extractEvent(createRes.body).id;

      const userRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Name' });

      expect(userRes.status).toBe(403);
    });

    it('updates event details as admin and rejects duplicate eventCode', async () => {
      const firstRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(makeEventPayload({ eventCode: 'EVT-PUT-1', name: 'Original Event' }));
      expect(firstRes.status).toBe(201);
      const firstEvent = extractEvent(firstRes.body);

      const secondRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(makeEventPayload({ eventCode: 'EVT-PUT-2', name: 'Second Event' }));
      expect(secondRes.status).toBe(201);

      const updateRes = await request(app)
        .put(`/api/events/${firstEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Event Name',
          venue: 'Updated Arena',
          ticketPrice: 149.99,
          seatsAvailable: 300,
        });

      expect(updateRes.status).toBe(200);
      const updated = extractEvent(updateRes.body);
      expect(updated).toMatchObject({
        id: firstEvent.id,
        name: 'Updated Event Name',
        venue: 'Updated Arena',
        ticketPrice: 149.99,
        seatsAvailable: 300,
      });

      const dupCodeRes = await request(app)
        .put(`/api/events/${firstEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-PUT-2' });

      expect([400, 409]).toContain(dupCodeRes.status);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('returns 403 for non-admin users and deletes event as admin', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(makeEventPayload({ eventCode: 'EVT-DEL-1' }));
      expect(createRes.status).toBe(201);
      const eventId = extractEvent(createRes.body).id;

      const userDelRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDelRes.status).toBe(403);

      const adminDelRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect([200, 204]).toContain(adminDelRes.status);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.status).toBe(200);
      expect(extractEvents(listRes.body).map((e) => e.id)).not.toContain(eventId);
    });
  });
});
