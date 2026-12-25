const { describe, it, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, startDb, stopDb, clearDb, registerUser } = require('./setup');
const User = require('../src/models/User');

before(startDb);
after(stopDb);
afterEach(clearDb);

const fieldsOf = (res) => res.body.error.details.map((d) => d.field);

describe('POST /api/auth/register', () => {
  it('creates a user, hashes the password and returns a token', async () => {
    const { res } = await registerUser();
    assert.equal(res.status, 201);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(res.body.user.name, 'Test User');
    assert.equal(res.body.user.email, 'test@example.com');
    assert.equal(res.body.user.password, undefined, 'password must never be returned');

    const stored = await User.findOne({ email: 'test@example.com' }).select('+password');
    assert.notEqual(stored.password, 'password123');
    assert.match(stored.password, /^\$2[aby]\$/); // bcrypt hash
  });

  it('normalises email case and rejects duplicates with 409', async () => {
    await registerUser({ email: 'Dup@Example.com' });
    const { res } = await registerUser({ email: 'dup@example.com' });
    assert.equal(res.status, 409);
  });

  it('returns field-level validation errors', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'nope', password: 'short' });
    assert.equal(res.status, 400);
    for (const field of ['name', 'email', 'password']) assert.ok(fieldsOf(res).includes(field), field);
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Malformed JSON body');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => registerUser());

  it('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'TEST@example.com', password: 'password123' });
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, 'string');
  });

  it('gives the same 401 for wrong password and unknown email', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: 'test@example.com', password: 'wrongpass1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'password123' });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.error.message, unknown.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('requires a token', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('rejects a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi');
    assert.equal(res.status, 401);
  });

  it('returns the current user', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'test@example.com');
  });

  it('rejects a token whose user was deleted', async () => {
    const { token } = await registerUser();
    await User.deleteMany({});
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 401);
  });
});
