import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import baseline from './compatibility-fixtures.json';
import abilityPolicy from './ability-policy-fixtures.json';
import research from './research.json';
import eventsResearch from './events-research.json';
import {
  eventsResearchDefinitions,
  legacyResearchDefinitions,
  researchDefinitions,
} from './research-data';
import {
  cardDefinitions,
  deckProfiles,
  eventsCardDefinitions,
  eventsDeckProfiles,
} from './card-data';
import { validateResearch } from './validation';
import { compatibilityFixture } from './compatibility-fixture';
import { tasksForProfile, type RulesProfile } from '../research';
import type { ResearchDefinition } from './types';

const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
const mechanics = ({ id, reward, pool, condition }: ResearchDefinition) => ({
  id,
  reward,
  pool,
  condition,
});
const modernMechanics = (definition: ResearchDefinition) => ({
  ...mechanics(definition),
  rewardEffects: definition.rewardEffects,
  failurePenalty: definition.failurePenalty,
  successVictory: definition.successVictory,
  failureVictory: definition.failureVictory,
});
const profiles = [
  {
    id: 'legacy',
    definitions: legacyResearchDefinitions,
    cards: cardDefinitions,
  },
  {
    id: 'research-buffer-v2',
    definitions: researchDefinitions,
    cards: cardDefinitions,
  },
  {
    id: 'events-research-v3',
    definitions: eventsResearchDefinitions,
    cards: eventsCardDefinitions,
  },
] satisfies {
  id: RulesProfile;
  definitions: ResearchDefinition[];
  cards: typeof cardDefinitions;
}[];

describe('Pokémon research flavor stays separate from mechanics and saved data', () => {
  it('retains historical and current profile IDs, order, pools, rewards and complete condition parameters', () => {
    // The October 6 fixture belongs to the pre-redesign research rules.
    // Verify its original mechanics hash without applying it to the later rules.
    expect(hash(legacyResearchDefinitions.map(mechanics))).toBe(
      baseline.researchMechanicsSha256,
    );
    const historicalIds = baseline.researchDisplay.map(({ id }) => id);
    expect(legacyResearchDefinitions.map(({ id }) => id)).toEqual(
      historicalIds,
    );

    // Full reward and condition projections of the reviewed source JSON at
    // 62e2cbb294dd834de188840a044529af167470f9 (research.json) and
    // bf2e41280adba0ad84bc7bab9f9c84d9de22c834 (events-research.json), respectively.
    expect(hash(researchDefinitions.map(modernMechanics))).toBe(
      '78942deb628c15975a6816e732848fd300a0d0ca5b43ea71662f854756ee8f19',
    );
    expect(researchDefinitions.map(({ id }) => id)).toEqual(historicalIds);
    expect(hash(eventsResearchDefinitions.map(modernMechanics))).toBe(
      '195942a8b6a0ddc3843b3b604c7aa4b360d83a9957101073da6b297285568047',
    );
    expect(eventsResearchDefinitions.map(({ id }) => id)).toEqual([
      'R01',
      'R02',
      'R03',
      'R05',
      'R06',
      'R08',
      'R11',
      'R13',
      'R14',
      'R15',
      'R16',
      'R17',
      'R18',
      'R19',
      'R22',
      'R23',
      'R24',
    ]);
  });

  it('uses known local characters and keeps presentation out of every public task profile', () => {
    for (const profile of profiles) {
      const known = new Set(profile.cards.map(({ categoryId }) => categoryId));
      const tasks = tasksForProfile(profile.id);
      expect(tasks.map(({ id }) => id)).toEqual(
        profile.definitions.map(({ id }) => id),
      );
      for (const definition of profile.definitions) {
        expect(definition.presentation.flavor.trim()).not.toBe('');
        expect(definition.presentation.subjects.length).toBeGreaterThanOrEqual(
          1,
        );
        expect(definition.presentation.subjects.length).toBeLessThanOrEqual(3);
        expect(
          definition.presentation.subjects.every((id) => known.has(id)),
        ).toBe(true);
        const projected = tasks.find(({ id }) => id === definition.id)!;
        const {
          id,
          name,
          description,
          reward,
          pool,
          rewardText,
          riskText,
          rewardEffects,
          failurePenalty,
          successVictory,
          failureVictory,
        } = definition;
        // Keep an exact allowlist. Expanded profiles add game-relevant rewards,
        // risks and victory policy, but neither profile exposes presentation.
        expect(projected).toStrictEqual(
          profile.id === 'legacy'
            ? { id, name, description, reward, pool }
            : {
                id,
                name,
                description,
                reward,
                pool,
                rewardText,
                riskText,
                rewardEffects,
                failurePenalty,
                successVictory,
                failureVictory,
              },
        );
      }
    }
  });

  it('rejects missing themes, unknown character references and excessive subjects', () => {
    for (const [document, cards, deck] of [
      [
        research,
        cardDefinitions,
        deckProfiles.find(({ id }) => id === 'small')!,
      ],
      [eventsResearch, eventsCardDefinitions, eventsDeckProfiles[0]!],
    ] as const) {
      for (const mutate of [
        (value: typeof document) => {
          value.tasks[0]!.presentation.flavor = '';
        },
        (value: typeof document) => {
          value.tasks[0]!.presentation.subjects = ['ordinary-unknown'];
        },
        (value: typeof document) => {
          value.tasks[0]!.presentation.subjects = [];
        },
        (value: typeof document) => {
          value.tasks[0]!.presentation.subjects = Array(4).fill('ordinary-4');
        },
      ]) {
        const invalid = structuredClone(document);
        mutate(invalid);
        expect(() => validateResearch(invalid, cards, deck)).toThrow();
      }
    }
  });

  it('preserves the approved ability-policy trajectory hash and restores all profile display strings', () => {
    // The earlier 03b74301 trajectory remains a historical fixture; the
    // instance-active abilities and deck-only Lucario policy changed gameplay
    // on October 7 (ability-policy-fixtures.json). Current test-only legacy
    // simulation is bound to that approved trajectory, not to the older rules.
    expect(abilityPolicy.historicalBaseline).toBe(
      'compatibility-fixtures.json',
    );
    expect(abilityPolicy.researchDisplay).toEqual(baseline.researchDisplay);
    const before = profiles.map(({ id }) =>
      structuredClone(tasksForProfile(id)),
    );
    const expected = abilityPolicy.results[0]!;
    expect(
      compatibilityFixture(
        expected.seats,
        expected.seed,
        baseline.researchDisplay,
      ),
    ).toEqual(expected);
    expect(profiles.map(({ id }) => tasksForProfile(id))).toEqual(before);
    expect(tasksForProfile('legacy')[0]!.name).toBe('杰尼龟排排站');
    expect(tasksForProfile('research-buffer-v2')[0]!.name).toBe('杰尼龟排排站');
    expect(tasksForProfile('events-research-v3')[0]!.name).toBe(
      '对战高塔挑战计划',
    );
  });

  it('restores every profile presentation even when legacy comparison cannot run', () => {
    const before = profiles.map(({ id }) =>
      structuredClone(tasksForProfile(id)),
    );
    expect(() =>
      compatibilityFixture(2, 701, baseline.researchDisplay.slice(1)),
    ).toThrow();
    expect(profiles.map(({ id }) => tasksForProfile(id))).toEqual(before);
    expect(() =>
      compatibilityFixture(7, 701, baseline.researchDisplay),
    ).toThrow('Invalid expansion seats');
    expect(profiles.map(({ id }) => tasksForProfile(id))).toEqual(before);
  });
});
