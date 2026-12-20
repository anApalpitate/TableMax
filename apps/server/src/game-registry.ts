import { GameRegistry } from '@tablemax/platform-core';
import {
  availableModules,
  installedModules,
  loadInstalledModule,
} from './module-loader';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import {
  compatibleModule,
  releaseCompatible,
} from '../../../packages/game-sdk/src/compatibility.mjs';
import type { PackageStore } from './game-packages/store';
import type { GameRules, BotStrategy } from '@tablemax/game-sdk';
import type { Save } from '@tablemax/platform-core';
import {
  currentCatalogModules,
  retiredVariantPolicies,
} from './game-variant-policy';
import type {
  GameCatalogEntry,
  ModuleManifest,
} from '@tablemax/game-sdk/module-manifest';
const isRuntimeModule = (
  item: GameCatalogEntry | ModuleManifest,
): item is ModuleManifest => 'entries' in item && 'compatibility' in item;
export function createGameRegistry(
  includeTemplate = false,
  store?: Pick<PackageStore, 'installedReleases' | 'current' | 'resolveModule'>,
) {
  const seed = store ? availableModules() : installedModules();
  const policies = retiredVariantPolicies(seed);
  const current = currentCatalogModules(seed, policies);
  return new GameRegistry(
    current
      .filter((item) => includeTemplate || !item.internal)
      .map((item) => {
        const defaultVariantId = item.defaultVariantId;
        const load = async (
          variantId?: string,
          releaseRef?: string,
          saved?: Save,
        ) => {
          if (
            saved &&
            store &&
            (!saved.releaseRef ||
              (releaseRef && releaseRef !== saved.releaseRef))
          )
            throw new Error('missing-game-release');
          const ref = saved
            ? saved.releaseRef
            : (releaseRef ?? store?.current(item.id, variantId)?.releaseId);
          const installed = ref ? store?.resolveModule(ref) : undefined;
          if (store && !installed) throw new Error('missing-game-release');
          if (
            installed &&
            (!releaseCompatible(installed.release) ||
              installed.release.gameId !== item.id ||
              installed.release.variantId !== variantId)
          )
            throw new Error('incompatible-game-variant');
          if (store && ref !== store.current(item.id, variantId)?.releaseId)
            throw new Error('incompatible-game-release');
          const descriptor = installed?.release.module ?? item;
          if (!isRuntimeModule(descriptor))
            throw new Error('missing-game-release');
          const module = installed
            ? {
                ...createRequire(join(installed.root, 'loader.cjs'))(
                  './' + descriptor.entries.rules,
                ),
                ...createRequire(join(installed.root, 'loader.cjs'))(
                  './' + descriptor.entries.bot,
                ),
              }
            : {
                ...(await loadInstalledModule(item.id, 'rules')),
                ...(await loadInstalledModule(item.id, 'bot')),
              };
          const exports = module as unknown as {
            rulesByVariant?: Record<string, GameRules>;
            botsByVariant?: Record<string, BotStrategy>;
          };
          const selected =
            variantId === undefined
              ? module
              : {
                  rules: exports.rulesByVariant?.[variantId],
                  bot: exports.botsByVariant?.[variantId],
                };
          if (!selected.rules || !selected.bot)
            throw new Error('incompatible-game-variant');
          const expected =
            variantId === undefined
              ? descriptor.compatibility
              : descriptor.variants?.find((v) => v.id === variantId)
                  ?.compatibility;
          const actual = selected.rules.manifest;
          if (
            !expected ||
            !compatibleModule(expected) ||
            !compatibleModule(descriptor.compatibility)
          )
            throw new Error('incompatible-game-variant');
          if (saved && item.variants?.length && variantId === undefined)
            throw new Error('incompatible-game-variant');
          if (
            actual.id !== item.id ||
            actual.players.min !== descriptor.catalog.min ||
            actual.players.max !== descriptor.catalog.max ||
            actual.rulesVersion !== expected.rulesVersion ||
            actual.stateVersion !== expected.stateVersion ||
            actual.sdkVersion !== expected.sdk ||
            actual.gameVersion !== expected.gameVersion ||
            selected.bot.version !== expected.strategyVersion ||
            selected.bot.rulesVersion !== actual.rulesVersion
          )
            throw new Error('incompatible-game-module');
          return {
            rules: selected.rules,
            bot: selected.bot,
            ...(variantId ? { variantId } : {}),
            ...(ref ? { releaseRef: ref } : {}),
          };
        };
        return {
          catalog: {
            ...item.catalog,
            ...(defaultVariantId === undefined
              ? {}
              : {
                  defaultVariantId,
                  variants: (item.variants ?? []).map(
                    ({ id, name, description }) => ({ id, name, description }),
                  ),
                }),
          },
          load,
          loadSaved: (save: Save, ref?: string) =>
            load(save.variantId, ref, save),
        };
      }),
  );
}
