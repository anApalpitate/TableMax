import { tableCommand } from '../src/session/tableAction';
import { io } from 'socket.io-client';
import {
  RoomProjectionSchema,
  RoomCommandStatusReplySchema,
  RoomSyncReplySchema,
  RoomProbeReplySchema,
  CommandSchema,
  CommandReplySchema,
  type RoomView,
  type Command,
  type CommandReply,
} from '@tablemax/protocol';
import { randomId } from '../src/session/randomId';
import {
  ReliableRoomSync,
  ACTION_CONFIRM_DELAY,
  type SyncPhase,
} from '../src/session/reliableRoomSync';
import { message, desktop, type Table } from './access';

export type SaveState = 'free' | 'saving' | 'checking';
interface Events {
  apply(view: RoomView, restoring: boolean): void;
  phase(phase: SyncPhase): void;
  busy(state: SaveState): void;
  status(text: string): void;
  closed(): void;
  revoked(): void;
}
interface Pending {
  input: Command;
  resolve(ok: boolean): void;
  attempts: number;
}

/** The caller retains the view that was actually hit. Never rebase an old tap onto a new decision. */
export function connectRoom(table: Table, credential: string, events: Events) {
  const socket = io({
    path: desktop ? '/control/io' : '/api/io',
    auth: {
      table: table.key,
      session: credential ? { token: credential } : {},
    },
    transports: ['websocket'],
    autoConnect: false,
    reconnection: false,
    forceNew: true,
  });
  let latest: RoomView | undefined;
  let done = false,
    reconnecting = false;
  let retry: number | undefined, check: number | undefined;
  let pending: Pending | undefined;
  function disconnect() {
    if (done) return;
    done = true;
    clearTimeout(check);
    clearTimeout(retry);
    sync.dispose();
    socket.removeAllListeners();
    socket.close();
    pending?.resolve(false);
    pending = undefined;
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pageshow', wake);
    window.removeEventListener('online', wake);
  }
  function revoked() {
    disconnect();
    events.revoked();
  }
  function respond(item: Pending, reply: CommandReply) {
    if (done || pending !== item) return;
    pending = undefined;
    clearTimeout(check);
    if (!reply.ok) events.status(message(reply.reason));
    events.busy('free');
    item.resolve(reply.ok);
    if (!reply.ok || !latest || latest.revision < reply.revision)
      sync.request();
  }
  function query() {
    if (!pending || done) return;
    clearTimeout(check);
    events.busy('checking');
    check = window.setTimeout(query, 6200);
    sync.queryCommand();
  }
  function deliver(item: Pending) {
    if (!socket.connected || done || pending !== item) return;
    item.attempts++;
    clearTimeout(check);
    check = window.setTimeout(query, ACTION_CONFIRM_DELAY);
    socket
      .timeout(5500)
      .emit('room:command', item.input, (error: Error | null, raw: unknown) => {
        if (done || pending !== item) return;
        const parsed = CommandReplySchema.safeParse(raw);
        if (error || !parsed.success) query();
        else respond(item, parsed.data);
      });
  }
  const sync = new ReliableRoomSync<RoomView>({
    connected: () => socket.connected,
    request(kind, stamp, timeout, receive) {
      const ack = (error: Error | null, raw: unknown) => {
        if (error) return receive(error, null);
        const schema =
          kind === 'probe'
            ? RoomProbeReplySchema
            : kind === 'command'
              ? RoomCommandStatusReplySchema
              : RoomSyncReplySchema;
        const result = schema.safeParse(raw);
        if (!result.success)
          return receive(new Error('Invalid projection'), null);
        receive(null, result.data);
      };
      if (kind === 'probe')
        socket.timeout(timeout).emit('room:probe', { stamp }, ack);
      else if (kind === 'command' && pending)
        socket.timeout(timeout).emit('room:command:status', pending.input, ack);
      else socket.timeout(timeout).emit('room:sync', ack);
    },
    apply(view, _source, restoring) {
      latest = view;
      events.apply(view, restoring);
    },
    phase: events.phase,
    reconnect(delay) {
      clearTimeout(retry);
      retry = window.setTimeout(() => {
        if (done) return;
        reconnecting = true;
        socket.disconnect().connect();
        reconnecting = false;
      }, delay);
    },
    confirmed(_projection, restoring) {
      if (restoring && pending) query();
    },
    rejected(reason) {
      if (reason === 'invalid-identity') revoked();
      else sync.transportDisconnected();
    },
    hasCommand: () => Boolean(pending),
    actionId: () => pending?.input.actionId,
    commandReply(reply) {
      const parsed = RoomCommandStatusReplySchema.safeParse(reply);
      if (!pending || !parsed.success || !parsed.data.ok) return;
      const outcome = parsed.data.outcome;
      if (outcome.status === 'completed') respond(pending, outcome.reply);
      else if (outcome.status === 'processing') {
        clearTimeout(check);
        check = window.setTimeout(query, 1000);
      } else if (outcome.status === 'unknown' && pending.attempts < 2) {
        // A write may have been lost. Resend only the identical, deduplicated envelope.
        deliver(pending);
      } else
        respond(pending, {
          ok: false,
          reason: outcome.status === 'unknown' ? 'unknown' : outcome.reason,
        });
    },
  });
  socket.on('room:view', (data: unknown) => {
    const parsed = RoomProjectionSchema.safeParse(data);
    if (parsed.success) sync.observe(parsed.data);
    else sync.request(true);
  });
  socket.on('connect', () => sync.transportConnected());
  socket.on('disconnect', () => {
    if (!reconnecting && !done) sync.transportDisconnected();
  });
  socket.on('connect_error', () => {
    if (!done) sync.transportDisconnected();
  });
  socket.on('room:revoked', revoked);
  socket.on('room:closed', () => {
    disconnect();
    events.closed();
  });
  function visibility() {
    sync.setForeground(!document.hidden);
  }
  function wake() {
    if (!document.hidden) sync.request(true);
  }
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pageshow', wake);
  window.addEventListener('online', wake);
  visibility();
  socket.connect();

  function submit(view: RoomView, command: unknown): Promise<boolean> {
    if (done || pending || !sync.ready || !socket.connected)
      return Promise.resolve(false);
    const { instanceId, revision, branch } = view;
    if (
      !latest ||
      instanceId !== latest.instanceId ||
      branch !== latest.branch
    ) {
      events.status(message('stale-revision'));
      return Promise.resolve(false);
    }
    const id = randomId();
    const gameAction =
      typeof command === 'object' &&
      command &&
      'action' in command &&
      'type' in command &&
      (command.type === 'game' || command.type === 'lifecycle');
    const input = gameAction
      ? tableCommand(view, latest, command.action, id)
      : revision === latest.revision
        ? CommandSchema.safeParse({
            actionId: id,
            instanceId,
            revision,
            branch,
            command,
          }).data
        : null;
    if (!input) {
      events.status(
        message(
          revision !== latest.revision ? 'stale-revision' : 'invalid-action',
        ),
      );
      return Promise.resolve(false);
    }
    events.status('');
    events.busy('saving');
    return new Promise((resolve) => {
      pending = { input, resolve, attempts: 0 };
      deliver(pending);
    });
  }
  async function fill(view: RoomView, total: number) {
    if (!desktop) return false;
    const names =
      table.game === 'manila'
        ? [
            '阿浪',
            '小桨',
            '星帆',
            '椰子',
            '珍珠',
            '跳跳',
            '铃铛',
            '海星',
            '水手',
          ]
        : [
            '青禾',
            '小满',
            '白露',
            '夏至',
            '春分',
            '谷雨',
            '秋分',
            '霜降',
            '惊蛰',
            '冬至',
            '清明',
            '小寒',
            '芒种',
            '霜叶',
            '桂月',
            '月白',
            '晴空',
            '立夏',
            '立秋',
            '大雪',
          ];
    let v = view;
    for (const name of names) {
      if (v.status !== 'lobby' || v.instanceId !== view.instanceId)
        return false;
      if (v.seats.length >= total) break;
      if (v.seats.some((s) => s.name === name)) continue;
      if (!(await submit(v, { type: 'add-bot', name }))) return false;
      if (!latest || latest.revision === v.revision) return false;
      v = latest;
    }
    return v.seats.length >= total;
  }
  return { submit, disconnect, fill };
}
