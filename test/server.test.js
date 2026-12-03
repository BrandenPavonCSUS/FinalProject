// Blackjack Tests - Room API over HTTP (SCRUM-29)

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createApp } from '../scripts/app.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
let server;
let base;

before(async () => {
  server = createServer(createApp({ root: ROOT }));
  await new Promise((done) => server.listen(0, done));
  base = `http://localhost:${server.address().port}`;
});

after(() => new Promise((done) => server.close(done)));

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

test('create, join and see each other through the API', async () => {
  const created = await call('POST', '/api/rooms', { name: 'Sam' });
  assert.equal(created.status, 201);
  assert.match(created.data.code, /^[A-Z0-9]{6}$/);

  const joined = await call('POST', `/api/rooms/${created.data.code}/players`, { name: 'Jay' });
  assert.equal(joined.status, 201);

  const hostView = await call('GET', `/api/rooms/${created.data.code}?playerId=${created.data.playerId}`);
  assert.equal(hostView.status, 200);
  assert.deepEqual(hostView.data.seats.map((s) => s?.name ?? null), ['Sam', 'Jay', null, null, null]);
  assert.equal(hostView.data.you.isHost, true);
});

test('errors: empty name, unknown code, full room', async () => {
  assert.deepEqual(await call('POST', '/api/rooms', { name: '' }), { status: 400, data: { error: 'Enter a name' } });
  assert.deepEqual(
    await call('POST', '/api/rooms/ZZZ999/players', { name: 'Jay' }),
    { status: 404, data: { error: 'Room not found' } },
  );

  const { data } = await call('POST', '/api/rooms', { name: 'P1' });
  for (const name of ['P2', 'P3', 'P4', 'P5']) await call('POST', `/api/rooms/${data.code}/players`, { name });
  assert.deepEqual(
    await call('POST', `/api/rooms/${data.code}/players`, { name: 'Late' }),
    { status: 409, data: { error: 'This room is full' } },
  );
});

test('only the host can deal, and others see the dealt cards', async () => {
  const host = (await call('POST', '/api/rooms', { name: 'Sam' })).data;
  const jay = (await call('POST', `/api/rooms/${host.code}/players`, { name: 'Jay' })).data;

  assert.equal((await call('POST', `/api/rooms/${host.code}/deal`, { playerId: jay.playerId })).status, 403);
  assert.equal((await call('POST', `/api/rooms/${host.code}/deal`, { playerId: host.playerId })).status, 200);

  const jayView = (await call('GET', `/api/rooms/${host.code}?playerId=${jay.playerId}`)).data;
  assert.equal(jayView.seats[0].cards.length, 2);
  assert.equal(jayView.seats[1].cards.length, 2);
  assert.equal(jayView.dealer.total, null);
});

test('leaving closes an empty room', async () => {
  const host = (await call('POST', '/api/rooms', { name: 'Sam' })).data;
  assert.equal((await call('POST', `/api/rooms/${host.code}/leave`, { playerId: host.playerId })).status, 204);
  assert.equal((await call('GET', `/api/rooms/${host.code}`)).status, 404);
});

test('bad JSON is rejected and site files are still served', async () => {
  const res = await fetch(`${base}/api/rooms`, { method: 'POST', body: '{not json' });
  assert.equal(res.status, 400);
  const page = await fetch(`${base}/ui/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<title>Blackjack<\/title>/);
});

test('paths outside the project folder are refused', async () => {
  // a raw request, because fetch() would tidy the ../ away before sending
  const { request } = await import('node:http');
  const status = await new Promise((done, fail) => {
    const req = request({ host: 'localhost', port: server.address().port, path: '/../../../etc/hosts' }, (res) => {
      res.resume();
      done(res.statusCode);
    });
    req.on('error', fail);
    req.end();
  });
  assert.ok(status === 403 || status === 404, `expected 403 or 404, got ${status}`);
});
