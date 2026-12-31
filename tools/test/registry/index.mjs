import { validScopes } from './domains.mjs';
import shared from './shared.mjs';
import windows from './windows.mjs';
import macos from './macos.mjs';
import scenes from './scenes.mjs';
import avalon from './games/avalon.mjs';
import manila from './games/manila.mjs';
import modernArt from './games/modern-art.mjs';
import pokemon from './games/pokemon-encounters.mjs';
import power from './games/power-grid.mjs';
import ra from './games/ra.mjs';
import rummikub from './games/rummikub.mjs';
import uno from './games/uno.mjs';

// Only explicitly imported tables are read. Entries describe owned paths and
// scope requirements; they cannot supply executables or command arguments.
const inside = (path) =>
  typeof path === 'string' &&
  /^[\w.-]+(?:\/[\w.-]+)*$/u.test(path) &&
  !path
    .split('/')
    .some((part) => ['.', '..', '.git', 'node_modules'].includes(part));

export function combineRegistry(groups) {
  const unitScopes = Object.create(null),
    unitInputs = Object.create(null),
    verificationScopes = Object.create(null);
  const owners = new Map(),
    anchors = new Set(),
    seen = new Set();
  for (const [owner, items] of Object.entries(groups)) {
    for (const [script, config] of items) {
      if (!inside(script) || !/^(?:apps|packages|games|tools)\//.test(script))
        throw Error('Invalid registration path: ' + script);
      const key = script.toLowerCase();
      if (seen.has(key)) throw Error('Duplicate registration: ' + script);
      seen.add(key);
      const scopes = Array.isArray(config) ? config : config?.scopes;
      if (
        !Array.isArray(scopes) ||
        !scopes.length ||
        new Set(scopes).size !== scopes.length ||
        !scopes.every((s) => validScopes.includes(s))
      )
        throw Error('Invalid registration scope: ' + script);
      if (!Array.isArray(config)) {
        if (
          Object.keys(config).some(
            (k) =>
              ![
                'scopes',
                'scene',
                'preset',
                'jointArgs',
                'localOnly',
                'runOn',
                'nativeHost',
                'reads',
              ].includes(k),
          )
        )
          throw Error('Unexpected registration field: ' + script);
        if (
          'reads' in config &&
          (config.preset ||
            !Array.isArray(config.reads) ||
            !config.reads.length ||
            !config.reads.every(inside) ||
            new Set(config.reads).size !== config.reads.length)
        )
          throw Error('Invalid verifier inputs: ' + script);
        if (
          'nativeHost' in config &&
          (config.runOn !== undefined ||
            script.endsWith('.test.mjs') ||
            !(
              (owner === 'windows' &&
                ['winforms', 'tauri-windows'].includes(config.nativeHost)) ||
              (owner === 'macos' && config.nativeHost === 'tauri-macos')
            ))
        )
          throw Error('Invalid native host registration: ' + script);
        if (
          'runOn' in config &&
          (!['windows', 'macos', 'both'].includes(config.runOn) ||
            (['windows', 'macos'].includes(owner) &&
              config.runOn !== owner &&
              config.runOn !== 'both') ||
            (config.localOnly && config.runOn === 'both'))
        )
          throw Error('Invalid execution platform: ' + script);
        if (
          'localOnly' in config &&
          (config.localOnly !== true ||
            !['windows', 'macos'].includes(owner) ||
            !config.preset)
        )
          throw Error('Invalid local platform registration: ' + script);
        if (
          config.jointArgs &&
          (!config.scene ||
            !Array.isArray(config.jointArgs) ||
            !config.jointArgs.every(
              (value) =>
                typeof value === 'string' &&
                /^--(?:matrix|risk|boundary|probe)=[\w,:-]+$/.test(value),
            ))
        )
          throw Error('Invalid scene arguments: ' + script);
        if (config.scene) {
          const id = config.scene.split(' ')[0];
          if (
            !/^[a-z0-9-]+(?: [a-z0-9-]+)*$/.test(config.scene) ||
            anchors.has(id)
          )
            throw Error('Duplicate or invalid scene: ' + id);
          anchors.add(id);
        }
        if (config.preset) {
          if (
            !script.endsWith('.test.mjs') ||
            typeof config.preset.complete !== 'boolean' ||
            Object.keys(config.preset).some(
              (k) => !['complete', 'files'].includes(k),
            ) ||
            !(config.preset.files ?? []).every(inside)
          )
            throw Error('Invalid preset: ' + script);
        }
      }
      if (script.endsWith('.test.ts')) {
        if (!Array.isArray(config)) {
          // Vitest suites may build a child entry by path without importing
          // it. Declare only those source inputs, never execution options.
          if (
            !config.reads ||
            Object.keys(config).some(
              (key) => key !== 'scopes' && key !== 'reads',
            )
          )
            throw Error(
              'Unit registrations require scopes and explicit inputs',
            );
          unitInputs[script] = config.reads;
        }
        unitScopes[script] = scopes;
      } else verificationScopes[script] = config;
      owners.set(script, owner);
    }
  }
  return { unitScopes, unitInputs, verificationScopes, owners };
}

export const { unitScopes, unitInputs, verificationScopes, owners } =
  combineRegistry({
    shared,
    windows,
    macos,
    scenes,
    avalon,
    manila,
    modernArt,
    pokemon,
    power,
    ra,
    rummikub,
    uno,
  });
