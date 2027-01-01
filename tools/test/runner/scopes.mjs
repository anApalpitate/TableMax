import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

import { readdirSync, existsSync } from 'node:fs';
import { relative, resolve } from 'node:path';

import { gameIds, gameScopes, validScopes } from '../registry/domains.mjs';
import {
  unitScopes,
  unitInputs,
  verificationScopes,
} from '../registry/index.mjs';
export { gameIds };

const gameFilteredVerifiers = new Set([
  'tools/test/desktop/verify-player-display.mjs',
  'tools/test/platform/verify-rules-guides.mjs',
  'tools/test/platform/verify-interactions.mjs',
]);

export function parseScope(value) {
  if (value === 'full') return 'full';
  if (typeof value !== 'string' || !value.length)
    throw new Error(
      'Choose an explicit test scope: box, game:<id>, shared or full',
    );
  const scopes = value.split(',');
  if (
    new Set(scopes).size !== scopes.length ||
    scopes.some((scope) => !validScopes.includes(scope))
  )
    throw new Error(`Invalid test scope: ${value}`);
  return scopes;
}

export function allowsScope(allowed, required) {
  return (
    allowed === 'full' ||
    (required !== undefined &&
      required.every((scope) => allowed.includes(scope)))
  );
}

export function unitTestScopes(file) {
  const normalized = file.replaceAll('\\', '/');
  if (normalized === 'games/avalon/bot/timing.test.ts')
    return ['game:avalon', 'shared'];
  const game = normalized.match(/^games\/([^/]+)\/.+\.test\.ts$/)?.[1];
  if (gameIds.includes(game)) return [`game:${game}`];
  return unitScopes[normalized];
}

function unitFiles(root, directory) {
  const results = [];
  for (const entry of readdirSync(resolve(root, directory), {
    withFileTypes: true,
  })) {
    const file = `${directory}/${entry.name}`;
    if (
      entry.isDirectory() &&
      !['node_modules', 'dist', 'build', 'bin', 'obj'].includes(entry.name)
    )
      results.push(...unitFiles(root, file));
    else if (entry.isFile() && file.endsWith('.test.ts')) results.push(file);
  }
  return results;
}

// Opt-in feedback only. The default selection always retains the full scope.
// Signed checks require an independently trusted runtime on both platforms.
const signedUnits = new Set([
  'apps/server/src/game-packages/preinstalled.test.ts',
  'apps/server/src/game-packages/service-integration.test.ts',
]);
const quickUnits = new Set([
  'packages/platform-core/src/admission.test.ts',
  'packages/platform-core/src/transfer.test.ts',
  'packages/platform-core/src/session-receipts.test.ts',
  'packages/platform-core/src/room.test.ts',
  'packages/platform-core/src/bot-difficulty.test.ts',
  'packages/platform-core/src/game-action-contract.test.ts',
  'packages/platform-core/src/room-shutdown.test.ts',
  'apps/web/src/session/reliableRoomSync.test.ts',
  'apps/desktop/adapters/client.test.ts',
  'games/avalon/rules/permissions.test.ts',
  'games/manila/rules/presentation.test.ts',
  'games/modern-art/rules/rules.test.ts',
  'games/pokemon-encounters/rules/public-actions.test.ts',
  'games/power-grid/ui/player/connection-breakdown.test.ts',
  'games/ra/web/sun-disk.test.ts',
  'games/rummikub/rules/rules.test.ts',
  'games/uno/rules/rules.test.ts',
]);

export function selectUnitTests(root, value, filters = [], layer) {
  if (layer !== undefined && !['quick', 'source', 'signed'].includes(layer))
    throw Error('Choose --layer=quick, source or signed');
  if (layer && filters.length)
    throw Error('Choose a unit layer or exact files');
  const allowed = parseScope(value);
  const files = ['apps', 'packages', 'games']
    .flatMap((directory) => unitFiles(root, directory))
    .sort();
  const normalizedFilters = filters.map((file) =>
    relative(root, resolve(root, file)).replaceAll('\\', '/'),
  );
  for (const filter of normalizedFilters) {
    if (!files.includes(filter))
      throw new Error(`Use an exact existing test file: ${filter}`);
    if (!allowsScope(allowed, unitTestScopes(filter)))
      throw new Error(`Test is outside the selected scope: ${filter}`);
  }
  const eligible = files.filter(
    (file) =>
      allowsScope(allowed, unitTestScopes(file)) &&
      (!filters.length || normalizedFilters.includes(file)),
  );
  const selected = eligible.filter((file) => {
    if (layer === 'quick') return quickUnits.has(file);
    if (layer === 'source') return !signedUnits.has(file);
    if (layer === 'signed') return signedUnits.has(file);
    return true;
  });
  const included = new Set(selected);
  return {
    scope: value,
    selected,
    ...(layer && {
      layer,
      omitted: eligible.filter((file) => !included.has(file)),
    }),
    excluded: files.filter((file) => !included.has(file)),
    unclassified: files.filter((file) => !unitTestScopes(file)),
  };
}

