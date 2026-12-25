const { describe, it, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, startDb, stopDb, clearDb, registerUser } = require('./setup');
const Application = require('../src/models/Application');

before(startDb);
after(stopDb);
afterEach(clearDb);

let token;
const auth = () => ({ Authorization: `Bearer ${token}` });
const createApplication = (body) => request(app).post('/api/applications').set(auth()).send(body);
const fieldsOf = (res) => res.body.error.details.map((d) => d.field);

beforeEach(async () => {
  ({ token } = await registerUser());
});

describe('CRUD', () => {
  it('creates an application with defaults and persists it', async () => {
    const res = await createApplication({ company: '  Acme ', role: 'Intern' });
    assert.equal(res.status, 201);
    assert.equal(res.body.company, 'Acme');
    assert.equal(res.body.status, 'wishlist');

    const inDb = await Application.findById(res.body._id);
    assert.equal(inDb.company, 'Acme');
  });

  it('validates required fields, enums and URLs', async () => {
    const res = await createApplication({ company: '', status: 'ghosted', jobUrl: 'not a url' });
    assert.equal(res.status, 400);
    for (const field of ['company', 'role', 'status', 'jobUrl']) assert.ok(fieldsOf(res).includes(field), field);
    const roleError = res.body.error.details.find((d) => d.field === 'role');
    assert.equal(roleError.message, 'Role is required', 'missing fields get a friendly message');
  });

  it('rejects non-http(s) job URLs such as javascript:', async () => {
    const res = await createApplication({ company: 'Acme', role: 'Dev', jobUrl: 'javascript:alert(1)' });
    assert.equal(res.status, 400);
    assert.ok(fieldsOf(res).includes('jobUrl'));
  });

  it('ignores a client-supplied owner', async () => {
    const res = await createApplication({ company: 'Acme', role: 'Dev', user: '507f1f77bcf86cd799439011' });
    assert.equal(res.status, 201);
    const inDb = await Application.findById(res.body._id);
    assert.notEqual(inDb.user.toString(), '507f1f77bcf86cd799439011');
  });

  it('reads, updates and deletes', async () => {
    const { body: created } = await createApplication({ company: 'Acme', role: 'Dev' });

    const got = await request(app).get(`/api/applications/${created._id}`).set(auth());
    assert.equal(got.status, 200);
    assert.equal(got.body._id, created._id);

    const patched = await request(app)
      .patch(`/api/applications/${created._id}`)
      .set(auth())
      .send({ status: 'interview', notes: 'Round 1 on Monday' });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.status, 'interview');
    assert.ok(patched.body.appliedDate, 'appliedDate is auto-filled when leaving wishlist');

    const del = await request(app).delete(`/api/applications/${created._id}`).set(auth());
    assert.equal(del.status, 204);
    assert.equal(await Application.countDocuments(), 0);
  });

  it('rejects empty and unknown fields on update', async () => {
    const { body: created } = await createApplication({ company: 'Acme', role: 'Dev' });
    const empty = await request(app).patch(`/api/applications/${created._id}`).set(auth()).send({});
    assert.equal(empty.status, 400);
    const unknown = await request(app).patch(`/api/applications/${created._id}`).set(auth()).send({ user: 'x' });
    assert.equal(unknown.status, 400);
  });

  it('rejects notes longer than 2000 characters on update', async () => {
    const { body: created } = await createApplication({ company: 'Acme', role: 'Dev', notes: 'original' });
    const patch = (notes) => request(app).patch(`/api/applications/${created._id}`).set(auth()).send({ notes });

    const tooLong = await patch('a'.repeat(2001));
    assert.equal(tooLong.status, 400);
    assert.deepEqual(fieldsOf(tooLong), ['notes']);
    assert.equal((await Application.findById(created._id)).notes, 'original', 'rejected update is not persisted');

    const atLimit = await patch('a'.repeat(2000));
    assert.equal(atLimit.status, 200, 'exactly 2000 characters is allowed');
    assert.equal(atLimit.body.notes.length, 2000);
  });

  it('returns 404 for malformed and missing ids', async () => {
    const bad = await request(app).get('/api/applications/not-an-id').set(auth());
    const missing = await request(app).get('/api/applications/507f1f77bcf86cd799439011').set(auth());
    assert.equal(bad.status, 404);
    assert.equal(missing.status, 404);
  });
});

describe('ownership', () => {
  it("prevents users from touching each other's applications", async () => {
    const { body: mine } = await createApplication({ company: 'Acme', role: 'Dev' });
    const { token: otherToken } = await registerUser({ email: 'other@example.com' });
    const other = { Authorization: `Bearer ${otherToken}` };

    assert.equal((await request(app).get(`/api/applications/${mine._id}`).set(other)).status, 404);
    assert.equal((await request(app).patch(`/api/applications/${mine._id}`).set(other).send({ notes: 'x' })).status, 404);
    assert.equal((await request(app).delete(`/api/applications/${mine._id}`).set(other)).status, 404);
    const list = await request(app).get('/api/applications').set(other);
    assert.equal(list.body.total, 0);
    assert.equal(await Application.countDocuments(), 1, 'original application is untouched');
  });
});

