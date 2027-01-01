import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  owners,
  unitScopes,
  unitInputs,
  verificationScopes,
} from '../registry/index.mjs';
import {
  allowsScope,
  parseScope,
  presetCandidates,
  unitTestScopes,
} from './scopes.mjs';
import { inspectImpact } from './inspect-impact.mjs';
import { localFile } from './evidence.mjs';

export const targets = ['win32-x64', 'darwin-arm64'];

// Ownership and execution are different. CLI/bridge mocks run on either
// machine; actual host behavior always needs the corresponding OS.
export function requiredTargets(script) {
  const owner = verificationScopes[script]?.runOn ?? owners.get(script);
  if (owner === 'windows') return [targets[0]];
  if (owner === 'macos') return [targets[1]];
  return targets;
}

// The direct CLI can run only an existing, registered no-argument Node
// preset. Never turn an arbitrary file path or a manual harness into a command.
export function exactNodePlan(
  root,
  scope,
  files,
  target = process.platform + '-' + process.arch,
) {
  const allowed = parseScope(scope);
  const candidates = new Map(
    presetCandidates(root, { includePlatforms: true })
      .filter((c) => c.runtime === 'node')
      .map((c) => [c.script, c]),
  );
  const seen = new Set();
  if (!files.length) throw Error('Choose an exact registered Node test file');
  const tests = files.map((input) => {
    const path = input.replaceAll('\\', '/');
    const candidate = candidates.get(path);
    if (!candidate || !path.endsWith('.test.mjs'))
      throw Error(
        'Expected a registered Node preset. Use a reviewed plan for ' + input,
      );
    if (seen.has(path)) throw Error('Duplicate Node test: ' + input);
    seen.add(path);
    if (!allowsScope(allowed, candidate.scopes))
      throw Error(
        'Test is outside the selected scope: ' +
          input +
          ' (requires ' +
          candidate.scopes.join(',') +
          ')',
      );
    if (!requiredTargets(path).includes(target))
      throw Error(
        'Test requires ' + requiredTargets(path).join(' or ') + ': ' + input,
      );
    return candidate;
  });
  return { version: 2, tests };
}

export function routePath(file) {
  if (verificationScopes[file] && /\.test\./.test(file))
    return { risk: 'tooling', targets: requiredTargets(file) };
  if (file === 'tools/test/desktop/check-macos-install.swift')
    return { risk: 'host', targets: [targets[1]] };
  if (file === 'tools/test/desktop/verify-wk-table.js')
    return { risk: 'contract', targets };
  if (/\.md$/i.test(file)) return { risk: 'docs', targets: [] };
  if (
    /^(?:apps\/desktop\/(?:native|installation|installation-runtime|release)\/|tools\/(?:build\/(?:setup-desktop\.mjs|Move-BuildCache\.ps1)|dev\/windows-|shared\/windows-|test\/installation\/)|global\.json$)|\/desktop\/webview2\.rs$/.test(
      file,
    )
  )
    return { risk: 'host', targets: [targets[0]] };
  if (
    /^(?:apps\/desktop\/macos\/|tools\/(?:dev\/mac(?:[-.]|$)|build\/stage-apple-silicon-runtime\.mjs))|\/(?:wkwebview|macos|macos_install|macos_quit)\.rs$/.test(
      file,
    )
  )
    return { risk: 'host', targets: [targets[1]] };
  if (
    /^(?:apps\/server\/src\/(?:data-compatibility|service|entry|database|desktop-|macos-loopback|save-|game-packages)|packages\/(?:protocol|platform-core)\/|apps\/desktop\/|tools\/shared\/application-version)/.test(
      file,
    )
  )
    return { risk: 'contract', targets };
  if (/^(?:apps\/web\/|games\/|assets\/|packages\/|apps\/server\/)/.test(file))
    return { risk: 'product', targets };
  if (
    /^(?:tools\/|\.node-version$|eslint\.config\.mjs$|(?:package|build-version|tsconfig)\.json$|pnpm-(?:workspace|lock)\.yaml$)/.test(
      file,
    )
  )
    return { risk: 'tooling', targets };
  return { risk: 'unknown', targets };
}

