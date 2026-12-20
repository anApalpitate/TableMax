import { describe, expect, it } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  RoomCoordinator,
  type Save,
  type SaveRepository,
} from '../../../../packages/platform-core/src';
import type { Command } from '../../../../packages/protocol/src';
import { SqliteSaveRepository } from '../../../../apps/server/src/save-repository';
import { createInitialState } from '../index';
import { rulesByVariant } from '../../rules';
import { legacyRules } from '../legacy-test';
const rules = rulesByVariant.expansion;
import { bot } from '../bot';
import type { State } from '../state';

class LegacySource implements SaveRepository {
  value: Save | null = null;
  journal: Save[] = [];
  load() {
    return structuredClone(this.value);
  }
  save(value: Save) {
    this.value = structuredClone(value);
    this.journal.push(this.value);
  }
}
const coordinator = (
  repository: SaveRepository,
  hostToken?: string,
  engine = rules,
) =>
  new RoomCoordinator(
    engine,
    bot,
    repository,
    hostToken,
    undefined,
    undefined,
    undefined,
    'expansion',
  );
async function command(
  room: RoomCoordinator,
  value: Command['command'],
  token = room.hostToken,
) {
  const view = room.view(token);
  const response = await room.command(token, {
    actionId: randomUUID(),
    instanceId: view.instanceId,
    revision: view.revision,
    branch: view.branch,
    command: value,
  });
  expect(response).toMatchObject({ ok: true });
}
async function vote(
  room: RoomCoordinator,
  save: Save,
  credentials: Map<string, string>,
) {
  const state = save.snapshot!.state as State;
  const decision = rules.decisions(state)[0]!;
  await command(
    room,
    {
      type: 'game',
      decisionId: decision.id,
      action: { type: 'vote-research', taskId: state.researchCandidates[0]! },
    },
    credentials.get(decision.seatId)!,
  );
}
function writeLegacy(directory: string, source: LegacySource) {
  const database = new DatabaseSync(join(directory, 'room.sqlite'));
  database.exec(
    'CREATE TABLE saves(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL) STRICT; CREATE TABLE journal(instance TEXT NOT NULL,revision INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(instance,revision)) STRICT; CREATE TABLE avatar_images(id TEXT PRIMARY KEY,png BLOB NOT NULL) STRICT; PRAGMA user_version=1;',
  );
  for (const value of source.journal)
    database
      .prepare('INSERT INTO journal VALUES(?,?,?)')
      .run(value.instanceId, value.revision, JSON.stringify(value));
  database
    .prepare('INSERT INTO saves VALUES(1,?)')
    .run(JSON.stringify(source.value));
  database.close();
}

function temporaryDirectory(prefix: string) {
  const root = resolve(process.env.TABLEMAX_TEST_TMP_ROOT ?? 'tmp');
  mkdirSync(root, { recursive: true });
  return mkdtempSync(join(root, prefix));
}

describe('current SQLite saves keep exact research configuration and branch authority', () => {
  for (const seats of [2, 3, 4, 5, 6])
    it(`${seats} players: saved vote rollback and current SQLite restart`, async () => {
      const source = new LegacySource();
      const original = coordinator(source);
      const credentials = new Map<string, string>();
      for (let i = 0; i < seats; i++) {
        const player = await original.join(`配置验证${i + 1}`);
        credentials.set(original.view(player.token).self.seatId!, player.token);
        await command(original, { type: 'ready', ready: true }, player.token);
      }
      await command(original, { type: 'start' });
      for (let i = 0; i < seats - 1; i++)
        await vote(original, source.value!, credentials);
      const beforeFinalVote = source.load()!;
      await vote(original, source.value!, credentials);
      const afterFinalVote = source.load()!;
      expect((afterFinalVote.snapshot!.state as State).phase).toBe(
        'initial-flip',
      );
      const checkpoint = afterFinalVote.history.at(-1)!;
      const oldDirectory = temporaryDirectory('research-v1-');
      writeLegacy(oldDirectory, source);
      const originalFile = join(oldDirectory, 'room.sqlite');
      const originalBytes = readFileSync(originalFile);
      expect(() => new SqliteSaveRepository(oldDirectory)).toThrow();
      expect(readFileSync(originalFile)).toEqual(originalBytes);
      const directory = temporaryDirectory('research-current-');
      const file = join(directory, 'room.sqlite');
      const repository = new SqliteSaveRepository(directory);
      repository.save(afterFinalVote);
      let continued: Save;
      try {
        expect(repository.load()).toEqual(afterFinalVote);
        const restored = coordinator(repository, original.hostToken);
        expect(restored.restored).toBe(true);
        expect(restored.view().paused).toBe(true);
        for (const [id, token] of credentials)
          expect(restored.view(token).self.seatId).toBe(id);
        const owner = [...credentials.keys()].at(-1)!;
        await command(restored, { type: 'set-owner', seatId: owner });
        const beforeRollback = repository.load() as Save;
        await command(restored, {
          type: 'rollback',
          checkpointId: checkpoint.id,
        });
        const rolledBack = repository.load() as Save;
        expect(rolledBack.snapshot).toEqual(beforeFinalVote.snapshot);
        expect(rolledBack.ownerSeatId).toBe(owner);
        expect(rolledBack.branch).toBe(beforeRollback.branch + 1);
        await command(restored, { type: 'resume' });
        await vote(restored, repository.load() as Save, credentials);
        continued = repository.load() as Save;
        expect(continued.snapshot).toEqual(afterFinalVote.snapshot);
      } finally {
        repository.close();
      }
      const reopened = new SqliteSaveRepository(directory);
      try {
        expect(reopened.load()).toEqual(continued!);
        const restarted = coordinator(reopened, original.hostToken);
        expect(restarted.restored).toBe(true);
        expect((reopened.load() as Save).snapshot).toEqual(continued!.snapshot);
        expect((reopened.load() as Save).history).toEqual(continued!.history);
        for (const [id, token] of credentials)
          expect(restarted.view(token).self.seatId).toBe(id);
      } finally {
        reopened.close();
      }
      const database = new DatabaseSync(file, { readOnly: true });
      try {
        expect(
          database.prepare('PRAGMA user_version').get()?.user_version,
        ).toBe(3);
      } finally {
        database.close();
      }
      writeFileSync(
        join(directory, 'results.json'),
        JSON.stringify(
          {
            seats,
            result: 'passed',
            scope:
              'Actual RoomCoordinator and current SQLite restart with rejection of pre-baseline v1 bytes; saved final vote replay and branch rollback; player identity and current phone-owner authority retained. Synthetic human seats, no GUI/Worker or real user save.',
            legacyRevisions: source.journal.length,
            continuedRevision: continued!.revision,
            branch: continued!.branch,
            originalSha256: createHash('sha256')
              .update(originalBytes)
              .digest('hex'),
            bytes: readFileSync(file).length,
          },
          null,
          2,
        ) + '\n',
      );
    });
});

