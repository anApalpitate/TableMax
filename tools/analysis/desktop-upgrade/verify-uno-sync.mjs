// Starts a private loopback fixture. Only timings, byte counts and digests leave it.
// node --import=tsx tools/analysis/desktop-upgrade/verify-uno-sync.mjs --task=<name> --series=<new-id>
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { once } from 'node:events';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { localFile } from '../../test/runner/evidence.mjs';
import { createService } from '../../../apps/server/src/service.ts';
import { SqliteSaveRepository } from '../../../apps/server/src/save-repository.ts';
import { readCurrentSave } from '../../../apps/server/src/save-audit.ts';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';
import { rules, bot } from '../../../games/uno/index.ts';

const root = assertWorkspaceRoot();
const { io } = createRequire(resolve(root, 'apps/web/package.json'))(
  'socket.io-client',
);
const {
  values: { task, series },
} = parseArgs({
  options: { task: { type: 'string' }, series: { type: 'string' } },
});
for (const id of [task, series]) assert.match(id, /^[a-z0-9][a-z0-9-]{0,60}$/);
const work = localFile(root, 'tmp/' + task + '/service/' + series);
const output = localFile(
  root,
  'artifacts/maintenance/' + task + '/service/' + series + '.json',
);
const config = {
  host: '127.0.0.1',
  port: 0,
  webDir: join(work, 'web'),
  dataDir: join(work, 'room'),
};
const store = join(config.dataDir, 'room.sqlite');
await mkdir(resolve(work, '..'), { recursive: true });
await mkdir(work);
await mkdir(config.webDir);
await mkdir(resolve(output, '..'), { recursive: true });
const seed = 61;
const selected = {
  rules: {
    ...rules,
    initialize: (ctx) =>
      rules.initialize({ ...ctx, random: new RandomSource(seed) }),
  },
  bot,
};
const report = {
  task,
  series,
  seed,
  node: process.version,
  result: 'incomplete',
  scope:
    'UNO source, 4 test identities via WebSocket and 1 extra delayed polling client for seat 2, local SQLite. No real device, LAN, signed package, visual or crash test.',
  method:
    'Nearest-rank P95. Repository.save includes synchronous encoding observation. Command timings end at the WebSocket acknowledgement. DB and WAL are file lengths, not total write traffic. Polling bytes include Engine.IO framing, exclude HTTP headers.',
};
const digest = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
const p95 = (values) =>
  values.toSorted((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];
const summary = (values) => ({
  count: values.length,
  p95Ms: p95(values),
  samplesMs: values,
});
const fileBytes = async (path) => {
  try {
    return (await stat(path)).size;
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
};
function readStore() {
  const db = new DatabaseSync(store, { readOnly: true });
  try {
    assert.equal(db.prepare('PRAGMA quick_check').get().quick_check, 'ok');
    const save = readCurrentSave(db);
    return {
      revision: save.revision,
      branch: save.branch,
      history: save.history.map(digest),
      snapshot: digest(save.snapshot),
      nodes: db.prepare('SELECT count(*) AS n FROM checkpoint_nodes').get().n,
      journal: db.prepare('SELECT count(*) AS n FROM journal').get().n,
    };
  } finally {
    db.close();
  }
}
async function inventory() {
  const { nodes, journal, revision, history } = readStore();
  return {
    nodes,
    journal,
    revision,
    history: history.length,
    db: await fileBytes(store),
    wal: await fileBytes(store + '-wal'),
  };
}

// Limit the encoder observer to a single synchronous repository call. Match
// actual checkpoint references, not just SQLite row deltas (which can dedupe).
function observeSaves() {
  const rows = [];
  const save = SqliteSaveRepository.prototype.save;
  SqliteSaveRepository.prototype.save = function (value, ...args) {
    const checkpoints = new WeakSet(value.history);
    const stringify = JSON.stringify;
    let encodes = 0;
    JSON.stringify = function (item, ...options) {
      if (checkpoints.has(item)) encodes++;
      return stringify(item, ...options);
    };
    const started = performance.now();
    try {
      const result = save.call(this, value, ...args);
      rows.push({ ms: performance.now() - started, encodes });
      return result;
    } finally {
      JSON.stringify = stringify;
    }
  };
  return {
    rows,
    restore: () => {
      SqliteSaveRepository.prototype.save = save;
    },
  };
}

let service, origin;
const clients = [];
const tokenList = [];
const view = (credential) => service.room.view(credential);
function envelope(current, command) {
  const { instanceId, branch, revision } = current;
  return { instanceId, branch, revision, actionId: randomUUID(), command };
}
async function connect(token) {
  const socket = io(origin, {
    forceNew: true,
    autoConnect: false,
    reconnection: false,
    transports: ['websocket'],
    auth: { token },
  });
  clients.push(socket);
  const first = once(socket, 'room:view', {
    signal: AbortSignal.timeout(5000),
  });
  socket.connect();
  await first;
  return socket;
}
async function start() {
  const started = performance.now();
  service = await createService(config, selected);
  origin = 'http://127.0.0.1:' + (await service.listen());
  return performance.now() - started;
}
async function close() {
  for (const socket of clients.splice(0)) socket.disconnect();
  await service?.close();
  service = undefined;
}
const send = (socket, input, method = 'room:command') =>
  socket.timeout(5000).emitWithAck(method, input);
async function commit(socket, input) {
  const reply = await send(socket, input);
  assert.ok(reply.ok, reply.reason);
  assert.equal(reply.revision, input.revision + 1);
  return reply;
}
async function polling(token) {
  const url = new URL('/socket.io/?EIO=4&transport=polling', origin);
  const fetchPoll = (options) =>
    fetch(url, { ...options, signal: AbortSignal.timeout(5000) });
  const handshake = await (await fetchPoll()).text();
  assert.equal(handshake[0], '0');
  url.searchParams.set('sid', JSON.parse(handshake.slice(1)).sid);
  assert.ok(
    (
      await fetchPoll({
        method: 'POST',
        body: '40' + JSON.stringify({ token }),
      })
    ).ok,
  );
  const read = async () => {
    const response = await fetchPoll();
    assert.ok(response.ok);
    const body = await response.text();
    const events = body
      .split('\x1e')
      .filter((x) => x.startsWith('42'))
      .map((x) => JSON.parse(x.slice(2)));
    return { events, bytes: Buffer.byteLength(body) };
  };
  assert.equal((await read()).events[0][0], 'room:view');
  return { read, fetchPoll };
}
function nextInput(people) {
  const actor = view().gameView.turnSeat;
  const i = tokenList.findIndex((token) => view(token).self.seatId === actor);
  const current = view(tokenList[i]);
  assert.ok(i >= 0 && current.decisionId);
  const actions = current.actions.filter(
    (a) => !['catch-uno', 'declare-uno'].includes(a.type),
  );
  // Sustain one round with legal commands instead of inventing long history.
  const draw = actions.find((a) => a.type === 'draw');
  const action = (current.gameView.self.hand.length <= 3 && draw) || actions[0];
  assert.ok(action);
  return {
    i,
    socket: people[i],
    input: envelope(current, {
      type: 'game',
      decisionId: current.decisionId,
      action,
    }),
  };
}
const projections = () =>
  tokenList.map((token) => digest(view(token).gameView));
async function verifyRevoked(old) {
  const response = await fetch(origin + '/api/session/view', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: old }),
    signal: AbortSignal.timeout(3000),
  });
  assert.equal(response.status, 401);
  assert.throws(() => service.room.identity(old), /invalid-identity/);
}

