// Measure selected production build units, never assemble or sign a release.
// node tools/analysis/package-upgrade/source-capacity.mjs --games=modern-art,ra
//   --report=artifacts/maintenance/.../source.json [--compare=.../previous.json]
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { deflateRawSync } from 'node:zlib';
import {
  buildUnit,
  discover,
  unitsFor,
  validateInputs,
} from '../../build/module-build.mjs';
import { createReadPhase } from '../../build/read-phase.mjs';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import { digest, fileRecord, localFile } from '../../test/runner/evidence.mjs';

const sum = (files, key) => files.reduce((total, file) => total + file[key], 0);
function totals(files) {
  return {
    members: files.length,
    bytes: sum(files, 'bytes'),
    deflateBytes: sum(files, 'deflateBytes'),
  };
}

async function measureUnit(unit, inputPhase) {
  // Normal build cache with content verification. No forced rebuild,
  // shared assembly directory, package pointer, or snapshot publication.
  const result = await buildUnit(unit, false, { inputPhase });
  assert.equal(result.id, unit.id, 'Cached unit id differs');
  const files = [];
  for (const file of result.files) {
    const raw = await readFile(join(result.directory, 'files', file.path));
    assert.equal(file.bytes, raw.length);
    assert.equal(
      digest(raw),
      file.sha256,
      'Build output changed: ' + file.path,
    );
    files.push({
      ...file,
      deflateBytes: deflateRawSync(raw, { level: 9 }).length,
    });
  }
  return {
    result,
    measured: {
      id: unit.id,
      game: unit.module?.id,
      kind: unit.kind,
      fingerprint: result.fingerprint,
      cached: result.cached,
      ...totals(files),
      files,
    },
  };
}

export function compareUnits(units, previous) {
  const index = new Map(previous.map((unit) => [unit.id, unit]));
  const current = new Map(units.map((unit) => [unit.id, unit]));
  assert.equal(index.size, previous.length, 'Duplicate baseline unit');
  assert.equal(current.size, units.length, 'Duplicate current unit');
  return [...new Set([...index.keys(), ...current.keys()])].sort().map((id) => {
    const a = index.get(id);
    const b = current.get(id);
    return {
      id,
      inputsChanged: a?.fingerprint !== b?.fingerprint,
      outputChanged: !a || !b || !isSameOutput(a.files, b.files),
      bytes: (b?.bytes ?? 0) - (a?.bytes ?? 0),
      deflateBytes: (b?.deflateBytes ?? 0) - (a?.deflateBytes ?? 0),
    };
  });
}

function isSameOutput(a, b) {
  return (
    a.length === b.length &&
    a.every((file, i) => file.path === b[i].path && file.sha256 === b[i].sha256)
  );
}

async function run() {
  const root = assertWorkspaceRoot();
  const { values } = parseArgs({
    options: {
      games: { type: 'string' },
      report: { type: 'string' },
      compare: { type: 'string' },
    },
  });
  assert.ok(values.games && values.report, 'Supply --games and --report');
  const output = localFile(root, values.report);
  assert.match(
    relative(root, output).replaceAll('\\', '/'),
    /^artifacts\/maintenance\/.+\.json$/,
  );
  const games = values.games.split(',').sort();
  const modules = (await discover()).filter((game) => !game.internal);
  const selected = modules.filter((game) => games.includes(game.id));
  assert.deepEqual(
    selected.map((game) => game.id).sort(),
    games,
    'Expected unique production games',
  );
  const inputs = createReadPhase('production-inputs');
  const all = await unitsFor(modules, inputs, { production: true });
  const botUnit = (id) => id === 'platform-worker' || id.endsWith('-bot');
  const selectedUnits = all.filter(
    (unit) => botUnit(unit.id) || games.includes(unit.module?.id),
  );
  const checks = [],
    units = [];
  for (const unit of selectedUnits) {
    const { result, measured } = await measureUnit(unit, inputs);
    checks.push(result);
    units.push(measured);
  }
  const verify = createReadPhase('post-measure');
  for (const result of checks) await validateInputs(result, verify);
  assert.deepEqual(
    (await discover()).filter((game) => !game.internal),
    modules,
  );
  const botUnits = units.filter((unit) => botUnit(unit.id));
  assert.equal(botUnits.length, modules.length + 1);
  const report = {
    schemaVersion: 1,
    scope:
      'Production unit outputs only. Per-member Deflate level 9 excludes ZIP framing, metadata projection, signatures, and solid EXE compression.',
    games,
    environment: {
      node: process.versions.node,
      zlib: process.versions.zlib,
      platform: process.platform,
      arch: process.arch,
    },
    recipe: [
      'tools/build/module-build.mjs',
      'tools/build/service-brotli.mjs',
      'tools/build/game-resources.mjs',
      'pnpm-lock.yaml',
    ].map((path) => fileRecord(root, path)),
    strategyAndWorker: totals(botUnits.flatMap((unit) => unit.files)),
    byGame: Object.fromEntries(
      games.map((game) => [
        game,
        totals(
          units
            .filter((unit) => unit.game === game)
            .flatMap((unit) => unit.files),
        ),
      ]),
    ),
    units,
  };
  if (values.compare) {
    const baseline = fileRecord(root, values.compare);
    const raw = await readFile(baseline.path);
    assert.equal(digest(raw), baseline.sha256);
    const previous = JSON.parse(raw);
    assert.equal(previous.schemaVersion, report.schemaVersion);
    assert.equal(previous.scope, report.scope);
    assert.deepEqual(previous.games, games);
    assert.deepEqual(previous.environment, report.environment);
    report.comparison = {
      baseline,
      recipeChanged: !isSameOutput(previous.recipe, report.recipe),
      deltas: compareUnits(units, previous.units),
    };
  }
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + '\n', {
    flag: 'wx',
  });
  console.log(
    JSON.stringify({
      units: units.length,
      cacheHits: units.filter((unit) => unit.cached).length,
      byGame: report.byGame,
      strategyAndWorker: report.strategyAndWorker,
      changed: report.comparison?.deltas.filter(
        (row) => row.inputsChanged || row.outputChanged,
      ),
    }),
  );
}

if (isDirectExecution(import.meta.url)) await run();
