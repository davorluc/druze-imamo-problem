import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io } from 'socket.io-client';

const send = (socket, event, data = {}) => socket.timeout(3000).emitWithAck(event, data);
async function command(socket, event, data) {
  const result = await send(socket, event, data);
  assert.equal(result.ok, true, `${event}: ${result.error}`);
  return result;
}
async function until(socket, matches) {
  const signal = AbortSignal.timeout(3000);
  while (!matches(socket.state)) await once(socket, 'state', { signal });
}

async function operation(t) {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  const directory = await mkdtemp(join(tmpdir(), 'druze-operations-'));
  // Advance the server clock via IPC, leaving real socket handlers and game ticks intact.
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    let now = Date.now();
    Date.now = () => now;
    process.on('message', time => { now = time; });
    process.channel.unref();
    await import('./server/index.js');
  `], { env: { ...process.env, PORT: String(port), PLAYTEST_DIR: directory }, stdio: ['ignore', 'pipe', 'inherit', 'ipc'] });
  const clients = [];
  async function stop() {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  }
  t.after(async () => {
    clients.forEach(socket => socket.disconnect());
    await stop();
    await rm(directory, { recursive: true, force: true });
  });
  await once(child.stdout, 'data', { signal: AbortSignal.timeout(5000) });
  async function client() {
    const socket = io(`http://127.0.0.1:${port}`, { transports: ['websocket'], reconnection: false });
    clients.push(socket);
    socket.on('state', state => { socket.state = state; });
    await once(socket, 'connect', { signal: AbortSignal.timeout(3000) });
    return socket;
  }
  const host = await client();
  const room = await command(host, 'create', { fast: true });
  const phones = [];
  for (let i = 0; i < 4; i++) {
    const phone = await client();
    phone.session = await command(phone, 'join', { code: room.code, name: `Phone ${i}`, portrait: 5 - i % 3 });
    await command(phone, 'ready', { ready: true });
    phones.push(phone);
  }
  async function advance(time = host.state.deadline) {
    assert.ok(time > host.state.serverNow);
    child.send(time);
    await until(host, state => state.serverNow === time);
  }
  return { host, room, phones, client, advance, directory, stop };
}

test('host controls training and pause; phones can unlock and take over without inheriting holds', { timeout: 15000 }, async t => {
  const { host, phones, client, advance } = await operation(t);
  const [phone] = phones;
  for (const action of ['train', 'finishTraining', 'pause', 'resume', 'rematch']) {
    assert.match((await send(phone, action)).error, /Only the host/);
  }
  await command(host, 'overview');
  await command(host, 'train');
  assert.equal(host.state.phase, 'TRAINING');
  await command(host, 'finishTraining');
  assert.equal(host.state.phase, 'OVERVIEW');
  await command(host, 'start');
  await command(host, 'pause');
  assert.equal(host.state.paused, true);
  await command(host, 'resume');
  assert.ok(host.state.resumeAt > host.state.serverNow);
  await advance(host.state.resumeAt);
  assert.equal(host.state.paused, false);
  await advance();
  await command(phone, 'plan', { route: 'road', gear: 'captured_radio', lock: true });
  assert.equal(phone.state.me.locked, true);
  await command(phone, 'plan', { lock: false });
  assert.equal(phone.state.me.gear, null);
  assert.equal(phone.state.me.locked, false);
  await command(phone, 'plan', { route: 'road', gear: 'captured_radio', lock: true });
  await advance();
  await advance(host.state.serverNow + 10000); // Radio encounter, then searchlights after it times out.
  const { id: eventId, panel, deadline } = host.state.event;
  assert.deepEqual(panel, { roles: panel.roles, ready: false });
  assert.equal(panel.roles.operator, phone.session.playerId);
  const byRole = role => phones.find(p => p.session.playerId === panel.roles[role]);
  const reader = byRole('reader');
  await until(reader, state => state.event?.id === eventId);
  const { bearing } = reader.state.event.panel.clue;
  await command(byRole('antenna'), 'act', { kind: 'align', eventId, bearing });
  await until(host, state => state.event?.panel.ready);
  assert.equal(host.state.event.panel.dial, undefined);
  await advance(deadline);
  assert.equal(host.state.event, null);
  await advance(host.state.serverNow + 7000);
  assert.equal(host.state.event.type, 'hold');
  await command(phone, 'act', { kind: 'hold', down: true, eventId: host.state.event.id });
  assert.ok(phone.state.event.holds.includes(phone.session.playerId));
  const replacement = await client();
  await command(replacement, 'join', phone.session);
  assert.deepEqual(replacement.state.event.holds, []);
  assert.match((await send(phone, 'act')).error, /Room not found/);
});

test('final rematch preserves sessions but resets roster state and separates persisted playtests', { timeout: 15000 }, async t => {
  const { host, room, phones, client, advance, directory, stop } = await operation(t);
  const stranger = await client();
  assert.match((await send(stranger, 'join', { code: room.code, name: 'Newcomer', token: 'stale' })).error, /expired/);
  await command(host, 'overview');
  await command(host, 'start');
  for (let i = 0; i < 3; i++) await advance();
  assert.equal(host.state.phase, 'DEBRIEF');
  assert.equal((await send(host, 'rematch')).ok, false);
  for (let i = 0; i < 4; i++) await advance();
  await command(phones[3], 'leave');
  const before = (await command(host, 'exportPlaytest')).report;
  assert.equal(before.status, 'completed');
  await command(host, 'rematch');
  assert.equal(host.state.code, room.code);
  assert.equal(host.state.phase, 'LOBBY');
  assert.equal(host.state.speed, 0.2);
  assert.deepEqual(host.state.results, []);
  assert.deepEqual(host.state.players.map(p => p.name), before.players.map(p => p.name));
  assert.deepEqual(host.state.players.map(p => p.connected), [true, true, true, false]);
  assert.deepEqual(host.state.players.map(p => p.portrait), [5, 4, 3, 5]);
  assert.ok(host.state.players.every(p => !p.ready && !p.locked && !p.gear && !p.route && !p.wounded));
  await command(phones[0], 'ready', { ready: true });
  assert.equal(phones[0].state.me.id, phones[0].session.playerId);
  assert.equal((await command(phones[3], 'join', phones[3].session)).token, phones[3].session.token);
  assert.equal(phones[3].state.me.portrait, 5);
  await command(stranger, 'resumeHost', room);
  assert.equal(stranger.state.playtestStorage.enabled, true);
  assert.equal(phones[0].state.playtestStorage, undefined);
  const after = (await command(stranger, 'exportPlaytest')).report;
  assert.notEqual(after.sessionId, before.sessionId);
  assert.equal(after.status, 'lobby');
  assert.equal(after.summary.players, 4);
  assert.equal(after.summary.rejectedCommands, 0);
  await stop();
  for (const [report, reason] of [[before, 'rematch'], [after, 'server_shutdown']]) {
    const path = join(directory, report.sessionId);
    const saved = JSON.parse(await readFile(`${path}.json`, 'utf8'));
    const events = (await readFile(`${path}.jsonl`, 'utf8')).trim().split('\n').map(JSON.parse);
    assert.deepEqual(saved.events, events);
    assert.equal(events[0].sessionId, report.sessionId);
    assert.equal(events.at(-1).reason, reason);
  }
});