// Direct Vitest commands remain usable with exact files. Broad runs require a
// scope, so an omitted filter cannot silently start all games.
export function scopedVitestIncludes(root, value, args = []) {
  const filters = args.filter(
    (arg) => arg.endsWith('.test.ts') && !arg.startsWith('-'),
  );
  if (value) return selectUnitTests(root, value, filters).selected;
  if (!filters.length) parseScope(value);
  for (const file of filters)
    if (
      !unitTestScopes(relative(root, resolve(root, file)).replaceAll('\\', '/'))
    )
      throw new Error(`Unclassified test file: ${file}`);
  return selectUnitTests(root, 'full', filters).selected;
}

export function verificationTestScopes(item) {
  const script = item.script.replaceAll('\\', '/');
  if (script === 'tools/dev/scene-lab.mjs') {
    const cases = item.args.filter((arg) => arg.startsWith('--case='));
    if (
      cases.length === 1 &&
      cases[0] === '--case=start' &&
      !item.args.includes('--interactive')
    ) {
      const games = item.args
        .filter((s) => s.startsWith('--game='))
        .map((s) => s.slice(7));
      if (games.length !== 1 || !gameIds.includes(games[0]))
        throw Error('Expected one known game');
      return ['tooling', 'shared', 'game:' + games[0]];
    }
    const entry = registeredScenes().find((s) => '--case=' + s.id === cases[0]);
    if (cases.length !== 1 || !entry || item.args.includes('--interactive'))
      throw Error('Expected one registered automatic scene');
    return [...new Set(['tooling', ...entry.scopes])];
  }
  if (
    script === 'tools/test/platform/verify-public-screen-retirement-ui.mjs' &&
    item.args.includes('--power-grid-pilot')
  )
    return ['shared', 'game:power-grid'];
  if (
    script ===
      'tools/test/games/pokemon-encounters/verify-pokemon-polish.mjs' &&
    item.args.includes('--layout-debug')
  )
    return ['game:pokemon-encounters'];
  if (
    script === 'tools/test/platform/verify-public-screen-retirement-ui.mjs' &&
    item.args.includes('--review-only')
  )
    return ['tooling'];
  if (script === 'tools/test/platform/verify-installed-games.mjs') {
    const only = item.args.filter((arg) => arg.startsWith('--only='));
    if (
      only.length === 1 &&
      only[0]
        .slice(7)
        .split(',')
        .every((value) => gameIds.includes(value.split(':')[0]))
    )
      return [
        'box',
        'shared',
        'tooling',
        ...new Set(
          only[0]
            .slice(7)
            .split(',')
            .map((value) => `game:${value.split(':')[0]}`),
        ),
      ];
    if (only.length) throw new Error('Invalid installed-game selection');
  }
  if (
    script === 'tools/test/box/verify-uno-bot-style.mjs' &&
    item.args.includes('--catalog')
  )
    return ['box', ...gameScopes];
  if (
    script === 'tools/test/games/rummikub/verify-rummikub-ui.mjs' &&
    item.args.includes('--source-layout')
  )
    return ['game:rummikub'];
  if (
    script === 'tools/test/platform/verify-connection-entry.mjs' &&
    item.args.includes('--box-only')
  )
    return ['box'];
  if (
    script === 'tools/test/platform/verify-root-entry.mjs' &&
    item.args.includes('--connection-only')
  )
    return ['box', 'shared'];
  const selectors = item.args.filter(
    (arg) => arg === '--game' || arg.startsWith('--game='),
  );
  if (
    script === 'tools/test/platform/verify-interactions.mjs' &&
    item.args.includes('--menus-only')
  ) {
    if (
      item.args.includes('--box-only') ||
      item.args.includes('--shot-visuals')
    )
      throw new Error(
        'Interaction menu/visual/box filters are mutually exclusive',
      );
    if (
      selectors.length > 1 ||
      (selectors.length && !gameIds.includes(selectors[0].slice(7)))
    )
      throw new Error('Invalid/duplicate --game option');
    return [
      'shared',
      ...(selectors.length ? [`game:${selectors[0].slice(7)}`] : gameScopes),
    ];
  }
  if (
    script === 'tools/test/platform/verify-interactions.mjs' &&
    item.args.includes('--shot-visuals')
  ) {
    if (selectors.length || item.args.includes('--box-only'))
      throw new Error(
        'Interaction visual/box/game filters are mutually exclusive',
      );
    return ['box', 'shared'];
  }
  if (
    script === 'tools/test/platform/verify-interactions.mjs' &&
    item.args.includes('--box-only')
  ) {
    if (selectors.length)
      throw new Error('Interaction box/game filters are mutually exclusive');
    return ['box', 'shared'];
  }
  if (selectors.length && !gameFilteredVerifiers.has(script))
    throw new Error(`This verifier has no registered game filter: ${script}`);
  if (gameFilteredVerifiers.has(script)) {
    if (selectors.length > 1)
      throw new Error(`Invalid/duplicate --game option: ${script}`);
    if (
      [
        'tools/test/desktop/verify-player-display.mjs',
        'tools/test/platform/verify-interactions.mjs',
      ].includes(script) &&
      selectors[0] === '--game=all'
    )
      throw new Error(
        `${script} does not support --game=all; omit the game option for its full matrix`,
      );
    if (
      selectors.length &&
      selectors[0] !== '--game=all' &&
      !gameIds.includes(selectors[0].slice(7))
    )
      throw new Error(`Invalid/duplicate --game option: ${script}`);
    const games =
      !selectors.length || selectors[0] === '--game=all'
        ? [...gameScopes]
        : [`game:${selectors[0].slice(7)}`];
    if (
      script === 'tools/test/platform/verify-interactions.mjs' &&
      !selectors.length
    )
      return ['box', 'shared', ...games];
    if (
      script === 'tools/test/desktop/verify-player-display.mjs' &&
      !item.args.includes('--visual-audit')
    )
      return [
        'box',
        ...(item.args.includes('--quick') ? [] : ['shared']),
        ...games,
      ];
    return games;
  }
  return registeredScopes(script);
}

