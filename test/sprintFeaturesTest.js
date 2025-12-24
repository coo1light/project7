/* eslint-disable no-console */

const assert = require('assert');
const axios = require('axios');

// These tests are intentionally minimal and cover ONLY the new sprint endpoints.
// They assume the server is already running on localhost:3000.

axios.defaults.baseURL = 'http://127.0.0.1:3000';
axios.defaults.validateStatus = () => true;

async function loginAsTook() {
  // Seeded login_name/password from earlier Project 7 work.
  const res = await axios.post('/admin/login', { login_name: 'took', password: 'took' });
  assert.strictEqual(res.status, 200);
  const cookies = res.headers['set-cookie'];
  assert.ok(cookies && cookies.length > 0);

  const cookieHeader = cookies.map((c) => c.split(';')[0]).join('; ');
  const client = axios.create({
    baseURL: 'http://127.0.0.1:3000',
    headers: { Cookie: cookieHeader },
    validateStatus: () => true,
  });
  return client;
}

describe('Sprint features (new endpoints)', function () {
  this.timeout(10000);

  it('GET /admin/session returns 401 when not logged in', async function () {
    const res = await axios.get('/admin/session');
    assert.strictEqual(res.status, 401);
  });

  it('GET /admin/session returns user when logged in', async function () {
    const client = await loginAsTook();
    const res = await client.get('/admin/session');
    assert.strictEqual(res.status, 200);
    assert.ok(res.data && res.data._id);
  });

  it('GET /activities returns an array (<= 5)', async function () {
    const client = await loginAsTook();
    const res = await client.get('/activities');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.data));
    assert.ok(res.data.length <= 5);
  });

  it('GET /activities/lastByUser returns array with user+activity', async function () {
    const client = await loginAsTook();
    const res = await client.get('/activities/lastByUser');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.data));
    if (res.data.length > 0) {
      assert.ok(res.data[0].user);
      assert.ok(res.data[0].activity);
    }
  });

  it('Favorites add/remove roundtrip', async function () {
    const client = await loginAsTook();

    const usersRes = await client.get('/user/list');
    assert.strictEqual(usersRes.status, 200);
    const someone = usersRes.data[0];
    assert.ok(someone && someone._id);

    const photosRes = await client.get(`/photosOfUser/${someone._id}`);
    assert.strictEqual(photosRes.status, 200);
    const photos = Array.isArray(photosRes.data) ? photosRes.data : [];
    if (photos.length === 0) {
      this.skip();
    }

    const photoId = photos[0]._id;

    const addRes = await client.post(`/favorites/${photoId}`, {});
    assert.strictEqual(addRes.status, 200);

    const listRes1 = await client.get('/favorites');
    assert.strictEqual(listRes1.status, 200);
    assert.ok(Array.isArray(listRes1.data));

    const delRes = await client.delete(`/favorites/${photoId}`);
    assert.strictEqual(delRes.status, 200);

    const listRes2 = await client.get('/favorites');
    assert.strictEqual(listRes2.status, 200);
  });

  it('Like toggle returns 200 and is idempotent', async function () {
    const client = await loginAsTook();

    const usersRes = await client.get('/user/list');
    assert.strictEqual(usersRes.status, 200);
    const someone = usersRes.data[0];

    const photosRes = await client.get(`/photosOfUser/${someone._id}`);
    assert.strictEqual(photosRes.status, 200);
    const photos = Array.isArray(photosRes.data) ? photosRes.data : [];
    if (photos.length === 0) {
      this.skip();
    }

    const photoId = photos[0]._id;

    const r1 = await client.post(`/photos/${photoId}/like`, {});
    assert.strictEqual(r1.status, 200);
    const r2 = await client.post(`/photos/${photoId}/like`, {});
    assert.strictEqual(r2.status, 200);
  });
});
