import { RoomCoordinator } from '../../../packages/platform-core/src/room';
import type { Command } from '../../../packages/protocol/src';
import { SqliteSaveRepository } from '../../../apps/server/src/save-repository';
import {
  rules as sourceRules,
  bot as sourceBot,
} from '../../../games/pokemon-encounters';
import type { State } from '../../../games/pokemon-encounters/rules/state';
import fixtures from '../../../docs/games/pokemon-encounters/scenarios.json';
import {
  fixtureRuntime,
  type DesktopFixtureGameBinding,
} from './fixture-game-binding';

// Verification-only saved scenarios, consumed by the unmodified production rules.
// No scene selector or full-state endpoint is included in the shipped service.
export async function prepare(
  id: string,
  dataDir: string,
  seed?: number,
  count = 2,
  binding?: DesktopFixtureGameBinding,
) {
  const { rules, bot, dataIdentity, variantId, releaseRef } = fixtureRuntime(
    sourceRules,
    sourceBot,
    'original',
    binding,
  );
  const f = fixtures.scenarios.find((entry) => entry.id === id)?.fixture;
  const sixPlayerMew = id === 'L6-mew';
  if (!f && id !== 'layout' && !sixPlayerMew)
    throw new Error(`Unknown fixture: ${id}`);
  const original = f
    ? Object.keys(f.boards)
    : Array.from({ length: sixPlayerMew ? 6 : count }, (_, i) => String(i));
  const game = {
    ...rules,
    initialize({ seats }: { seats: readonly string[] }) {
      const map = (seat: string) => seats[original.indexOf(seat)]!;
      const base = rules.initialize({
        seats,
        random: { next: () => (sixPlayerMew ? 0 : 0.5) },
      }) as State;
      if (sixPlayerMew) {
        // Exchange existing locations so the complete unique deck is preserved.
        // Six legal initial flips and a legal draw will enter Mew's decision.
        const mew = 'special-mew#01';
        const top = base.deck.length - 1;
        const outgoing = base.deck[top];
        if (!outgoing) throw new Error('Six-player Mew fixture needs a deck');
        const deckIndex = base.deck.indexOf(mew);
        if (deckIndex >= 0) base.deck[deckIndex] = outgoing;
        else {
          const slot = Object.values(base.boards)
            .flat()
            .find((entry) => entry.instanceId === mew);
          if (!slot)
            throw new Error('Mew instance missing from initialized game');
          slot.instanceId = outgoing;
        }
        base.deck[top] = mew;
        return rules.validateState(base, seats);
      }
      if (!f) return base;
      return {
        ...base,
        boards: Object.fromEntries(
          original.map((seat) => [
            map(seat),
            structuredClone(f.boards[seat as keyof typeof f.boards]!),
          ]),
        ),
        turnSeat: map(f.turnSeat),
        deck: [...f.deckBottomToTop],
        discard: [...f.discardBottomToTop],
        held: f.held,
        phase:
          f.phase === 'initial' ? 'initial-flip' : (f.phase as State['phase']),
        initialDone: f.phase === 'initial' ? [] : [...seats],
      };
    },
  };
  const repository = new SqliteSaveRepository(dataDir, dataIdentity),
    room = new RoomCoordinator(
      game,
      bot,
      repository,
      undefined,
      undefined,
      undefined,
      undefined,
      variantId,
      releaseRef,
    );
  const players = [];
  const command = (token: string, command: Command['command']) => {
    const view = room.view(token);
    return room.command(token, {
      actionId: crypto.randomUUID(),
      instanceId: view.instanceId,
      branch: view.branch,
      revision: view.revision,
      command,
    });
  };
  for (let i = 0; i < original.length; i++) {
    const player = await room.join(
      id === 'layout' && i === 0 ? '宝可梦场景玩家甲' : `场景玩家 ${i + 1}`,
    );
    players.push(player);
    const result = await command(player.token, { type: 'ready', ready: true });
    if (!result.ok) throw new Error(result.reason);
  }
  const result = await command(room.hostToken, { type: 'start' });
  if (!result.ok) throw new Error(result.reason);
  if (seed !== undefined) {
    const saved =
      repository.load() as import('../../../packages/platform-core/src/model').Save;
    saved.snapshot!.random = seed;
    saved.revision++;
    repository.save(saved);
  }
  repository.close();
  return players;
}