// Only the declared base scopes. Commands still require argument-aware
// verificationTestScopes / validateBatchScope before they may run.
export function registeredScenes() {
  return Object.entries(verificationScopes).flatMap(([script, entry]) => {
    if (!entry.scene) return [];
    const [id, ...anchors] = entry.scene.split(' ');
    return [
      {
        id,
        script,
        anchors,
        scopes: [...entry.scopes],
        jointArgs: [...(entry.jointArgs ?? [])],
      },
    ];
  });
}

export function registeredScopes(script) {
  const registration = verificationScopes[script];
  return registration?.scopes ?? registration;
}

// Preset metadata shares the existing scope authority. Product verifiers with
// package/device arguments remain explicit plans, never guessed invocations.
export function checkCategories(file) {
  const normalized = file.replaceAll('\\', '/');
  if (normalized.startsWith('tools/')) return ['tooling'];
  const resources =
    /(?:resource-url|sound-player|audio-(?:player|controller)|card-catalog|voice-resources|avatar(?:-upload)?\.test)/.test(
      normalized,
    );
  const ui =
    /(?:\/ui\/|\/web\/|^apps\/web\/|^apps\/desktop\/.*(?:audio|display|adapters\/))/.test(
      normalized,
    );
  return [...(ui ? ['ui'] : ['rules']), ...(resources ? ['resources'] : [])];
}

export function presetCandidates(root, { includePlatforms = false } = {}) {
  const units = selectUnitTests(root, 'full').selected.map((script) => ({
    id: 'preset/' + script,
    runtime: 'vitest',
    script,
    args: [],
    scopes: unitTestScopes(script),
    categories: checkCategories(script),
    inputs: {
      complete: false,
      ...(unitInputs[script] && { files: unitInputs[script] }),
    },
  }));
  const checks = Object.entries(verificationScopes)
    .filter(
      ([script, registration]) =>
        registration.preset &&
        (includePlatforms || !registration.localOnly) &&
        existsSync(resolve(root, script)),
    )
    .map(([script, registration]) => ({
      id: 'preset/' + script,
      runtime: 'node',
      script,
      nodeArgs: ['--test'],
      args: [],
      scopes: registration.scopes,
      categories: checkCategories(script),
      inputs: registration.preset,
    }));
  return [...units, ...checks].sort((a, b) => a.script.localeCompare(b.script));
}

export function validateBatchScope(plan, value) {
  const allowed = parseScope(value);
  if (plan.version !== 1 || !Array.isArray(plan.tests) || !plan.tests.length)
    throw new Error('A version 1 plan requires explicit tests');
  for (const item of plan.tests) {
    if (
      typeof item.script !== 'string' ||
      !Array.isArray(item.args) ||
      item.args.some((arg) => typeof arg !== 'string')
    )
      throw new Error('Invalid verification script or arguments');
    if (!allowsScope(allowed, verificationTestScopes(item)))
      throw new Error(
        `Verification is outside the selected scope or unregistered: ${item.script}`,
      );
  }
  return { ...plan, scope: value };
}
