// End-to-end API tests against a throw-away database (no demo data).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORT}/api`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mfpb-test-'));
let srv;

async function call(method, url, token, body) {
  const r = await fetch(BASE + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const register = async (name) => (await call('POST', '/auth/register', null, { email: `${name}@test.se`, username: name, password: 'hemligt123' })).body;

before(async () => {
  srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.js'], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dir, NO_DEMO: '1', NODE_ENV: 'test' }, stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`${BASE}/competitions`); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('server did not start');
});
after(() => { srv?.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

const fish = (extra) => ({ species: 'gadda', weight_g: 4000, length_cm: 80, caught_at: '2026-06-01T08:00:00Z', lat: 59.3312, lng: 18.0712, water_name: 'Hemliga viken', visibility: 'public', location_privacy: 'hidden', ...extra });

test('PB detection: first fish, a bigger fish and a smaller fish', async () => {
  const { token } = await register('pbtester');
  const a = await call('POST', '/catches', token, fish());
  assert.equal(a.status, 200);
  assert.equal(a.body.pb.firstOfSpecies, true);
  const b = await call('POST', '/catches', token, fish({ weight_g: 5200, length_cm: 78 }));
  assert.equal(b.body.pb.isPB, true);
  assert.equal(b.body.pb.weight.prev, 4000);
  assert.equal(b.body.pb.length, null);
  const c = await call('POST', '/catches', token, fish({ weight_g: 1000, length_cm: 50 }));
  assert.equal(c.body.pb.isPB, false);
});

test('offline sync: same client_id is stored only once', async () => {
  const { token } = await register('offline');
  const one = await call('POST', '/catches', token, fish({ client_id: 'abc-123' }));
  const two = await call('POST', '/catches', token, fish({ client_id: 'abc-123' }));
  assert.equal(two.body.duplicate, true);
  assert.equal(two.body.catch.id, one.body.catch.id);
  const list = await call('GET', '/catches?user=me', token);
  assert.equal(list.body.catches.length, 1);
});

test('location privacy: hidden, approximate and exact', async () => {
  const owner = await register('owner');
  const viewer = await register('viewer');
  for (const p of ['hidden', 'approx', 'exact']) await call('POST', '/catches', owner.token, fish({ location_privacy: p, notes: p }));
  const seen = (await call('GET', `/catches?user=${owner.user.id}`, viewer.token)).body.catches;
  const by = Object.fromEntries(seen.map((c) => [c.location_privacy, c]));
  assert.equal(by.hidden.lat, null);
  assert.equal(by.hidden.water_name, null);
  assert.notEqual(by.approx.lat, 59.3312);
  assert.ok(Math.abs(by.approx.lat - 59.3312) < 0.1);
  assert.equal(by.approx.water_name, null);
  assert.equal(by.exact.lat, 59.3312);
  // The owner always sees the exact spot
  const mine = (await call('GET', '/catches?user=me', owner.token)).body.catches;
  assert.ok(mine.every((c) => c.lat === 59.3312));
});

test('visibility: private catches never reach others, followers-only needs a follow', async () => {
  const owner = await register('owner2');
  const viewer = await register('viewer2');
  await call('POST', '/catches', owner.token, fish({ visibility: 'private' }));
  await call('POST', '/catches', owner.token, fish({ visibility: 'followers' }));
  let seen = (await call('GET', `/catches?user=${owner.user.id}`, viewer.token)).body.catches;
  assert.equal(seen.length, 0);
  await call('POST', `/users/${owner.user.id}/follow`, viewer.token);
  seen = (await call('GET', `/catches?user=${owner.user.id}`, viewer.token)).body.catches;
  assert.deepEqual(seen.map((c) => c.visibility), ['followers']);
  const anon = (await call('GET', `/catches?user=${owner.user.id}`)).body.catches;
  assert.equal(anon.length, 0);
});

test('auth: wrong password is rejected and protected routes need a token', async () => {
  await register('authuser');
  const bad = await call('POST', '/auth/login', null, { email: 'authuser', password: 'fel-losen' });
  assert.equal(bad.status, 401);
  const me = await call('GET', '/auth/me');
  assert.equal(me.status, 401);
});
