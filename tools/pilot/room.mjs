import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { createService } from '../../apps/server/src/service.ts';
import { RoomProjectionState } from '../../apps/server/src/room-projections.ts';
import {
  SessionSchema,
  JoinSchema,
} from '../../packages/protocol/src/index.ts';

const commands = new Set([
  'start',
  'pause',
  'resume',
  'replay',
  'lifecycle',
  'ready',
  'game',
  'remove-seat',
  'new-room',
  'end',
  'add-bot',
  'set-owner',
  'order',
  'rollback',
  'join-open',
  'set-game-setup',
  'set-bot-difficulty',
]);

/**
 * Keep the full service in process. Only the two trial transports below listen.
 * The management credential never enters HTML, QR codes, cookies or a socket.
 * The coordinator owns persistence, projection permissions and bot timing.
 */
export async function openRoom({ webDir, dataRoot, game, mode, loadGame }) {
  const loaded = await loadGame(game, mode);
  const service = await createService(
    {
      dataDir: resolve(dataRoot, game, mode),
      webDir,
      host: '127.0.0.1',
      port: 0,
    },
    loaded,
  );
  const { room } = service,
    key = randomUUID();
  const peers = new Map();
  let closed = false;
  const projections = new RoomProjectionState(room, () => 0, broadcast);
  const unsubscribe = room.subscribe(broadcast);
  function online() {
    const seats = new Set();
    for (const token of peers.values()) {
      try {
        const identity = room.identity(token);
        if (identity.role === 'player') seats.add(identity.seatId);
      } catch {
        /* A revoked seat must immediately stop counting as online. */
      }
    }
    return seats;
  }
  function revoke(socket) {
    peers.delete(socket);
    socket.emit('room:revoked');
    socket.disconnect(true);
  }
  function broadcast() {
    if (closed) return;
    projections.advance();
    const present = online();
    for (const [peer, token] of peers) {
      try {
        peer.emit('room:view', projections.project(token, present));
      } catch {
        revoke(peer);
      }
    }
  }
  function attach(socket, admin) {
    const auth = socket.handshake.auth;
    if (closed || auth.table !== key) throw Error('table-changed');
    const parsed = SessionSchema.safeParse(auth.session);
    if (!parsed.success || (admin && parsed.data.token))
      throw Error('invalid-identity');
    const token = admin ? service.hostToken : parsed.data.token;
    const identity = room.identity(token);
    if ((identity.role === 'host') !== admin) throw Error('invalid-identity');
    peers.set(socket, token);
    socket.once('disconnect', () => {
      if (peers.delete(socket)) broadcast();
    });
    const sync = () => ({ ok: true, ...projections.project(token, online()) });
    function listen(event, run) {
      socket.on(event, async (...args) => {
        const ack = args.pop();
        if (typeof ack !== 'function' || closed || !peers.has(socket)) return;
        try {
          room.identity(token);
          ack(await run(args[0]));
        } catch {
          try {
            room.identity(token);
          } catch {
            revoke(socket);
            return;
          }
          ack({ ok: false, reason: 'invalid-message' });
        }
      });
    }
    listen('room:sync', sync);
    listen('room:probe', (input) => projections.probe(token, input, online));
    listen('room:command:status', (input) => ({
      ...sync(),
      outcome: room.commandStatus(token, input),
    }));
    listen('room:command', (input) => {
      const type = input?.command?.type;
      if (type === 'set-game-setup' && game !== 'uno')
        return { ok: false, reason: 'unauthorized' };
      if (!commands.has(type)) return { ok: false, reason: 'unauthorized' };
      // Only the desktop adjusts seats. Check membership again inside the
      // coordinator's serialized command queue, including duplicate receipts.
      if (
        !admin &&
        [
          'add-bot',
          'remove-seat',
          'new-room',
          'end',
          'set-owner',
          'order',
          'rollback',
          'join-open',
          'set-bot-difficulty',
        ].includes(type)
      )
        return { ok: false, reason: 'unauthorized' };
      if (type === 'start' || type === 'add-bot') {
        const view = room.view(token, online());
        if (!view.seats.some((s) => s.controller === 'human'))
          return { ok: false, reason: 'human-required' };
        if (mode !== 'play' && view.seats[0]?.controller !== 'human')
          return { ok: false, reason: 'human-first' };
      }
      return room.command(token, input);
    });
    broadcast();
  }
  return {
    key,
    game,
    mode,
    attach,
    current() {
      return room.view(service.hostToken, online());
    },
    async join(body) {
      const parsed = JoinSchema.safeParse(body);
      if (
        !parsed.success ||
        parsed.data.avatarImage !== undefined ||
        !parsed.data.requestKey
      )
        return { ok: false, reason: 'invalid-name' };
      const r = await service.app.inject({
        method: 'POST',
        url: '/api/session/join',
        payload: parsed.data,
      });
      return r.json();
    },
    async close() {
      if (closed) return;
      closed = true;
      unsubscribe();
      projections.dispose();
      for (const socket of peers.keys()) {
        socket.emit('room:closed');
        socket.disconnect(true);
      }
      peers.clear();
      await service.close();
    },
  };
}
