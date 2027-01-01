import { serviceDirectory } from '../../../tools/test/fixtures/service-directory';
import { describe, expect, it, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { RoomCoordinator, token, type Save } from '@tablemax/platform-core';
import type { Command } from '@tablemax/protocol';
import { rules as lobbyRules, bot as lobbyBot } from '../../../games/template';
import { SqliteSaveRepository } from './save-repository';
import { readCurrentSave, readJournalSave } from './save-audit';
import { DATA_IDENTITY_FILE, ROOM_FORMAT } from './data-compatibility';

const directory = () => serviceDirectory('tablemax-storage-');
function save(revision = 0): Save {
  return {
    formatVersion: 1,
    manifest: null,
    instanceId: '00000000-0000-0000-0000-000000000001',
    revision,
    branch: 0,
    status: 'lobby',
    paused: false,
    joinOpen: true,
    seats: [],
    snapshot: null,
    history: [],
    receipts: {},
    botError: null,
    endReason: null,
  };
}
function legacy(path: string, values: Save[]) {
  const database = new DatabaseSync(join(path, 'room.sqlite'));
  database.exec(
    'CREATE TABLE saves(id INTEGER PRIMARY KEY,data TEXT NOT NULL) STRICT; CREATE TABLE journal(instance TEXT,revision INTEGER,data TEXT,PRIMARY KEY(instance,revision)) STRICT; PRAGMA user_version=1;',
  );
  for (const value of values)
    database
      .prepare('INSERT INTO journal VALUES(?,?,?)')
      .run(value.instanceId, value.revision, JSON.stringify(value));
  database
    .prepare('INSERT INTO saves VALUES(1,?)')
    .run(JSON.stringify(values.at(-1)));
  database.close();
}

describe('normalized SQLite save storage', () => {
  it('creates marked room format 3 while preserving the Save layout', () => {
    const path = directory();
    const repository = new SqliteSaveRepository(path);
    const value = save();
    repository.save(value);
    expect(repository.load()).toEqual(value);
    repository.close();
    const database = new DatabaseSync(join(path, 'room.sqlite'));
    expect(database.prepare('PRAGMA user_version').get()?.user_version).toBe(
      ROOM_FORMAT,
    );
    database.close();
  });
  it('retains the reader and can retry when the first writer fails to initialize', () => {
    const path = directory();
    const first = new SqliteSaveRepository(path);
    const original = {
      ...save(),
      manifest: lobbyRules.manifest,
      releaseRef: 'a'.repeat(64),
    };
    first.save(original);
    first.close();
    const reopened = new SqliteSaveRepository(path);
    const next = {
      ...save(1),
      manifest: lobbyRules.manifest,
      releaseRef: 'b'.repeat(64),
    };
    const prepare = DatabaseSync.prototype.prepare;
    const reject = vi
      .spyOn(DatabaseSync.prototype, 'prepare')
      .mockImplementation(function (this: DatabaseSync, sql) {
        if (sql === 'SELECT data FROM saves WHERE id=1')
          throw Error('injected writer initialization failure');
        return prepare.call(this, sql);
      });
    try {
      try {
        expect(() => reopened.save(next)).toThrow(
          'injected writer initialization failure',
        );
      } finally {
        reject.mockRestore();
      }
      expect(reopened.load()).toEqual(original);
      reopened.save(next);
      expect(reopened.load()).toEqual(next);
      expect(reopened.referencedReleases().sort()).toEqual([
        original.releaseRef,
        next.releaseRef,
      ]);
    } finally {
      reopened.close();
    }
  });
  it('rejects unmarked v1 before opening or migrating any files', () => {
    const path = directory();
    legacy(path, [save()]);
    const file = join(path, 'room.sqlite');
    const original = readFileSync(file);
    expect(() => new SqliteSaveRepository(path)).toThrow('data-origin-missing');
    expect(readFileSync(file)).toEqual(original);
    expect(readdirSync(path)).toEqual(['room.sqlite']);
  });
  it('stores growing checkpoints and cumulative receipts once rather than in every revision', () => {
    const path = directory();
    const repository = new SqliteSaveRepository(path);
    const value = save();
    for (let revision = 0; revision < 20; revision++) {
      value.revision = revision;
      value.history.push({
        id: `checkpoint-${revision}`,
        label: 'saved',
        revealedInformation: false,
        before: {
          state: { fixed: 'payload'.repeat(40) },
          random: revision + 1,
          bots: {},
        },
      });
      value.receipts[`receipt-${revision}`] = {
        fingerprint: `${revision}`,
        reply: { ok: true, revision, branch: 0 },
      };
      repository.save(value);
    }
    expect(repository.load()).toEqual(value);
    repository.close();
    const database = new DatabaseSync(join(path, 'room.sqlite'));
    expect(
      database.prepare('SELECT count(*) AS n FROM checkpoint_nodes').get()?.n,
    ).toBe(20);
    expect(
      database.prepare('SELECT count(*) AS n FROM receipt_nodes').get()?.n,
    ).toBe(20);
    const rows = database.prepare('SELECT data FROM journal').all();
    expect(
      rows.every((row) => !String(row.data).includes('payloadpayload')),
    ).toBe(true);
    database.close();
  });
  it('reuses only the committed history prefix and keeps it across a failed append', () => {
    const repository = new SqliteSaveRepository(directory());
    try {
      const first = save();
      const encode = vi.fn(() => 'original');
      const original = {
        id: 'original',
        label: 'decision',
        revealedInformation: false,
        before: {
          state: {
            get fixed() {
              return encode();
            },
          },
          random: 1,
          bots: {},
        },
      };
      const appended = {
        ...original,
        id: 'appended',
        before: { state: { fixed: 'new' }, random: 2, bots: {} },
      };
      first.history = [original];
      repository.save(first);
      encode.mockClear();
      const next = { ...first, revision: 1, history: [original, appended] };
      expect(() =>
        repository.save(
          { ...next, revision: 0 },
          { appendHistoryFrom: first.history },
        ),
      ).toThrow();
      expect(repository.load()).toMatchObject({
        revision: 0,
        history: [{ id: 'original' }],
      });
      repository.save(next, { appendHistoryFrom: first.history });
      expect(encode).not.toHaveBeenCalled();
      expect(repository.load()).toMatchObject({
        revision: 1,
        history: [{ id: 'original' }, { id: 'appended' }],
      });
      const replacement = { ...appended, id: 'replacement' };
      repository.save(
        { ...next, revision: 2, history: [replacement, original, appended] },
        { appendHistoryFrom: next.history },
      );
      expect(encode).toHaveBeenCalledOnce();
      expect(repository.load()).toMatchObject({
        revision: 2,
        history: [
          { id: 'replacement' },
          { id: 'original' },
          { id: 'appended' },
        ],
      });
    } finally {
      repository.close();
    }
  });
  it('retains full historical revisions and abandoned branches, including receipt updates and deletes', () => {
    const path = directory(),
      repository = new SqliteSaveRepository(path);
    const first = save();
    first.history = [
      {
        id: 'a',
        label: 'first',
        revealedInformation: true,
        before: { state: { secret: 17 }, random: 1, bots: {} },
      },
    ];
    first.receipts = {
      old: { fingerprint: 'old', reply: { ok: true, revision: 0, branch: 0 } },
    };
    repository.save(first);
    const second = structuredClone(first);
    second.revision = 1;
    second.history.push({
      id: 'b',
      label: 'second',
      revealedInformation: false,
      before: { state: { secret: 18 }, random: 2, bots: {} },
    });
    second.receipts.added = {
      fingerprint: 'new',
      reply: { ok: true, revision: 1, branch: 0 },
    };
    repository.save(second);
    const rolled = structuredClone(first);
    rolled.revision = 2;
    rolled.branch = 1;
    rolled.history = [];
    rolled.receipts = { added: second.receipts.added! };
    rolled.sessionReceipts = {};
    repository.save(rolled);
    const database = new DatabaseSync(join(path, 'room.sqlite'), {
      readOnly: true,
    });
    expect(readJournalSave(database, 1)).toEqual(first);
    expect(readJournalSave(database, 2)).toEqual(second);
    expect(readJournalSave(database, 3)).toEqual(rolled);
    expect(readCurrentSave(database)).toEqual(rolled);
    expect(
      database.prepare('SELECT count(*) AS n FROM checkpoint_nodes').get()?.n,
    ).toBe(2);
    database.close();
    repository.close();
  });
  it('rolls back journal, nodes, avatars and writer caches when saves UPDATE fails', () => {
    const path = directory(),
      repository = new SqliteSaveRepository(path);
    repository.save(save());
    const database = new DatabaseSync(join(path, 'room.sqlite'));
    database.exec(
      "CREATE TRIGGER reject_save BEFORE UPDATE ON saves BEGIN SELECT RAISE(ABORT,'failed update'); END;",
    );
    const value = save(1);
    value.receipts.a = {
      fingerprint: 'a',
      reply: { ok: true, revision: 1, branch: 0 },
    };
    value.history = [
      {
        id: 'a',
        label: 'first',
        revealedInformation: true,
        before: { state: {}, random: 1, bots: {} },
      },
    ];
    expect(() =>
      repository.save(value, {
        avatars: [{ id: 'avatar', png: Uint8Array.of(1, 2, 3) }],
      }),
    ).toThrow('failed update');
    for (const table of ['checkpoint_nodes', 'receipt_nodes', 'avatar_images'])
      expect(
        database.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n,
      ).toBe(0);
    expect(repository.load()).toEqual(save());
    database.exec('DROP TRIGGER reject_save');
    repository.save(value);
    expect(repository.load()).toEqual(value);
    database.close();
    repository.close();
  });
  it('preserves current historical revisions and avatars through restart', () => {
    const path = directory();
    const first = save();
    const second = save(1);
    second.branch = 1;
    first.receipts.a = {
      fingerprint: 'a',
      reply: { ok: true, revision: 0, branch: 0 },
    };
    second.receipts.b = {
      fingerprint: 'b',
      reply: { ok: true, revision: 1, branch: 1 },
    };
    let repository = new SqliteSaveRepository(path);
    repository.save(first, {
      avatars: [{ id: 'avatar', png: Uint8Array.of(8, 9) }],
    });
    repository.save(second);
    repository.close();
    repository = new SqliteSaveRepository(path);
    expect(repository.getAvatar('avatar')).toEqual(Uint8Array.of(8, 9));
    expect(repository.load()).toEqual(second);
    repository.close();
    const database = new DatabaseSync(join(path, 'room.sqlite'), {
      readOnly: true,
    });
    expect(readJournalSave(database, 1)).toEqual(first);
    expect(readJournalSave(database, 2)).toEqual(second);
    database.close();
  });
  it('preserves pending old WAL and SHM bytes without recovery', () => {
    const originalPath = directory();
    legacy(originalPath, [save()]);
    const writer = new DatabaseSync(join(originalPath, 'room.sqlite'));
    writer.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;');
    writer.prepare('UPDATE saves SET data=?').run(JSON.stringify(save(8)));
    const path = directory();
    for (const suffix of ['', '-wal', '-shm'])
      copyFileSync(
        join(originalPath, 'room.sqlite' + suffix),
        join(path, 'room.sqlite' + suffix),
      );
    writer.close();
    const files = readdirSync(path);
    const originals = files.map((name) => readFileSync(join(path, name)));
    expect(() => new SqliteSaveRepository(path)).toThrow('data-origin-missing');
    expect(readdirSync(path)).toEqual(files);
    files.forEach((name, index) =>
      expect(readFileSync(join(path, name))).toEqual(originals[index]),
    );
  });
  it.each(['version', 'json'])(
    'rejects a marked database with %s damage before write access',
    (mode) => {
      const path = directory();
      const repository = new SqliteSaveRepository(path);
      repository.save(save());
      repository.close();
      const database = new DatabaseSync(join(path, 'room.sqlite'));
      if (mode === 'version') database.exec('PRAGMA user_version=99');
      else database.prepare('UPDATE saves SET data=?').run('{broken');
      database.close();
      const files = readdirSync(path);
      const originals = files.map((name) => readFileSync(join(path, name)));
      expect(files).toContain(DATA_IDENTITY_FILE);
      expect(() => new SqliteSaveRepository(path)).toThrow(
        mode === 'version' ? 'data-format-future' : 'damaged-save-database',
      );
      expect(readdirSync(path)).toEqual(files);
      files.forEach((name, index) =>
        expect(readFileSync(join(path, name))).toEqual(originals[index]),
      );
    },
  );
  it('versions changed checkpoint content with the same public id without overwriting an old revision', () => {
    const path = directory(),
      repository = new SqliteSaveRepository(path),
      value = save();
    value.history = [
      {
        id: 'same-id',
        label: 'saved',
        revealedInformation: false,
        before: { state: { version: 1 }, random: 1, bots: {} },
      },
    ];
    repository.save(value);
    const before = structuredClone(value);
    value.revision = 1;
    value.history[0]!.before.state = { version: 2 };
    repository.save(value);
    const database = new DatabaseSync(join(path, 'room.sqlite'), {
      readOnly: true,
    });
    expect(readJournalSave(database, 1)).toEqual(before);
    expect(readJournalSave(database, 2)).toEqual(value);
    database.close();
    repository.close();
  });
  it('does not recover an interrupted legacy replacement, even when its database is absent', () => {
    const path = directory();
    const marker = 'room.sqlite.migration.json';
    const staging = 'room-v2-staging-123.sqlite';
    writeFileSync(join(path, marker), 'historical transaction');
    writeFileSync(join(path, staging), 'historical source bytes');
    const files = readdirSync(path);
    const originals = files.map((name) => readFileSync(join(path, name)));
    expect(() => new SqliteSaveRepository(path)).toThrow('data-origin-missing');
    expect(readdirSync(path)).toEqual(files);
    files.forEach((name, index) =>
      expect(readFileSync(join(path, name))).toEqual(originals[index]),
    );
  });
  it('has near-linear disk growth for 500, 1000 and 2000 fixed-state saves', () => {
    const evidence = process.env.TABLEMAX_STORAGE_EVIDENCE;
    if (evidence) mkdirSync(evidence, { recursive: true });
    const results = [];
    for (const count of [500, 1000, 2000]) {
      const path = directory(),
        repository = new SqliteSaveRepository(path),
        value = save(),
        start = performance.now();
      for (let revision = 0; revision < count; revision++) {
        value.revision = revision;
        value.history.push({
          id: `c-${revision}`,
          label: 'fixed',
          revealedInformation: false,
          before: {
            state: { payload: 'x'.repeat(512) },
            random: revision + 1,
            bots: {},
          },
        });
        value.receipts[`r-${revision}`] = {
          fingerprint: `fingerprint-${revision}`,
          reply: { ok: true, revision, branch: 0 },
        };
        repository.save(value);
      }
      expect(repository.load()).toEqual(value);
      repository.close();
      const bytes = statSync(join(path, 'room.sqlite')).size;
      results.push({
        count,
        bytes,
        elapsedMs: Math.round(performance.now() - start),
      });
    }
    expect(results[1]!.bytes / results[0]!.bytes).toBeLessThan(2.2);
    expect(results[2]!.bytes / results[1]!.bytes).toBeLessThan(2.2);
    if (evidence)
      writeFileSync(
        join(evidence, 'fixed-load.json'),
        JSON.stringify(
          {
            scope:
              'Fixed 512-byte checkpoint snapshot and one cumulative receipt per save; disk growth only, not arbitrary game-state bounds.',
            results,
          },
          null,
          2,
        ),
      );
  }, 120000);
});

it.each([true, false])(
  'atomically persists Box end and join setting %s through SQLite failure and restart',
  async (open) => {
    const path = directory();
    let repository = new SqliteSaveRepository(path);
    let room = new RoomCoordinator(lobbyRules, lobbyBot, repository);
    const send = (command: Command['command'], credential = room.hostToken) => {
      const view = room.view(credential);
      return room.command(credential, {
        actionId: token(),
        instanceId: view.instanceId,
        branch: view.branch,
        revision: view.revision,
        command,
      });
    };
    const players = [await room.join('朋友甲'), await room.join('朋友乙')];
    await send({ type: 'join-open', open });
    for (const player of players)
      await send({ type: 'ready', ready: true }, player.token);
    expect((await send({ type: 'start' })).ok).toBe(true);
    repository.close();
    repository = new SqliteSaveRepository(path);
    room = new RoomCoordinator(lobbyRules, lobbyBot, repository);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now());
    const before = room.view();
    const request: Command = {
      actionId: token(),
      instanceId: before.instanceId,
      branch: before.branch,
      revision: before.revision,
      command: { type: 'end', returnToLobby: true },
    };
    const database = new DatabaseSync(join(path, 'room.sqlite'));
    try {
      database.exec(
        "CREATE TRIGGER reject_box_end BEFORE UPDATE ON saves BEGIN SELECT RAISE(ABORT,'failed update'); END;",
      );
      const prior = database.prepare('SELECT count(*) AS n FROM journal').get()!
        .n;
      expect(await room.command(room.hostToken, request)).toEqual({
        ok: false,
        reason: 'save-or-action-failed',
      });
      expect(room.view()).toEqual(before);
      expect(
        database.prepare('SELECT count(*) AS n FROM journal').get()!.n,
      ).toBe(prior);
      database.exec('DROP TRIGGER reject_box_end');
      const reply = await room.command(room.hostToken, request);
      expect(reply.ok).toBe(true);
      expect(await room.command(room.hostToken, request)).toEqual(reply);
      const id = database
        .prepare('SELECT rowid FROM journal WHERE instance=? AND revision=?')
        .get(before.instanceId, before.revision + 1)!.rowid;
      expect(readJournalSave(database, Number(id))).toMatchObject({
        status: 'ended',
        endReason: '管理员结束',
      });
      expect(readCurrentSave(database)).toMatchObject({
        status: 'lobby',
        joinOpen: open,
      });
      repository.close();
      repository = new SqliteSaveRepository(path);
      room = new RoomCoordinator(lobbyRules, lobbyBot, repository);
      expect(room.view()).toMatchObject({ status: 'lobby', joinOpen: open });
      expect(room.view(players[0]!.token).self.seatId).toBe(
        before.seats[0]!.id,
      );
    } finally {
      database.close();
      repository.close();
      clock.mockRestore();
    }
  },
);