export function registrationProblems(root, discovered) {
  discovered ??= execFileSync(
    'git',
    [
      'ls-files',
      '-co',
      '--exclude-standard',
      '-z',
      '--',
      'tools',
      'apps',
      'packages',
      'games',
    ],
    {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
      maxBuffer: 16 * 1024 * 1024,
    },
  )
    .split('\0')
    .filter((f) => /\.test\.(?:[cm]?[jt]sx?|ps1|cs|py|rs)$/.test(f));
  const missing = [
    ...Object.keys(unitScopes),
    ...Object.values(unitInputs).flat(),
    ...Object.keys(verificationScopes),
    ...Object.values(verificationScopes).flatMap((entry) => entry.reads ?? []),
  ].filter((path) => !existsSync(localFile(root, path)));
  const unknown = discovered.filter(
    (path) => !owners.has(path) && !unitTestScopes(path),
  );
  return { missing, unknown };
}

// Collect every obligation before filtering by machine. Only existing
// reviewed presets are executable. No command lines are accepted from a peer.
export function platformPlan(
  root,
  { scope, paths, changes, target = process.platform + '-' + process.arch },
) {
  if (!targets.includes(target)) throw Error('Unsupported verification target');
  const allowed = parseScope(scope);
  const impact = inspectImpact(root, {
    scope,
    paths,
    changes,
    includePlatforms: true,
  });
  const candidates = new Map(
    presetCandidates(root, { includePlatforms: true }).map((c) => [
      c.script,
      c,
    ]),
  );
  const problems = registrationProblems(root);
  const tests = [],
    obligations = new Map(),
    blocked = new Set([
      ...impact.unknown,
      ...impact.review,
      ...problems.unknown,
      ...problems.missing,
    ]);
  const add = (id, machine, mode, source) => {
    const key = machine + '/' + id;
    const item = obligations.get(key) ?? {
      id: key,
      target: machine,
      mode,
      risk: routePath(source).risk,
      inputs: [],
    };
    if (!item.inputs.includes(source)) item.inputs.push(source);
    obligations.set(key, item);
  };
  for (const { script, scopes, via } of [
    ...impact.checks,
    ...impact.manual,
    ...impact.outside,
  ]) {
    const candidate = candidates.get(script);
    const permitted = allowsScope(allowed, scopes);
    const manual = !candidate || !permitted;
    if (!permitted) blocked.add(script);
    for (const machine of requiredTargets(script)) {
      add(
        script,
        machine,
        !permitted ? 'outside' : manual ? 'manual' : 'automatic',
        via[0],
      );
      if (!manual && machine === target)
        tests.push({ ...candidate, id: machine + '/' + script });
    }
  }
  for (const { path } of impact.inputs) {
    const rule = routePath(path);
    if (rule.risk === 'unknown') blocked.add(path);
    if (rule.risk === 'docs') add('docs', 'portable', 'manual', path);
    if (/^tools\/build\/|^(?:pnpm-lock.yaml|\.node-version)$/.test(path))
      for (const machine of rule.targets)
        add('build-and-assembly', machine, 'manual', path);
    if (['host', 'contract', 'product'].includes(rule.risk)) {
      const game = path.match(/^(?:assets\/)?games\/([^/]+)\//)?.[1];
      for (const machine of rule.targets)
        add(
          game
            ? 'game/' + game
            : rule.risk === 'product'
              ? 'shared-interaction'
              : 'host-lifecycle',
          machine,
          'manual',
          path,
        );
    }
  }
  if (!obligations.size) blocked.add('No classified checks');
  const all = [...obligations.values()];
  return {
    scope,
    target,
    inputs: impact.inputs,
    tests,
    obligations: all,
    blocked: [...blocked].sort(),
    pending: all.filter(
      (item) => item.mode !== 'automatic' || item.target !== target,
    ),
    verified: false,
  };
}