describe('actual SQLite rules-profile and buffer restore', () => {
  it('rejects both historical saved rules profiles through the installed game', () => {
    const context = { seats: ['a', 'b'], random: { next: () => 0.1 } };
    const legacy = legacyRules.initialize(context);
    const previous = createInitialState(context, 'research-buffer-v2');
    for (const state of [legacy, previous])
      expect(() => rules.validateState(state, context.seats)).toThrow(
        '不受此构建支持',
      );
  });

  it('current profile: research vote, buffer use, credentials and restart remain exact', async () => {
    const source = new LegacySource(),
      original = coordinator(source);
    const credentials = new Map<string, string>();
    for (let i = 0; i < 2; i++) {
      const player = await original.join(`档案验证${i + 1}`);
      credentials.set(original.view(player.token).self.seatId!, player.token);
      await command(original, { type: 'ready', ready: true }, player.token);
    }
    await command(original, { type: 'start' });
    for (let i = 0; i < 2; i++)
      await vote(original, source.value!, credentials);
    const before = source.load()!;
    expect((before.snapshot!.state as State).rulesProfile).toBe(
      'events-research-v3',
    );
    const directory = temporaryDirectory('research-buffer-current-');
    const repository = new SqliteSaveRepository(directory);
    repository.save(before);
    let continued: Save;
    try {
      const restored = coordinator(repository, original.hostToken);
      expect(restored.restored).toBe(true);
      expect((repository.load() as Save).snapshot).toEqual(before.snapshot);
      expect((repository.load() as Save).history).toEqual(before.history);
      for (const [id, token] of credentials)
        expect(restored.view(token).self.seatId).toBe(id);
      await command(restored, { type: 'resume' });
      for (const [id, token] of credentials) {
        const decision = rules
          .decisions((repository.load() as Save).snapshot!.state as State)
          .find((d) => d.seatId === id)!;
        await command(
          restored,
          {
            type: 'game',
            decisionId: decision.id,
            action: { type: 'initial-flip', slot: 0 },
          },
          token,
        );
      }
      {
        let stored = false;
        for (let step = 0; step < 100 && !stored; step++) {
          const state = (repository.load() as Save).snapshot!.state as State;
          if (['round-result', 'match-result'].includes(state.phase))
            throw Error('Buffer fixture ended too early');
          const decision = rules.decisions(state)[0]!,
            legal = rules.legalActions(state, decision.seatId);
          const selected =
            legal.find((a) => a.type === 'store-buffer') ??
            legal.find((a) => a.type === 'draw' && a.source === 'deck') ??
            legal.find((a) => a.type === 'decline-ability') ??
            legal[0]!;
          await command(
            restored,
            { type: 'game', decisionId: decision.id, action: selected },
            credentials.get(decision.seatId)!,
          );
          if (selected.type === 'store-buffer') {
            stored = true;
            const after = repository.load() as Save,
              checkpoint = after.history.at(-1)!;
            expect(
              Object.values(
                (after.snapshot!.state as State).buffersBySeat!,
              ).some(Boolean),
            ).toBe(true);
            await command(restored, {
              type: 'rollback',
              checkpointId: checkpoint.id,
            });
            const reverted = (repository.load() as Save).snapshot!
              .state as State;
            expect(reverted.held).not.toBeNull();
            expect(
              Object.values(reverted.buffersBySeat!).every((v) => v === null),
            ).toBe(true);
            await command(restored, { type: 'resume' });
            const replayDecision = rules.decisions(reverted)[0]!;
            await command(
              restored,
              {
                type: 'game',
                decisionId: replayDecision.id,
                action: { type: 'store-buffer' },
              },
              credentials.get(replayDecision.seatId)!,
            );
            expect((repository.load() as Save).snapshot!.state).toEqual(
              after.snapshot!.state,
            );
          }
        }
        expect(stored).toBe(true);
      }
      continued = repository.load() as Save;
    } finally {
      repository.close();
    }
    const reopened = new SqliteSaveRepository(directory);
    try {
      const restarted = coordinator(reopened, original.hostToken);
      expect(restarted.restored).toBe(true);
      expect((reopened.load() as Save).snapshot).toEqual(continued!.snapshot);
      expect((reopened.load() as Save).history).toEqual(continued!.history);
      expect(
        ((reopened.load() as Save).snapshot!.state as State).rulesProfile,
      ).toBe('events-research-v3');
      for (const [id, token] of credentials)
        expect(restarted.view(token).self.seatId).toBe(id);
    } finally {
      reopened.close();
    }
  });
});
