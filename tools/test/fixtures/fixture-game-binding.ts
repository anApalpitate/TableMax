import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { GameRules, BotStrategy } from '../../../packages/game-sdk/src';
import type { DataIdentity } from '../../../packages/protocol/src';
import type { Save } from '../../../packages/platform-core/src/model';

/** A current game actually selected and saved by the target desktop probe. */
export interface DesktopFixtureGameBinding {
  dataIdentity: DataIdentity;
  manifest: NonNullable<Save['manifest']>;
  variantId?: string;
  releaseRef: string;
  moduleRoot: string;
  rulesEntry: string;
  botEntry: string;
  strategyVersion: string;
}

/** Source-only rule tests can omit the binding. Desktop tests use the exact
 * rules and strategy the target program materialized in its isolated game cache. */
export function fixtureRuntime<R extends GameRules, B extends BotStrategy>(
  sourceRules: R,
  sourceBot: B,
  variantId: string | undefined,
  binding?: DesktopFixtureGameBinding,
) {
  if (!binding)
    return {
      rules: sourceRules,
      bot: sourceBot,
      dataIdentity: undefined,
      variantId,
      releaseRef: undefined,
    };
  if (
    binding.variantId !== variantId ||
    !/^[a-f0-9]{64}$/.test(binding.releaseRef) ||
    binding.manifest.id !== sourceRules.manifest.id ||
    binding.manifest.gameVersion !== sourceRules.manifest.gameVersion ||
    binding.manifest.rulesVersion !== sourceRules.manifest.rulesVersion ||
    binding.manifest.stateVersion !== sourceRules.manifest.stateVersion ||
    binding.strategyVersion !== sourceBot.version
  )
    throw new Error(
      'Fixture source contract differs from the selected target desktop release',
    );
  const require = createRequire(join(binding.moduleRoot, 'fixture-loader.cjs'));
  const ruleModule = require('./' + binding.rulesEntry) as {
    rules?: R;
    rulesByVariant?: Record<string, R>;
  };
  const botModule = require('./' + binding.botEntry) as {
    bot?: B;
    botsByVariant?: Record<string, B>;
  };
  const rules =
    variantId === undefined
      ? ruleModule.rules
      : ruleModule.rulesByVariant?.[variantId];
  const bot =
    variantId === undefined
      ? botModule.bot
      : botModule.botsByVariant?.[variantId];
  if (
    !rules ||
    !bot ||
    rules.manifest.id !== binding.manifest.id ||
    rules.manifest.gameVersion !== binding.manifest.gameVersion ||
    rules.manifest.rulesVersion !== binding.manifest.rulesVersion ||
    rules.manifest.stateVersion !== binding.manifest.stateVersion ||
    bot.version !== binding.strategyVersion ||
    bot.rulesVersion !== binding.manifest.rulesVersion
  )
    throw new Error(
      'Selected target desktop module differs from its observed saved binding',
    );
  return {
    rules,
    bot,
    dataIdentity: binding.dataIdentity,
    variantId,
    releaseRef: binding.releaseRef,
  };
}
