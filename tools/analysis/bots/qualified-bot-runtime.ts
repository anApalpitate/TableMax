import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  WorkerBotExecutor,
  workerOldGenerationMiB,
} from '../../../apps/server/src/bot-executor';
import { LocalBotModels } from '../../../apps/server/src/local-bot-models';
import { SqliteSaveRepository } from '../../../apps/server/src/save-repository';
import type { JsonValue } from '../../../packages/game-sdk/src/index';
import {
  RoomCoordinator,
  type GameRegistry,
  type LoadedGame,
  type Save,
} from '../../../packages/platform-core/src/index';
import type { Command } from '../../../packages/protocol/src/index';
import {
  qualifiedModelTarget,
  type RuntimeProof,
} from './promote-qualified-bot-model';

interface RuntimeInput {
  registry: GameRegistry;
  game: LoadedGame;
  workspace: string;
  worker: string;
  botEntry: string;
  candidate: JsonValue;
  seatCount: number;
  requestedSetup?: JsonValue;
  mappingSha256: string;
  workerSha256: string;
  comparisonSha256: string;
  calibrationSha256: string;
}

function command(room: RoomCoordinator, input: Command['command']) {
  const { instanceId, revision, branch } = room.view(room.hostToken);
  return room.command(room.hostToken, {
    actionId: randomUUID(),
    instanceId,
    revision,
    branch,
    command: input,
  });
}

async function accepted(room: RoomCoordinator, input: Command['command']) {
  const result = await command(room, input);
  assert.equal(result.ok, true, `${input.type}: ${JSON.stringify(result)}`);
}

async function addSeats(room: RoomCoordinator, seatCount: number) {
  for (let seat = 1; seat <= seatCount; seat++)
    await accepted(room, { type: 'add-bot', name: `验证电脑${seat}` });
}

async function rejectUnregisteredJuewu(room: RoomCoordinator) {
  const view = room.view();
  assert.ok(view.game?.botDifficulties);
  assert.equal(view.game.botDifficulties.includes('juewu'), false);
  const seat = view.seats[0]!;
  assert.deepEqual(
    await command(room, {
      type: 'set-bot-difficulty',
      seatId: seat.id,
      difficulty: 'juewu',
    }),
    { ok: false, reason: 'unsupported-bot-difficulty' },
  );
}