async function run() {
  report.openMs = await start();
  const host = await connect(service.hostToken);
  const manage = (command) =>
    commit(host, envelope(view(service.hostToken), command));
  const people = [];
  for (const name of ['甲', '乙', '丙', '丁']) {
    const { token } = await service.room.join(name);
    tokenList.push(token);
    const socket = await connect(token);
    people.push(socket);
    await commit(socket, envelope(view(token), { type: 'ready', ready: true }));
  }
  const delayed = await polling(tokenList[1]);
  const lobby = [];
  for (let i = 0; i < 48; i++) {
    const input = envelope(view(tokenList[0]), {
      type: 'ready',
      ready: i % 2 === 1,
    });
    const started = performance.now();
    await commit(people[0], input);
    lobby.push(performance.now() - started);
  }
  const update = await delayed.read();
  assert.equal(update.events.length, 1);
  assert.equal(update.events[0][0], 'room:view');
  assert.equal(update.events[0][1].view.revision, view().revision);
  report.lobby = {
    normalAck: summary(lobby),
    pollBytes: update.bytes,
    views: update.events.length,
  };
  await manage({ type: 'start' });
  await delayed.read();
  for (const token of [undefined, service.hostToken]) {
    const publicBoard = view(token).gameView;
    assert.equal(publicBoard.self, null);
    assert.ok(!('hands' in publicBoard) && !('deck' in publicBoard));
  }
  const failed = nextInput(people);
  const original = readStore();
  const db = new DatabaseSync(store);
  try {
    db.exec('BEGIN IMMEDIATE');
    assert.equal(
      (await send(failed.socket, failed.input)).reason,
      'save-or-action-failed',
    );
    assert.deepEqual(readStore(), original);
    assert.equal(view().revision, original.revision);
  } finally {
    db.close();
  }
  const ack = await commit(failed.socket, failed.input);
  assert.deepEqual(await send(failed.socket, failed.input), ack);
  assert.equal(readStore().history.length, original.history.length + 1);
  await delayed.read();
  report.writeFailure = {
    locked: true,
    unchanged: true,
    sameIdRetriedOnce: true,
  };

  const before = await inventory();
  const observation = observeSaves();
  const normal = [],
    expected = [];
  const count = 192;
  try {
    for (let index = 0; index < count; index++) {
      const { socket, input } = nextInput(people);
      const start = performance.now();
      const reply = await commit(socket, input);
      normal.push(performance.now() - start);
      if (index < 12)
        expected.push({
          revision: reply.revision,
          privateView: digest(view(tokenList[1]).gameView),
        });
      if (index === 11) {
        const { events, bytes } = await delayed.read();
        assert.equal(events.length, expected.length * 2);
        for (const [i, item] of expected.entries()) {
          const [a, p] = events[i * 2],
            [b, event] = events[i * 2 + 1];
          assert.equal(a, 'room:view');
          assert.equal(b, 'room:feedback');
          assert.equal(p.view.revision, item.revision);
          assert.equal(event.revision, item.revision);
          assert.ok(digest(p.view.gameView) === item.privateView);
        }
        report.polling = {
          views: expected.length,
          feedback: expected.length,
          bytes,
          ordered: true,
          privateSeatMatched: true,
          normalAck: summary(normal.slice()),
        };
        await delayed.fetchPoll({ method: 'POST', body: '41' });
      }
    }
  } finally {
    observation.restore();
  }
  const after = await inventory();
  assert.equal(observation.rows.length, count);
  assert.equal(after.history - before.history, count);
  assert.equal(after.nodes - before.nodes, count);
  assert.equal(after.journal - before.journal, count);
  assert.ok(observation.rows.every((x) => x.encodes === 1));
  report.storage = {
    before,
    after,
    dbDelta: after.db - before.db,
    walDelta: after.wal - before.wal,
    checkpointsEncoded: observation.rows.reduce((n, x) => n + x.encodes, 0),
    repository: summary(observation.rows.map((x) => x.ms)),
    normalAck: summary(normal),
  };

  // Discard a successful reply on purpose. Recover it via an authenticated
  // status request before resending, without inferring a client timeout.
  const lost = nextInput(people);
  await send(lost.socket, lost.input);
  const status = await send(lost.socket, lost.input, 'room:command:status');
  assert.ok(
    status.ok &&
      status.outcome.status === 'completed' &&
      status.outcome.reply.ok,
  );
  assert.deepEqual(await send(lost.socket, lost.input), status.outcome.reply);
  assert.equal(view().revision, lost.input.revision + 1);
  const peer = await send(
    people[(lost.i + 1) % people.length],
    lost.input,
    'room:command:status',
  );
  assert.equal(peer.outcome.status, 'unknown');
  const saved = readStore();
  const privateViews = projections();
  await close();
  report.reopenMs = await start();
  const loaded = readStore();
  assert.ok(view().paused);
  assert.notEqual(view().branch, saved.branch);
  assert.deepEqual(projections(), privateViews);
  assert.deepEqual(loaded.history, saved.history);
  assert.equal(loaded.snapshot, saved.snapshot);
  const restarted = await Promise.all(tokenList.map(connect));
  const manager = await connect(service.hostToken);
  const admin = (command) =>
    commit(manager, envelope(view(service.hostToken), command));
  assert.equal(
    (await send(restarted[lost.i], lost.input)).reason,
    'stale-branch',
  );
  assert.equal(
    (await send(restarted[lost.i], lost.input, 'room:command:status')).outcome
      .reason,
    'stale-branch',
  );
  await admin({ type: 'resume' });
  const continued = nextInput(restarted);
  await commit(continued.socket, continued.input);
  const resumed = readStore();
  assert.equal(resumed.history.length, saved.history.length + 1);
  assert.deepEqual(resumed.history.slice(0, -1), saved.history);
  report.recovery = {
    discardedReplyRecovered: true,
    unrelatedQueryUnknown: true,
    staleQueryAndRetryRejected: true,
    restoredHistory: saved.history.length,
    continuedHistory: resumed.history.length,
    allPrivateViewsMatched: true,
    priorHistorySha256: digest(saved.history),
    snapshotSha256: saved.snapshot,
  };

  const old = tokenList[1],
    seatId = view(old).self.seatId;
  const slow = await polling(old);
  const key = randomBytes(32).toString('hex');
  const checkpointId = view(service.hostToken).history.at(-1).id;
  const own = digest(view(old).gameView);
  const transfer = await service.room.requestTransfer(seatId, key);
  const disconnected = once(restarted[1], 'disconnect', {
    signal: AbortSignal.timeout(5000),
  });
  await admin({ type: 'approve-transfer', requestId: transfer.requestId });
  await disconnected;
  await verifyRevoked(old);
  const revoked = await slow.fetchPoll();
  if (revoked.ok) assert.ok(!(await revoked.text()).includes('"room:view"'));
  else assert.equal(revoked.status, 400);
  const approved = service.room.transferStatus(key);
  assert.equal(approved.status, 'approved');
  tokenList[1] = approved.token;
  const replacement = await connect(approved.token);
  const reclaim = await replacement.timeout(3000).emitWithAck('room:sync');
  assert.ok(reclaim.ok && digest(reclaim.view.gameView) === own);
  await admin({ type: 'rollback', checkpointId });
  await verifyRevoked(old);
  assert.equal(view(approved.token).self.seatId, seatId);
  assert.deepEqual(projections(), privateViews);
  report.transfer = {
    oldSocketClosed: true,
    pollPrivateViewSuppressed: true,
    oldHttpStatus: 401,
    privateViewRecovered: true,
    rollbackRevocationPreserved: true,
  };
}
try {
  await run();
  report.result = 'passed';
} finally {
  await close();
  const content = JSON.stringify(report, null, 2) + '\n';
  await writeFile(output, content, { flag: 'wx' });
  if (process.env.TABLEMAX_TEST_OUTPUT_DIR)
    await writeFile(
      join(process.env.TABLEMAX_TEST_OUTPUT_DIR, 'results.json'),
      content,
      { flag: 'wx' },
    );
}
