import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  realpathSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { createGameRegistry } from '../../../apps/server/src/game-registry';
import { PROJECT_GAME_PUBLIC_KEY } from '../../../apps/server/src/game-packages/project-public-key';
import { PackageStore } from '../../../apps/server/src/game-packages/store';
import {
  botModelEnvelopeByteLimit,
  LocalBotModels,
  type ModelEnvelope,
} from '../../../apps/server/src/local-bot-models';
import type { JsonValue } from '../../../packages/game-sdk/src/index';
import { botDifficultiesForMatch } from '../../../packages/platform-core/src/bot-difficulty';
import {
  botModelBinding,
  botModelDigest,
  requiredBotModelDigest,
  type BotModelBinding,
} from '../../../packages/platform-core/src/bot-model';
import type { LoadedGame } from '../../../packages/platform-core/src/game-registry';
import { MAXIMUM_INSTALLER_BYTES } from '../../release/package-limits.mjs';
import { readAcceptedRuntime } from './accepted-bot-runtime.mjs';

const requiredChecks = [
  'registration',
  'newMatchBinding',
  'worker',
  'rollback',
  'sqliteRestore',
  'replay',
  'deactivation',
] as const;

export interface RuntimeProof {
  version: 1;
  type: 'qualified-bot-signed-runtime';
  result: 'passed';
  binding: BotModelBinding;
  seatCount: number;
  setup?: JsonValue;
  preinstalledMappingSha256: string;
  modelSha256: string;
  workerSha256: string;
  workerOldGenerationMiB: 32;
  maxDecisionMs: number;
  comparisonSha256: string;
  calibrationSha256: string;
  checks: Record<(typeof requiredChecks)[number], true>;
}

type SignedRuntimeProof = RuntimeProof & {
  installerSha256: string;
  installationProofSha256: string;
  actionSha256: string;
};

