import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { randomBytes, randomUUID } from 'node:crypto';
import { testDirectory } from '../../test/fixtures/owned-directory.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launchPilot } from '../server.mjs';
import { trialPorts } from '../study.mjs';
import { pilotGame } from '../scenarios/index.mjs';
import { RoomViewSchema } from '../../../packages/protocol/src/index.ts';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';

const fromServer = createRequire(
  new URL('../../../apps/server/package.json', import.meta.url),
);
const { io } = fromServer('socket.io-client');
const id = process.env.TABLEMAX_TASK_ID;
assertWorkspaceRoot();
assert.ok(id && /^[a-z0-9-]+$/.test(id), 'Open a task before testing');
const root = testDirectory(test, 'pilot-transport-', resolve('tmp', id));
const webDir = resolve(root, 'web');
await mkdir(webDir);
await writeFile(resolve(webDir, 'index.html'), '<!doctype html><p>Pilot</p>');
const dataRoot = resolve(root, 'rooms');
const address = '127.0.0.1';

async function post(origin, path, body, cookie = '') {
  const response = await fetch(origin + path, {
    method: 'POST',
    headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return response.json();
}
function connect(origin, key, cookie = '', token) {
  return io(origin, {
    path: (cookie ? '/control' : '/api') + '/io',
    forceNew: true,
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Origin: origin, Cookie: cookie },
    auth: { table: key, session: token ? { token } : {} },
  });
}
async function poll(socket) {
  const result = await socket.timeout(3500).emitWithAck('room:sync');
  assert.equal(result.ok, true);
  return RoomViewSchema.parse(result.view);
}
function intent(v, command) {
  return {
    actionId: randomUUID(),
    instanceId: v.instanceId,
    branch: v.branch,
    revision: v.revision,
    command,
  };
}
const perform = (s, p) => s.timeout(3500).emitWithAck('room:command', p);
async function submit(s, command) {
  const reply = await perform(s, intent(await poll(s), command));
  assert.equal(reply.ok, true, JSON.stringify(reply));
  return poll(s);
}
async function player(join, key, name) {
  const body = {
    key,
    join: { name, requestKey: randomBytes(32).toString('hex') },
  };
  const result = await post(join, '/api/join', body);
  assert.ok(result.ok && result.token);
  assert.deepEqual(await post(join, '/api/join', body), result);
  const s = connect(join, key, '', result.token);
  await once(s, 'connect');
  return { s, token: result.token };
}
test(
  'desktop-only authority, independent seats, mixed opening, persisted result, rollback, rejoin and replay',
  { timeout: 30000 },
  async (t) => {
    const app = await launchPilot({
      webDir,
      dataRoot,
      ...(await trialPorts()),
      loadGame: pilotGame,
    });
    t.after(() => app.close());
    const home = new URL(app.url).origin;
    const top = await fetch(app.url, {
      headers: { 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document' },
    });
    assert.equal(top.status, 200);
    const cookie = top.headers.get('set-cookie').split(';')[0];
    assert.equal((await fetch(home + '/control/info')).status, 403);
    const admin = (op, body) => post(home, '/control/' + op, body, cookie);
    const state = await admin('open', { game: 'ra', mode: 'choice', address });
    assert.equal(state.ok, true, JSON.stringify(state));
    const { key, joinUrl } = state.table;
    const join = new URL(joinUrl).origin;
    assert.equal(joinUrl, join + '/');
    const qr = await fetch(home + '/control/qr', { headers: { cookie } });
    assert.match(await qr.text(), /^<svg/);
    assert.equal((await fetch(join + '/control/info')).status, 404);
    const host = connect(home, key, cookie);
    await once(host, 'connect');
    const { s: one, token } = await player(join, key, '夏至');
    const { s: two } = await player(join, key, '云帆');
    const initial = await poll(host);
    assert.equal(initial.self.role, 'host');
    assert.equal(initial.seats.length, 2);
    assert.ok(initial.seats.every((s) => s.online));
    const seat = await poll(one);
    assert.equal(seat.ownerSeatId, seat.self.seatId);
    assert.equal(
      (await perform(one, intent(seat, { type: 'add-bot', name: '禁用' }))).ok,
      false,
    );
    await submit(host, { type: 'add-bot', name: '青禾' });
    await submit(host, { type: 'add-bot', name: '安娜' });
    await submit(one, { type: 'ready', ready: true });
    await submit(two, { type: 'ready', ready: true });
    const auction = await submit(one, { type: 'start' });
    const waiting = await poll(two);
    const publicView = await poll(host);
    assert.deepEqual(
      auction.actions.map((x) => x.disk),
      [3, 7, 12],
    );
    assert.equal(waiting.actions.length, 0);
    for (const v of [auction, waiting, publicView]) {
      assert.equal('publicScores' in v.gameView, false);
      assert.equal('bag' in v.gameView, false);
      assert.deepEqual(
        v.gameView.players.filter((s) => s.private).map((s) => s.seat),
        v.self.role === 'host' ? [] : [v.self.seatId],
      );
    }
    const bid = intent(auction, {
      type: 'game',
      decisionId: auction.decisionId,
      action: { type: 'bid', disk: 3 },
    });
    assert.equal((await perform(two, bid)).ok, false);
    const [a, b] = await Promise.all([perform(one, bid), perform(one, bid)]);
    assert.deepEqual(a, b);
    assert.ok(a.ok);
    const receipt = await one
      .timeout(3500)
      .emitWithAck('room:command:status', bid);
    assert.deepEqual(receipt.outcome, { status: 'completed', reply: a });
    const result = await poll(host);
    assert.equal(result.status, 'ended');
    assert.equal(result.gameView.center, 3);
    assert.equal(result.gameView.lastAuction.winner, seat.self.seatId);
    assert.equal(result.gameView.actor, waiting.self.seatId);
    assert.equal(result.history.length, 1);
    one.close();
    const back = connect(join, key, '', token);
    await once(back, 'connect');
    const own = await poll(back);
    assert.equal(own.self.seatId, seat.self.seatId);
    assert.deepEqual(own.gameView.players[0].private.spentDisks, [1]);
    const rolled = await submit(host, {
      type: 'rollback',
      checkpointId: result.history.at(-1).id,
    });
    assert.equal(rolled.gameView.center, 1);
    assert.ok(rolled.paused && rolled.branch > result.branch);
    assert.equal(
      (await perform(back, { ...bid, actionId: randomUUID() })).ok,
      false,
    );
    await submit(host, { type: 'resume' });
    await submit(back, bid.command);
    const next = await submit(back, { type: 'replay' });
    assert.equal(next.status, 'lobby');
    assert.equal(next.seats.length, 4);
    assert.equal(next.seats.filter((s) => s.ready).length, 2);
    assert.ok((await admin('leave', { key })).ok);
    host.close();
    two.close();
    back.close();
    const second = await admin('open', { game: 'ra', mode: 'choice', address });
    assert.equal(second.ok, true, JSON.stringify(second));
    const restored = connect(
      new URL(second.table.joinUrl).origin,
      second.table.key,
      '',
      token,
    );
    await once(restored, 'connect');
    assert.equal((await poll(restored)).self.seatId, seat.self.seatId);
    restored.close();
  },
);
