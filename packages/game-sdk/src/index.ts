export type { ModuleManifest } from './module-manifest';
export {
  applyCandidateRating,
  candidateRatingAlternative,
  readCandidateRating,
} from './candidate-rating';
export {
  boundedAmountChoices,
  policyScores,
  type ActorWeights,
} from './actor-scores';
export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export interface GameManifest {
  id: string;
  name: string;
  gameVersion: string;
  rulesVersion: string;
  sdkVersion: 1;
  stateVersion: number;
  players: { min: number; max: number };
  assetNamespace: string;
  decisionTimer?: boolean;
}

/** Safe non-player projection, including administrators; not a UI screen role. */
export type Viewer = { role: 'public' } | { role: 'player'; seatId: string };
// Authorization is platform-owned; a host gets no extra game information.
export interface RuleContext {
  seats: readonly string[];
  random: { next(): number }; // Platform owns the serializable generator state.
  setup?: JsonValue;
}

export function shuffleInPlace<T>(
  items: T[],
  random: RuleContext['random'],
): T[] {
  for (let index = items.length - 1; index > 0; index--) {
    const roll = random.next();
    if (!Number.isFinite(roll) || roll < 0 || roll >= 1)
      throw new Error('随机源无效。');
    const other = Math.floor(roll * (index + 1));
    [items[index], items[other]] = [items[other]!, items[index]!];
  }
  return items;
}

export function shuffled<T>(
  items: readonly T[],
  random: RuleContext['random'],
): T[] {
  return shuffleInPlace([...items], random);
}

export interface DecisionBoundary {
  label: string;
  revealedInformation: boolean;
  roundNumber?: number;
}

export interface PendingDecision {
  id: string;
  seatId: string;
  // Only decisions whose actions commute with the other members of this group.
  concurrencyGroup?: string;
}
export type PublicAction = {
  actor: string | null;
  // Each game interprets its own verbs; the platform only transports safe data.
  verb: string;
  cardCategory: string | null;
  ability: string | null;
  source?: 'deck' | 'discard';
  targets: { seat: string; slots: number[] }[];
};
export interface PublicEvent {
  kind: string;
  text: string;
  action?: PublicAction;
}

export interface GameRules<
  State extends JsonValue = JsonValue,
  Action extends JsonValue = JsonValue,
  View extends JsonValue = JsonValue,
> {
  manifest: GameManifest;
  /** Public, game-owned options selected before a new match starts. */
  setup?: {
    defaults: JsonValue;
    validate(input: unknown): JsonValue;
    fromState?(state: State): JsonValue;
  };
  /** A saved decision may expose an action before its reaction grace expires. */
  actionTiming?(
    state: State,
    action: Action,
    seatId: string,
  ): { key: string; delayMs: number } | null;
  /** Saved server-owned deadline; clients cannot submit its action. Rules stay
   * deterministic and never read wall time. A new phase must use a new key. */
  automaticAction?(
    state: State,
  ): { key: string; delayMs: number; action: Action } | null;
  applyAutomatic?(
    state: State,
    action: Action,
    context: RuleContext,
  ): { state: State; decision: DecisionBoundary; events?: PublicEvent[] };
  initialize(context: RuleContext): State;
  validateState(input: unknown, seats: readonly string[]): State;
  decisions(state: State): readonly PendingDecision[];
  botTiming?(
    state: State,
    seatId: string,
    difficulty: BotDifficulty,
  ): { key: string; minMs: number; maxMs: number } | null;
  ended(state: State): boolean;
  validateAction(input: unknown): Action;
  /** Authoritative validation for complete actions that cannot be enumerated.
   * legalActions remains a bounded set of suggestions; old modules retain exact
   * list membership validation when this extension is absent.
   */
  isLegalAction?(state: State, action: Action, seatId: string): boolean;
  legalActions(state: State, seatId: string): readonly Action[];
  lifecyclePermission?(state: State, action: Action): 'host' | 'control';
  lifecycleActions(state: State): readonly Action[];
  applyLifecycle(
    state: State,
    action: Action,
    context: RuleContext,
  ): { state: State; decision: DecisionBoundary; events?: PublicEvent[] };
  apply(
    state: State,
    action: Action,
    seatId: string,
    context: RuleContext,
  ): {
    state: State;
    decision: DecisionBoundary;
    events?: PublicEvent[];
  };
  project(state: State, viewer: Viewer): View;
}

export type BotStrength = 'default' | 'doubao' | 'juewu';
/** Mischief is a separate play style exposed by games that implement it. */
export type BotDifficulty = BotStrength | 'mischief';

export interface BotStrategy {
  id: string;
  version: string;
  gameId: string;
  rulesVersion: string;
  difficulties?: readonly BotDifficulty[];
  /** Refines selectable levels for a new match. Default remains available. */
  supportsDifficulty?(
    difficulty: BotDifficulty,
    seatCount: number,
    setup: JsonValue | undefined,
  ): boolean;
  /** Action types that need no presentation/thinking wait when they are the
   * only authorized choices. Strategy execution and authoritative saving still
   * apply; this declaration never acts for a human seat.
   */
  immediateActions?: readonly string[];
  /** No preparation timer in test mode; execution and saving still apply. */
  testImmediateActions?: readonly string[];
  /** Opt in only for commuting decisions with a rules concurrencyGroup. */
  concurrentActions?: readonly string[];
  /** Optional, data-only model accepted by this exact strategy release. */
  model?: {
    difficulties: readonly BotDifficulty[];
    /** Required canonical JSON SHA-256 for these levels in new and saved matches. */
    requiredDigest?: string;
    /** Applies at the start of a new match. Existing model pins stay immutable. */
    supportsMatch?(seatCount: number, setup: JsonValue | undefined): boolean;
    validate(input: unknown): JsonValue;
  };
  validateMemory(input: unknown): JsonValue;
  /** Pure, authorized observation committed atomically with a successful action. */
  observe?(input: {
    view: JsonValue;
    memory: JsonValue;
    seatId: string;
    difficulty: BotDifficulty;
  }): JsonValue;
  decide(input: {
    view: JsonValue;
    actions: readonly JsonValue[];
    decision: PendingDecision;
    memory: JsonValue;
    difficulty?: BotDifficulty;
    model?: JsonValue;
    random: { next(): number };
    signal: AbortSignal;
  }): Promise<{ action: JsonValue; memory: JsonValue }>;
}