export async function probeQualifiedBotRuntime(input: RuntimeInput) {
  const { binding, setup, modelSha256 } = qualifiedModelTarget(
    input.game,
    input.candidate,
    input.seatCount,
    input.requestedSetup,
  );
  const { registry, workspace, seatCount } = input;
  assert.equal(workerOldGenerationMiB, 32);
  const profile = join(workspace, 'profile');
  const database = join(workspace, 'match');
  mkdirSync(profile);
  mkdirSync(database);
  const models = new LocalBotModels(profile);
  const open = async (repository: SqliteSaveRepository, hostToken?: string) =>
    RoomCoordinator.open(
      registry,
      repository,
      hostToken,
      'test',
      binding.gameId,
      models,
    );
  const setupLobby = async (room: RoomCoordinator) => {
    if (room.view().game?.variantId !== binding.variantId) {
      assert.ok(binding.variantId);
      await accepted(room, {
        type: 'select-variant',
        variantId: binding.variantId,
      });
    }
    assert.equal(room.view().game?.releaseRef, binding.releaseRef);
    if (setup !== undefined)
      await accepted(room, { type: 'set-game-setup', setup });
    await addSeats(room, seatCount);
  };
  let repository: SqliteSaveRepository | undefined = new SqliteSaveRepository(
    database,
  );
  let room: RoomCoordinator;
  const executor = new WorkerBotExecutor(
    input.worker,
    () => input.botEntry,
    undefined,
    (data) => room.botModelData(data),
  );
  const deadline = 2000;
  async function decide() {
    const task = room.botTask();
    assert.ok(
      task,
      'The installed rules did not expose an initial worker decision',
    );
    assert.equal(task.releaseRef, binding.releaseRef);
    assert.equal(task.data.modelRef, modelRef);
    assert.equal(task.data.version, binding.strategyVersion);
    assert.deepEqual(room.botModelData(task.data), input.candidate);
    const start = performance.now();
    const reply = await executor.execute(task, AbortSignal.timeout(deadline));
    const elapsed = performance.now() - start;
    assert.ok(elapsed > 0 && elapsed < deadline);
    assert.equal(
      (await room.submitBot(task, reply.action, reply.memory, reply.random)).ok,
      true,
    );
    return { reply, elapsed };
  }
  let modelRef: string;
  let proof: RuntimeProof;
  let actionSha256: string;
  try {
    room = await open(repository);
    await setupLobby(room);
    await rejectUnregisteredJuewu(room);
    const probeReference = createHash('sha256')
      .update(
        JSON.stringify([
          binding,
          input.workerSha256,
          setup,
          seatCount,
          modelSha256,
        ]),
      )
      .digest('hex');
    modelRef = models.promote({
      version: 1,
      binding,
      model: input.candidate,
      reviews: {
        calibration: input.calibrationSha256,
        comparison: input.comparisonSha256,
        runtime: probeReference,
      },
    });
    assert.equal(models.active(binding), modelRef);
    for (const seat of room.view().seats)
      await accepted(room, {
        type: 'set-bot-difficulty',
        seatId: seat.id,
        difficulty: 'juewu',
      });
    await accepted(room, { type: 'start' });
    const initial = (repository.load() as Save).snapshot;
    assert.ok(initial);
    const pinned = Object.values(initial.bots);
    assert.equal(pinned.length, seatCount);
    assert.ok(pinned.every((bot) => bot.modelRef === modelRef));
    const first = await decide();
    const checkpoint = room.view(room.hostToken).history[0];
    assert.ok(checkpoint);
    await accepted(room, { type: 'rollback', checkpointId: checkpoint.id });
    assert.deepEqual((repository.load() as Save).snapshot, initial);
    models.deactivate(modelRef);
    assert.equal(models.active(binding), undefined);
    const hostToken = room.hostToken;
    const original = repository;
    repository = undefined;
    original.close();
    repository = new SqliteSaveRepository(database);
    room = await open(repository, hostToken);
    assert.equal(room.view().restored, true);
    assert.deepEqual((repository.load() as Save).snapshot, initial);
    await accepted(room, { type: 'resume' });
    const replay = await decide();
    assert.deepEqual(replay.reply, first.reply);

    const fresh = join(workspace, 'subsequent-match');
    mkdirSync(fresh);
    const freshRepository = new SqliteSaveRepository(fresh);
    try {
      const freshRoom = await open(freshRepository);
      await setupLobby(freshRoom);
      await rejectUnregisteredJuewu(freshRoom);
    } finally {
      freshRepository.close();
    }
    proof = {
      version: 1,
      type: 'qualified-bot-signed-runtime',
      result: 'passed',
      binding,
      seatCount,
      ...(setup === undefined ? {} : { setup }),
      preinstalledMappingSha256: input.mappingSha256,
      modelSha256,
      workerSha256: input.workerSha256,
      workerOldGenerationMiB,
      maxDecisionMs: Math.max(first.elapsed, replay.elapsed),
      comparisonSha256: input.comparisonSha256,
      calibrationSha256: input.calibrationSha256,
      checks: {
        registration: true,
        newMatchBinding: true,
        worker: true,
        rollback: true,
        sqliteRestore: true,
        replay: true,
        deactivation: true,
      },
    };
    actionSha256 = createHash('sha256')
      .update(JSON.stringify(first.reply.action))
      .digest('hex');
  } finally {
    repository?.close();
  }
  return { proof, actionSha256 };
}