function isSha256(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

function runtimeProof(value: unknown): RuntimeProof {
  const proof = value as RuntimeProof | null | undefined;
  const binding = proof?.binding;
  if (
    proof?.version !== 1 ||
    proof.type !== 'qualified-bot-signed-runtime' ||
    proof.result !== 'passed' ||
    !binding ||
    typeof binding.gameId !== 'string' ||
    (binding.variantId !== undefined &&
      typeof binding.variantId !== 'string') ||
    !isSha256(binding.releaseRef) ||
    !Number.isSafeInteger(proof.seatCount) ||
    !isSha256(proof.preinstalledMappingSha256) ||
    !isSha256(proof.modelSha256) ||
    !isSha256(proof.workerSha256) ||
    proof.workerOldGenerationMiB !== 32 ||
    !Number.isFinite(proof.maxDecisionMs) ||
    proof.maxDecisionMs <= 0 ||
    proof.maxDecisionMs >= 2000 ||
    !isSha256(proof.calibrationSha256) ||
    !isSha256(proof.comparisonSha256) ||
    requiredChecks.some((gate) => proof.checks?.[gate] !== true)
  ) {
    throw new Error('Expected a complete passing signed runtime proof');
  }
  return proof;
}

function readJson(path: string) {
  const bytes = readFileSync(path);
  return {
    value: JSON.parse(bytes.toString('utf8')) as JsonValue,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

export function qualifiedModelEnvelope(
  game: LoadedGame,
  mappingSha256: string | null,
  candidate: JsonValue,
  reports: {
    proof: unknown;
    runtime: string;
    comparison: string;
    calibration: string;
    worker: string;
  },
): ModelEnvelope {
  const proof = runtimeProof(reports.proof);
  if (
    proof.preinstalledMappingSha256 !== mappingSha256 ||
    !isDeepStrictEqual(proof.binding, botModelBinding(game, 'juewu'))
  ) {
    throw new Error('Runtime proof does not match the current signed release');
  }
  const { binding, setup, modelSha256 } = qualifiedModelTarget(
    game,
    candidate,
    proof.seatCount,
    proof.setup,
  );
  if (proof.modelSha256 !== modelSha256)
    throw new Error('Runtime proof does not match this model');
  if (!isDeepStrictEqual(proof.setup, setup))
    throw new Error('Runtime proof does not describe the exact match setup');
  if (
    proof.comparisonSha256 !== reports.comparison ||
    proof.calibrationSha256 !== reports.calibration ||
    proof.workerSha256 !== reports.worker ||
    !isSha256(reports.runtime)
  ) {
    throw new Error('The reviewed input reports have changed');
  }
  const envelope: ModelEnvelope = {
    version: 1,
    binding,
    model: candidate,
    reviews: {
      calibration: reports.calibration,
      comparison: reports.comparison,
      runtime: reports.runtime,
    },
  };
  if (Buffer.byteLength(JSON.stringify(envelope)) > botModelEnvelopeByteLimit)
    throw new Error('The reviewed model exceeds the model store limit');
  return envelope;
}

export function qualifiedModelTarget(
  game: LoadedGame,
  candidate: JsonValue,
  seatCount: number,
  requestedSetup?: JsonValue,
) {
  const { bot, rules } = game;
  const binding = botModelBinding(game, 'juewu');
  const model = bot.model;
  const modelSha256 = botModelDigest(candidate);
  if (
    !binding ||
    !model ||
    requiredBotModelDigest(bot, 'juewu') !== modelSha256
  )
    throw new Error('Signed strategy does not admit this exact model');
  const setup = rules.setup?.validate(requestedSetup ?? rules.setup.defaults);
  if (
    (!rules.setup && requestedSetup !== undefined) ||
    !Number.isInteger(seatCount) ||
    seatCount < rules.manifest.players.min ||
    seatCount > rules.manifest.players.max ||
    model.supportsMatch?.(seatCount, setup) !== true ||
    !botDifficultiesForMatch(bot, seatCount, setup).includes('juewu')
  )
    throw new Error(
      'The runtime proof uses an unsupported match configuration',
    );
  model.validate(candidate);
  return { binding, setup, modelSha256 };
}

function localDirectory(input: string): string {
  const item = lstatSync(input);
  if (!item.isDirectory() || item.isSymbolicLink())
    throw new Error('Expected a local directory without a link');
  return realpathSync(input);
}

function contains(parent: string, child: string) {
  const ref = relative(parent, child);
  return !isAbsolute(ref) && ref !== '..' && !ref.startsWith('..' + sep);
}

async function main() {
  const { values } = parseArgs({
    options: {
      candidate: { type: 'string' },
      'installation-proof': { type: 'string' },
      'preinstalled-dir': { type: 'string' },
      'verification-dir': { type: 'string' },
      'data-dir': { type: 'string' },
      model: { type: 'string' },
      calibration: { type: 'string' },
      comparison: { type: 'string' },
      'runtime-proof': { type: 'string' },
    },
  });
  const preinstalledArg = values['preinstalled-dir'];
  const verifyArg = values['verification-dir'];
  const proofPath = values['runtime-proof'];
  const installerPath = values.candidate;
  const installationProofPath = values['installation-proof'];
  if (
    !installerPath ||
    !installationProofPath ||
    !preinstalledArg ||
    !verifyArg ||
    !proofPath ||
    !values.model ||
    !values.calibration ||
    !values.comparison
  )
    throw new Error(
      'Specify --candidate, --installation-proof, the signed payload, verification directory, model, and three review reports',
    );
  const preinstalled = localDirectory(preinstalledArg);
  const verification = localDirectory(verifyArg);
  const data = values['data-dir']
    ? localDirectory(values['data-dir'])
    : undefined;
  const directories = data
    ? [verification, preinstalled, data]
    : [verification, preinstalled];
  if (
    readdirSync(verification).length ||
    directories.some((first, i) =>
      directories.some((second, j) => i !== j && contains(first, second)),
    )
  ) {
    throw new Error(
      'The verification directory must be empty and all directories must be separate',
    );
  }
  const runtime = readJson(proofPath);
  const proof = runtimeProof(runtime.value) as SignedRuntimeProof;
  if (
    !isSha256(proof.installerSha256) ||
    !isSha256(proof.installationProofSha256) ||
    !isSha256(proof.actionSha256)
  ) {
    throw new Error('Expected a runtime report from an accepted installer');
  }
  const accepted = await readAcceptedRuntime(
    installerPath,
    installationProofPath,
  );
  if (
    proof.installerSha256 !== accepted.installerSha256 ||
    proof.installationProofSha256 !== accepted.installationProofSha256 ||
    proof.preinstalledMappingSha256 !== accepted.mappingSha256 ||
    proof.workerSha256 !== accepted.workerSha256
  ) {
    throw new Error('The runtime report does not match the accepted installer');
  }
  if (
    [verification, ...(data ? [data] : [])].some(
      (directory) =>
        contains(accepted.root, directory) ||
        contains(directory, accepted.root),
    )
  ) {
    throw new Error(
      'Keep writable directories separate from the preserved runtime',
    );
  }
  const candidate = readJson(values.model).value;
  const worker = join(dirname(preinstalled), 'bot-worker.cjs');
  const workerFile = lstatSync(worker);
  if (!workerFile.isFile() || workerFile.isSymbolicLink())
    throw new Error('Expected the Worker beside the installed game payload');
  const workerSha256 = createHash('sha256')
    .update(readFileSync(worker))
    .digest('hex');
  const store = new PackageStore({
    root: verification,
    publicKey: PROJECT_GAME_PUBLIC_KEY,
    protectedReleaseIds: () => [],
  });
  await store.importPreinstalled(preinstalled);
  const { gameId, variantId, releaseRef } = proof.binding;
  if (store.current(gameId, variantId)?.releaseId !== releaseRef)
    throw new Error(
      'The runtime proof does not name a current preinstalled release',
    );
  const game = await createGameRegistry(false, store).load(
    gameId,
    variantId,
    releaseRef,
  );
  const envelope = qualifiedModelEnvelope(
    game,
    store.currentMappingSha256,
    candidate,
    {
      proof,
      runtime: runtime.sha256,
      calibration: readJson(values.calibration).sha256,
      comparison: readJson(values.comparison).sha256,
      worker: workerSha256,
    },
  );
  const modelRef = data ? new LocalBotModels(data).promote(envelope) : null;
  console.log(
    JSON.stringify({
      result: data ? 'registered' : 'verified',
      binding: envelope.binding,
      modelSha256: proof.modelSha256,
      preinstalledMappingSha256: proof.preinstalledMappingSha256,
      installerSha256: accepted.installerSha256,
      installerBytes: accepted.installerBytes,
      installerBytesRemaining:
        MAXIMUM_INSTALLER_BYTES - accepted.installerBytes,
      modelRef,
    }),
  );
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  await main();
