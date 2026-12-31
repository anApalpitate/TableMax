import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import {
  GameRegistry,
  RoomCoordinator,
  type LoadedGame,
  type SaveRepository,
} from '@tablemax/platform-core';
import { ServiceConfigSchema, type ServiceConfig } from '@tablemax/protocol';
import {
  DataCompatibilityError,
  defaultDataIdentity,
  inspectDataDirectory,
  type SaveBinding,
} from './data-compatibility';
import { createGameRegistry } from './game-registry';
import { LocalBotModels } from './local-bot-models';
import { PROJECT_GAME_PUBLIC_KEY } from './game-packages/project-public-key';
import { PackageStore, readPreinstalledMapping } from './game-packages/store';
import type { GameRelease } from './game-packages/types';
import { readZip, sha256 } from './game-packages/verification';

// Direct Node development can reach the same preflight without the Mac host.
// Only the freshly created scratch directory may use the system /private
// alias. Keep all user-supplied data, package and runtime paths unchanged.
function developmentScratch(path: string) {
  if (process.platform === 'darwin' && /^\/(?:var\/folders|tmp)\//.test(path)) {
    const physical = realpathSync.native(path);
    if (physical === '/private' + path) return physical;
  }
  return path;
}

function matchBinding(binding: SaveBinding, game: LoadedGame) {
  const manifest = binding.manifest!;
  const actual = game.rules.manifest;
  if (
    binding.releaseRef !== game.releaseRef ||
    binding.variantId !== game.variantId ||
    manifest.id !== actual.id ||
    manifest.gameVersion !== actual.gameVersion ||
    manifest.rulesVersion !== actual.rulesVersion ||
    manifest.stateVersion !== actual.stateVersion
  )
    throw new DataCompatibilityError('data-release-mismatch');
}

function matchRelease(binding: SaveBinding, releases: GameRelease[]) {
  const manifest = binding.manifest!;
  const release = releases.find(
    (item) =>
      item.releaseId === binding.releaseRef &&
      item.gameId === manifest.id &&
      item.variantId === binding.variantId,
  );
  const expected =
    binding.variantId === undefined
      ? release?.module.compatibility
      : release?.module.variants?.find(
          (variant) => variant.id === binding.variantId,
        )?.compatibility;
  if (
    !release ||
    !expected ||
    expected.gameVersion !== manifest.gameVersion ||
    expected.rulesVersion !== manifest.rulesVersion ||
    expected.stateVersion !== manifest.stateVersion
  )
    throw new DataCompatibilityError('data-release-mismatch');
  return release;
}

/** The same preflight is used by the installer, desktop, and service itself.
 * No package recovery, log, setting, or writable original DB access is allowed here. */
