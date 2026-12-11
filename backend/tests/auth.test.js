const request = require('supertest');
const app = require('../src/app');

const uniqueEmail = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

describe('Auth API', () => {
  describe('POST /api/auth/register', () => {
    it('returns 201 with user object excluding password', async () => {
      const email = uniqueEmail('register');
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Johnson',
          email,
          password: 'SecurePassword123!',
        });

      expect(res.status).toBe(201);

      const user = res.body.user ?? res.body;
      expect(user).toHaveProperty('email', email);
      expect(user).toHaveProperty('name', 'Alice Johnson');
      expect(user).not.toHaveProperty('password');
      expect(user).not.toHaveProperty('password_hash');
      expect(res.body).not.toHaveProperty('password');
    });

    it('returns 400 if required fields are missing', async () => {
      const missingPasswordRes = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Bob',
          email: uniqueEmail('missing-pw'),
        });

      expect(missingPasswordRes.status).toBe(400);

      const missingEmailRes = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Bob',
          password: 'SecurePassword123!',
        });

      expect(missingEmailRes.status).toBe(400);
    });

    it('returns 409 if email already exists', async () => {
      const email = uniqueEmail('duplicate');
      const payload = {
        name: 'Charlie Brown',
        email,
        password: 'SecurePassword123!',
      };

      const firstRes = await request(app)
        .post('/api/auth/register')
        .send(payload);
      expect(firstRes.status).toBe(201);

      const duplicateRes = await request(app)
        .post('/api/auth/register')
        .send(payload);
      expect(duplicateRes.status).toBe(409);
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns 200 with a JWT token and user role', async () => {
      const email = uniqueEmail('login-ok');
      const password = 'SecurePassword123!';

      const registerRes = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Dana White',
          email,
          password,
        });
      expect(registerRes.status).toBe(201);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email, password });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body).toHaveProperty('token');
      expect(typeof loginRes.body.token).toBe('string');
      expect(loginRes.body.token.split('.')).toHaveLength(3);

      const role = loginRes.body.role ?? loginRes.body.user?.role;
      expect(typeof role).toBe('string');
      expect(role.length).toBeGreaterThan(0);
    });

    it('returns 401 if password is wrong', async () => {
      const email = uniqueEmail('login-fail');

      const registerRes = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Eve Adams',
          email,
          password: 'CorrectPassword123!',
        });
      expect(registerRes.status).toBe(201);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email,
          password: 'WrongPassword123!',
        });

      expect(loginRes.status).toBe(401);
    });
  });
});