describe('follow-up date', () => {
  const patch = (id, body) => request(app).patch(`/api/applications/${id}`).set(auth()).send(body);

  it('stores, updates and clears the follow-up date', async () => {
    const res = await createApplication({ company: 'Acme', role: 'Dev', followUpDate: '2027-01-05' });
    assert.equal(res.status, 201);
    assert.equal(res.body.followUpDate.slice(0, 10), '2027-01-05');

    const cleared = await patch(res.body._id, { followUpDate: null });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.followUpDate, null);
  });

  it('clears the applied date with null instead of storing 1970-01-01', async () => {
    const { body: created } = await createApplication({ company: 'Acme', role: 'Dev', appliedDate: '2026-12-20' });
    const nulled = await patch(created._id, { appliedDate: null });
    assert.equal(nulled.body.appliedDate, null);
    const blank = await patch(created._id, { appliedDate: '' });
    assert.equal(blank.body.appliedDate, null);
  });

  it('rejects a follow-up date before the applied date, but allows the same day', async () => {
    const before = await createApplication({ company: 'Acme', role: 'Dev', appliedDate: '2026-12-20', followUpDate: '2026-12-19' });
    assert.equal(before.status, 400);
    assert.deepEqual(fieldsOf(before), ['followUpDate']);
    assert.equal(await Application.countDocuments(), 0);

    const sameDay = await createApplication({ company: 'Acme', role: 'Dev', appliedDate: '2026-12-20', followUpDate: '2026-12-20' });
    assert.equal(sameDay.status, 201);
  });

  it('rejects moving only the applied date past the stored follow-up date', async () => {
    const { body: created } = await createApplication({
      company: 'Acme', role: 'Dev', status: 'applied', appliedDate: '2026-12-20', followUpDate: '2026-12-27',
    });
    const res = await patch(created._id, { appliedDate: '2026-12-28' });
    assert.equal(res.status, 400);
    assert.deepEqual(fieldsOf(res), ['followUpDate']);
    const inDb = await Application.findById(created._id);
    assert.equal(inDb.appliedDate.toISOString().slice(0, 10), '2026-12-20', 'rejected update is not persisted');
  });

  it('skips the applied-date auto-fill when the follow-up date is already past', async () => {
    const { body: created } = await createApplication({ company: 'Acme', role: 'Dev', followUpDate: '2020-01-01' });
    const res = await patch(created._id, { status: 'applied' });
    assert.equal(res.status, 200, 'a plain status change must not fail validation');
    assert.equal(res.body.status, 'applied');
    assert.equal(res.body.appliedDate, undefined);
  });
});

describe('listing', () => {
  beforeEach(async () => {
    await createApplication({ company: 'Alpha', role: 'Frontend Intern', status: 'applied' });
    await createApplication({ company: 'Beta', role: 'Backend Intern', status: 'interview' });
    await createApplication({ company: 'Gamma (Remote)', role: 'Data Intern', status: 'applied' });
  });

  it('filters by status', async () => {
    const res = await request(app).get('/api/applications?status=applied').set(auth());
    assert.equal(res.body.total, 2);
  });

  it('searches company/role case-insensitively and treats input literally', async () => {
    const res = await request(app).get('/api/applications?search=backend').set(auth());
    assert.deepEqual(res.body.items.map((a) => a.company), ['Beta']);
    // "(Remote)" would be a regex group if not escaped
    const special = await request(app).get('/api/applications').query({ search: '(Remote)' }).set(auth());
    assert.equal(special.body.total, 1);
  });

  it('sorts and paginates', async () => {
    const res = await request(app).get('/api/applications?sort=company&limit=2&page=2').set(auth());
    assert.equal(res.body.total, 3);
    assert.equal(res.body.totalPages, 2);
    assert.equal(res.body.page, 2);
    assert.deepEqual(res.body.items.map((a) => a.company), ['Gamma (Remote)']);
  });

  it('rejects invalid query params', async () => {
    const res = await request(app).get('/api/applications?status=nope&limit=1000').set(auth());
    assert.equal(res.status, 400);
  });
});

describe('GET /api/applications/stats', () => {
  it('counts by status and computes response rate', async () => {
    await createApplication({ company: 'A', role: 'r', status: 'wishlist' });
    await createApplication({ company: 'B', role: 'r', status: 'applied' });
    await createApplication({ company: 'C', role: 'r', status: 'interview' });
    await createApplication({ company: 'D', role: 'r', status: 'rejected' });

    const res = await request(app).get('/api/applications/stats').set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 4);
    assert.deepEqual(res.body.byStatus, { wishlist: 1, applied: 1, interview: 1, offer: 0, rejected: 1 });
    assert.equal(res.body.responseRate, 67); // 2 responses out of 3 sent
  });
});

describe('misc', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.match(res.body.error.message, /not found/);
  });
});