export async function preflightService(
  input: ServiceConfig,
  game?: LoadedGame | GameRegistry,
  progress?: () => void,
) {
  const config = ServiceConfigSchema.parse(input);
  const identity = config.dataIdentity ?? defaultDataIdentity();
  const inspected = inspectDataDirectory(config.dataDir, identity, progress);
  const source = join(config.webDir, '..');
  const development = existsSync(join(source, '.tablemax-development.json'));
  let scratch: string | undefined;
  try {
    let registry: GameRegistry | undefined;
    if (config.gamesDir && !development) {
      let mapping: ReturnType<typeof readPreinstalledMapping>;
      try {
        mapping = readPreinstalledMapping(
          join(source, 'preinstalled-games'),
          PROJECT_GAME_PUBLIC_KEY,
        );
      } catch (error) {
        throw new DataCompatibilityError('data-payload-invalid', error);
      }
      for (const binding of inspected.bindings)
        matchRelease(binding, mapping.releases);
      if (inspected.current?.manifest) {
        const release = matchRelease(inspected.current, mapping.releases);
        const code = mapping.catalog.blobs.find(
          (blob) => blob.id === release.code,
        )!;
        const archive = mapping.readLocal(
          join(mapping.source, 'blobs', `${code.id}.zip`),
        );
        if (
          archive.length !== code.archiveBytes ||
          sha256(archive) !== code.archiveSha256
        )
          throw new DataCompatibilityError('data-payload-invalid');
        const members = readZip(archive);
        if (members.size !== code.files.length)
          throw new DataCompatibilityError('data-payload-invalid');
        scratch = mkdtempSync(join(tmpdir(), 'tablemax-release-preflight-'));
        for (const file of code.files) {
          const bytes = members.get(file.path);
          if (
            !bytes ||
            bytes.length !== file.size ||
            sha256(bytes) !== file.sha256
          )
            throw new DataCompatibilityError('data-payload-invalid');
          const path = join(scratch, file.path);
          mkdirSync(dirname(path), { recursive: true });
          writeFileSync(path, bytes, { flag: 'wx' });
        }
        const root = scratch;
        const readOnlyStore = {
          currentReleases: () => mapping.releases,
          installedReleases: () => mapping.releases,
          current: (id: string, variant?: string) =>
            mapping.releases.find(
              (item) => item.gameId === id && item.variantId === variant,
            ),
          resolveModule: (id: string) =>
            id === release.releaseId ? { release, root } : undefined,
        };
        registry = createGameRegistry(false, readOnlyStore);
      }
    } else if (config.gamesDir && inspected.bindings.length) {
      scratch = mkdtempSync(join(tmpdir(), 'tablemax-development-preflight-'));
      const store = new PackageStore({
        root: developmentScratch(scratch),
        development: true,
        publicKey: PROJECT_GAME_PUBLIC_KEY,
        protectedReleaseIds: () => [],
      });
      store.loadDevelopment(source);
      for (const binding of inspected.bindings)
        matchRelease(binding, store.currentReleases());
      registry = createGameRegistry(false, store);
    }
    if (!config.gamesDir) {
      registry = game instanceof GameRegistry ? game : undefined;
      if (!game && inspected.bindings.length)
        registry = createGameRegistry(false);
      // A source/fixture service has no signed package store. Its current code
      // identity and exact loaded rules, strategy, variant and reference bind saves.
      for (const binding of inspected.bindings) {
        const loaded =
          game && !(game instanceof GameRegistry)
            ? game
            : await registry!.load(
                binding.manifest!.id,
                binding.variantId,
                binding.releaseRef,
              );
        matchBinding(binding, loaded);
      }
    }
    if (inspected.current) {
      const save = inspected.current;
      const loaded =
        game && !(game instanceof GameRegistry)
          ? game
          : save.manifest
            ? await (game instanceof GameRegistry ? game : registry)!.loadSaved(
                save,
              )
            : undefined;
      if (save.manifest && loaded) matchBinding(save, loaded);
      const memory: SaveRepository = {
        load: () => structuredClone(save),
        save: () => undefined,
        getAvatar: (id) => inspected.avatars.get(id) ?? null,
      };
      // Reuse the same semantic validation, credential/clock/model and game-state
      // checks as live restoration, but persist any restart transition only in memory.
      new RoomCoordinator(
        loaded?.rules ?? null,
        loaded?.bot ?? null,
        memory,
        undefined,
        config.playMode,
        registry,
        save,
        loaded?.variantId,
        loaded?.releaseRef,
        undefined,
        new LocalBotModels(config.dataDir),
      );
    }
  } catch (error) {
    if (error instanceof DataCompatibilityError) throw error;
    const message = error instanceof Error ? error.message : '';
    throw new DataCompatibilityError(
      /damaged|invalid-state|malformed/.test(message)
        ? 'damaged-save-database'
        : 'data-release-mismatch',
      error,
    );
  } finally {
    if (
      scratch &&
      dirname(resolve(scratch)) === resolve(tmpdir()) &&
      /^tablemax-(?:release|development)-preflight-/.test(basename(scratch))
    )
      rmSync(scratch, { recursive: true, force: true });
  }
  return { identity, inspected, development };
}
