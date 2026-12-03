import type {
  BotStrategy,
  GameRules,
  JsonValue,
  PublicEvent,
} from '@tablemax/game-sdk';
import {
  AVATAR_PRESETS,
  AvatarIdSchema,
  CommandSchema,
  DEFAULT_COUNTDOWN_SECONDS,
  normalizePlayerName,
  playerNameError,
  type AvatarId,
  type Command,
  type CommandReply,
  type CommandStatus,
  type PlayMode,
  type RoomFeedback,
  type RoomView,
  type SyncHint,
} from '@tablemax/protocol';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import {
  actionDelayRemaining,
  remainingActionClock,
  synchronizeActionClocks,
} from './action-timing';
import {
  automaticDescriptor,
  synchronizeAutomaticClock,
} from './automatic-timing';
import { synchronizeDecisionClocks } from './countdown';
import {
  createTransfer,
  decideTransfer,
  pendingTransfers,
  transferForKey,
  transferState,
} from './device-transfer';
import { Rejection, requireThat } from './errors';
import { allowsGameAction } from './game-actions';
import { GameRegistry, type LoadedGame } from './game-registry';
import type { BotData, Save, SaveExtras, SaveRepository } from './model';
import {
  botModelBinding,
  botOptionsForNewMatch,
  resolveBotModel,
  type BotModelProvider,
} from './bot-model';
import { RandomSource } from './random';
import { RoomOperations, type RoomShutdownStatus } from './room-operations';
import { controlsRoom, projectRoomView } from './room-projection';
import { copySave } from './save-draft';
import type {
  BotLearningStore,
  LearningEvent,
  LearningPosition,
} from './bot-learning';
import { validateSave } from './save-validation';
import { openCredential, sealCredential } from './session-receipts';

export const token = () => randomBytes(32).toString('hex');
export const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
export type Identity =
  { role: 'public' } | { role: 'host' } | { role: 'player'; seatId: string };
type AvatarImage = { id: AvatarId; png: Uint8Array };
export type { RoomShutdownStatus } from './room-operations';
type TrackedCommand = {
  fingerprint: string;
  promise: Promise<CommandReply>;
};
type RejectedCommand = {
  fingerprint: string;
  reply: CommandReply;
  expiresAt: number;
};
const instanceChangingCommands = new Set<Command['command']['type']>([
  'end',
  'new-room',
  'replay',
  'select-game',
  'select-variant',
  'remove-seat',
]);

export class RoomCoordinator {
  private data: Save;
  private operations = new RoomOperations();
  private listeners = new Set<
    (feedback?: RoomFeedback, savedAt?: number) => void
  >();
  private transientBotError: string | null = null;
  private processingCommands = new Map<string, TrackedCommand>();
  private rejectedCommands = new Map<string, RejectedCommand>();
  readonly hostToken: string;
  private game: LoadedGame | null;
  private learning?: BotLearningStore;
  private registry: GameRegistry;
  restored = false;
  missingRelease: string | null = null;
  private restorationReason: string | null = null;
  constructor(
    rules: GameRules | null,
    strategy: BotStrategy | null,
    private repository: SaveRepository,
    hostToken = token(),
    initialPlayMode?: PlayMode,
    registry?: GameRegistry,
    loadedSave?: unknown,
    loadedVariantId?: string,
    loadedReleaseRef?: string,
    repairSave?: Save,
    private readonly botModels?: BotModelProvider,
  ) {
    this.hostToken = hostToken;
    requireThat(
      (!rules && !strategy) ||
        (rules &&
          strategy &&
          strategy.gameId === rules.manifest.id &&
          strategy.rulesVersion === rules.manifest.rulesVersion),
      'incompatible-strategy',
    );
    this.game =
      rules && strategy
        ? {
            rules,
            bot: strategy,
            ...(loadedReleaseRef === undefined
              ? {}
              : { releaseRef: loadedReleaseRef }),
            ...(loadedVariantId === undefined
              ? {}
              : { variantId: loadedVariantId }),
          }
        : null;
    const game = this.game;
    this.registry =
      registry ??
      new GameRegistry(
        game
          ? [
              {
                catalog: {
                  id: game.rules.manifest.id,
                  name: game.rules.manifest.name,
                  ...game.rules.manifest.players,
                  decisionTimer: game.rules.manifest.decisionTimer !== false,
                },
                load: async () => game,
              },
            ]
          : [],
      );
    if (repairSave) {
      requireThat(
        repairSave.formatVersion === 1 &&
          typeof repairSave.instanceId === 'string' &&
          Array.isArray(repairSave.seats) &&
          repairSave.seats.length <= 12 &&
          repairSave.seats.every(
            (s) =>
              typeof s.id === 'string' &&
              typeof s.name === 'string' &&
              (s.tokenHash === null || /^[0-9a-f]{64}$/.test(s.tokenHash)),
          ),
        'damaged-save',
      );
      this.data = structuredClone(repairSave);
      this.data.paused = true;
      this.missingRelease = repairSave.releaseRef ?? 'legacy';
      return;
    }
    const saved = loadedSave === undefined ? repository.load() : loadedSave;
    this.data =
      saved === null
        ? this.fresh()
        : validateSave(
            saved,
            rules,
            strategy,
            this.game?.variantId,
            this.game?.releaseRef,
          );
    this.checkSavedModels(this.data, game);
    for (const seat of this.data.seats) {
      if (!seat.avatarId?.startsWith('custom-')) continue;
      const png = repository.getAvatar?.(seat.avatarId);
      requireThat(
        png &&
          `custom-${createHash('sha256').update(png).digest('hex')}` ===
            seat.avatarId,
        'damaged-avatar-image',
      );
    }
    let persist =
      saved !== null &&
      (this.data.seats.some(
        (_, index) => (saved as Save).seats[index]!.avatarId === undefined,
      ) ||
        (saved as Save).countdownSeconds === undefined ||
        (saved as Save).decisionClocks === undefined ||
        ((saved as Save).variantId === undefined &&
          this.game?.variantId !== undefined) ||
        ((saved as Save).releaseRef === undefined &&
          this.game?.releaseRef !== undefined));
    // SQLite journal revisions are unique; migrate an old lobby exactly once.
    if (persist && this.data.status !== 'playing') this.data.revision++;
    if (initialPlayMode !== undefined) {
      requireThat(
        initialPlayMode === 'play' || initialPlayMode === 'test',
        'invalid-play-mode',
      );
      if (this.data.playMode !== initialPlayMode) {
        this.data.playMode = initialPlayMode;
        if (saved !== null) {
          this.data.revision++;
          persist = true;
        }
      }
    }
    if (saved !== null && this.data.status === 'playing') {
      this.restored = true;
      this.data.paused = true;
      this.data.revision++;
      // Invalidate intentions produced before the process stopped.
      this.data.branch++;
      persist = true;
    }
    if (persist) {
      synchronizeAutomaticClock(
        this.data,
        this.data,
        this.game?.rules ?? null,
        Date.now(),
        true,
      );
      synchronizeActionClocks(
        this.data,
        this.data,
        this.game?.rules ?? null,
        Date.now(),
        true,
      );
      synchronizeDecisionClocks(
        this.data,
        this.data,
        this.game?.rules ?? null,
        Date.now(),
        true,
      );
      this.updateWindows(this.data);
      repository.save(this.data);
    }
  }
  static async open(
    registry: GameRegistry,
    repository: SaveRepository,
    hostToken?: string,
    initialPlayMode?: PlayMode,
    initialGameId?: string,
    botModels?: BotModelProvider,
  ) {
    const saved = repository.load() as Save | null;
    try {
      const game = saved?.manifest
        ? await registry.loadSaved(saved)
        : saved === null && initialGameId
          ? await registry.load(initialGameId)
          : null;
      const room = new RoomCoordinator(
        game?.rules ?? null,
        game?.bot ?? null,
        repository,
        hostToken,
        initialPlayMode,
        registry,
        saved,
        game?.variantId,
        game?.releaseRef,
        undefined,
        botModels,
      );
      if (game) room.game = game;
      return room;
    } catch (error) {
      if (
        !saved?.manifest ||
        ![
          'missing-game-release',
          'uninstalled-game',
          'unknown-game',
          'ambiguous-legacy-release',
          'incompatible-save',
          'incompatible-game',
          'incompatible-game-module',
          'incompatible-game-variant',
          'incompatible-game-capabilities',
          'missing-bot-model',
          'incompatible-bot-model',
        ].includes(error instanceof Error ? error.message : '')
      )
        throw error;
      const room = new RoomCoordinator(
        null,
        null,
        repository,
        hostToken,
        initialPlayMode,
        registry,
        null,
        undefined,
        undefined,
        saved,
        botModels,
      );
      room.restorationReason =
        error instanceof Error ? error.message : 'missing-game-release';
      return room;
    }
  }

  /** Reopen the exact saved package after repair; never select a newer release. */
  async restoreMissingRelease() {
    if (!this.missingRelease || !this.data.manifest) return false;
    return this.enqueue(async () => {
      const game = await this.registry.loadSaved(this.data);
      const next = validateSave(
        this.repository.load(),
        game.rules,
        game.bot,
        game.variantId,
        game.releaseRef,
      );
      this.checkSavedModels(next, game);
      next.paused = true;
      next.revision++;
      next.branch++;
      synchronizeAutomaticClock(next, next, game.rules, Date.now(), true);
      synchronizeActionClocks(next, next, game.rules, Date.now(), true);
      synchronizeDecisionClocks(next, next, game.rules, Date.now(), true);
      this.persist(next);
      this.data = next;
      this.game = game;
      this.missingRelease = null;
      this.restorationReason = null;
      this.restored = true;
      this.listeners.forEach((listener) => listener());
      return true;
    });
  }
  private checkSavedModels(data: Save, game: LoadedGame | null) {
    const checked = new Set<string>();
    for (const bot of Object.values(data.snapshot?.bots ?? {})) {
      const key = JSON.stringify([bot.modelRef, bot.difficulty]);
      if (bot.modelRef === undefined || checked.has(key)) continue;
      resolveBotModel(this.botModels, game, bot);
      checked.add(key);
    }
  }
  botModelData(data: BotData) {
    return resolveBotModel(this.botModels, this.game, data);
  }
  get rules(): GameRules {
    requireThat(this.game, 'game-not-selected');
    return this.game.rules;
  }
  get strategy(): BotStrategy {
    requireThat(this.game, 'game-not-selected');
    return this.game.bot;
  }
  get playMode(): PlayMode {
    return this.data.playMode ?? 'play';
  }
  private fresh(game = this.game): Save {
    const manifest = game?.rules.manifest;
    return {
      formatVersion: 1,
      ...(game?.releaseRef === undefined
        ? {}
        : { releaseRef: game.releaseRef }),
      ...(game?.variantId === undefined ? {} : { variantId: game.variantId }),
      manifest: manifest
        ? {
            id: manifest.id,
            gameVersion: manifest.gameVersion,
            rulesVersion: manifest.rulesVersion,
            stateVersion: manifest.stateVersion,
          }
        : null,
      instanceId: randomUUID(),
      revision: 0,
      branch: 0,
      status: 'lobby',
      paused: false,
      joinOpen: true,
      playMode: 'play',
      countdownSeconds: DEFAULT_COUNTDOWN_SECONDS,
      decisionClocks: [],
      ...(game?.rules.setup
        ? { gameSetup: structuredClone(game.rules.setup.defaults) }
        : {}),
      seats: [],
      hostSeat: null,
      ownerSeatId: null,
      gameWindow: null,
      readyWindow: { floor: 0, seats: {} },
      snapshot: null,
      history: [],
      receipts: {},
      sessionReceipts: {},
      transferRequests: {},
      botError: null,
      endReason: null,
    };
  }
  private lobbyWithSeats(game = this.game): Save {
    const fresh = this.fresh(game);
    fresh.joinOpen =
      this.data.status === 'lobby'
        ? this.data.joinOpen
        : (this.data.joinOpenBeforeStart ?? true);
    const sameRelease =
      !!game &&
      game.rules.manifest.id === this.data.manifest?.id &&
      game.releaseRef === this.data.releaseRef &&
      game.variantId === this.data.variantId;
    const setup =
      this.data.nextGameSetup === undefined
        ? this.data.gameSetup
        : this.data.nextGameSetup;
    if (sameRelease && game?.rules.setup && setup !== undefined)
      fresh.gameSetup = game.rules.setup.validate(structuredClone(setup));
    fresh.playMode = this.data.playMode ?? 'play';
    fresh.countdownSeconds =
      (sameRelease ? this.data.nextCountdownSeconds : undefined) ??
      this.data.countdownSeconds ??
      DEFAULT_COUNTDOWN_SECONDS;
    fresh.seats = this.data.seats.map((seat) => ({
      ...seat,
      ready: seat.controller === 'bot',
    }));
    fresh.ownerSeatId = this.data.ownerSeatId ?? null;
    fresh.sessionReceipts = this.data.sessionReceipts ?? {};
    fresh.transferRequests = this.data.transferRequests ?? {};
    return fresh;
  }
  identity(credential?: string): Identity {
    if (!credential) return { role: 'public' };
    if (hash(credential) === hash(this.hostToken)) return { role: 'host' };
    const seat = this.data.seats.find(
      (s) => s.controller === 'human' && s.tokenHash === hash(credential),
    );
    requireThat(seat, 'invalid-identity');
    return { role: 'player', seatId: seat.id };
  }
  interactionContext() {
    return { instanceId: this.data.instanceId, branch: this.data.branch };
  }
  // Read only when transport viewSeq advances, never on unchanged probes.
  synchronizationState(): {
    instanceId: string;
    branch: number;
    syncHint: SyncHint;
    nextExpiryAt: number | null;
  } {
    const d = this.data;
    const active =
      d.status === 'playing' &&
      !d.paused &&
      d.snapshot !== null &&
      this.rules.decisions(d.snapshot.state).length > 0;
    const expirations = pendingTransfers(d).map((request) => request.expiresAt);
    return {
      ...this.interactionContext(),
      syncHint: active ? 'active' : 'idle',
      nextExpiryAt: expirations.length ? Math.min(...expirations) : null,
    };
  }
  subscribe(listener: (feedback?: RoomFeedback, savedAt?: number) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  notify(feedback?: RoomFeedback, savedAt?: number) {
    for (const listener of this.listeners) {
      try {
        listener(feedback, savedAt);
      } catch {
        /* Observer failure cannot undo a committed action or its ACK. */
      }
    }
  }
  private enqueue<T>(operation: () => T | Promise<T>): Promise<T> {
    return this.operations.enqueue(operation);
  }
  beginShutdown(): Promise<RoomShutdownStatus> {
    return this.operations.beginShutdown();
  }
  reserveUpdateShutdown(): Promise<boolean> {
    return this.operations.reserveUpdateShutdown(
      () => this.data.status === 'playing',
    );
  }
  private persist(value: Save, extras?: SaveExtras) {
    this.operations.persist(() => this.repository.save(value, extras));
  }
  private commit(
    next: Save,
    clearBotError = false,
    events: PublicEvent[] = [],
    game = this.game,
    extras?: SaveExtras,
  ) {
    requireThat(!this.missingRelease, 'missing-game-release');
    synchronizeAutomaticClock(next, this.data, game?.rules ?? null, Date.now());
    synchronizeActionClocks(next, this.data, game?.rules ?? null, Date.now());
    synchronizeDecisionClocks(next, this.data, game?.rules ?? null, Date.now());
    this.persist(next, extras);
    const savedAt = performance.now();
    this.data = next;
    this.game = game;
    if (clearBotError) this.transientBotError = null;
    this.notify(
      events.length
        ? {
            instanceId: next.instanceId,
            branch: next.branch,
            revision: next.revision,
            events,
          }
        : undefined,
      savedAt,
    );
  }
  private sessionResult(requestKey: string | undefined, fingerprint: string) {
    if (!requestKey) return null;
    requireThat(/^[0-9a-f]{64}$/.test(requestKey), 'invalid-message');
    const receipt = this.data.sessionReceipts?.[hash(requestKey)];
    if (!receipt) return null;
    requireThat(
      receipt.fingerprint === fingerprint,
      'session-request-conflict',
    );
    requireThat(receipt.expires > Date.now(), 'session-request-expired');
    const credential = openCredential(receipt.sealedCredential, requestKey);
    requireThat(
      this.data.seats.some(
        (s) => s.id === receipt.seatId && s.tokenHash === hash(credential),
      ),
      'session-request-revoked',
    );
    return { token: credential, duplicateName: receipt.duplicateName };
  }
  private rememberSession(
    next: Save,
    requestKey: string | undefined,
    fingerprint: string,
    seatId: string,
    credential: string,
    duplicateName = false,
  ) {
    if (!requestKey) return;
    next.sessionReceipts = Object.fromEntries(
      Object.entries(next.sessionReceipts ?? {}).filter(
        ([, r]) =>
          r.expires > Date.now() && next.seats.some((s) => s.id === r.seatId),
      ),
    );
    requireThat(
      Object.keys(next.sessionReceipts).length < 128,
      'session-request-limit',
    );
    next.sessionReceipts[hash(requestKey)] = {
      fingerprint,
      seatId,
      sealedCredential: sealCredential(credential, requestKey),
      duplicateName,
      expires: Date.now() + 24 * 60 * 60 * 1000,
    };
  }
  private availableAvatar(
    avatarId?: AvatarId,
    seatId?: string,
    image?: AvatarImage,
  ): AvatarId {
    const occupied = new Set(
      this.data.seats
        .filter((seat) => seat.id !== seatId)
        .map((seat) => seat.avatarId),
    );
    if (avatarId !== undefined) {
      requireThat(AvatarIdSchema.safeParse(avatarId).success, 'invalid-avatar');
      if (avatarId.startsWith('custom-')) {
        requireThat(
          image?.id === avatarId ||
            (this.data.seats.some(
              (seat) => seat.id === seatId && seat.avatarId === avatarId,
            ) &&
              this.repository.getAvatar?.(avatarId)),
          'invalid-avatar',
        );
        return avatarId;
      }
      requireThat(!occupied.has(avatarId), 'avatar-unavailable');
      return avatarId as AvatarId;
    }
    const preset = AVATAR_PRESETS.find((entry) => !occupied.has(entry.id));
    requireThat(preset, 'avatar-unavailable');
    return preset.id;
  }
  async join(
    name: string,
    requestKey?: string,
    avatarId?: AvatarId,
    image?: AvatarImage,
  ) {
    return this.enqueue(() => {
      requireThat(
        avatarId === undefined || AvatarIdSchema.safeParse(avatarId).success,
        'invalid-avatar',
      );
      const fingerprint = hash(
        avatarId === undefined
          ? `join:${name}`
          : JSON.stringify(['join', name, avatarId]),
      );
      const previous = this.sessionResult(requestKey, fingerprint);
      if (previous) return previous;
      requireThat(playerNameError(name) === null, 'invalid-name');
      requireThat(this.game, 'game-not-selected');
      requireThat(
        this.data.status === 'lobby' && this.data.joinOpen,
        'joining-closed',
      );
      requireThat(
        this.data.seats.length < this.rules.manifest.players.max,
        'room-full',
      );
      const credential = token();
      const next = copySave(this.data);
      const normalizedName = normalizePlayerName(name);
      const duplicateName = next.seats.some((s) => s.name === normalizedName);
      const seatId = randomUUID();
      const selectedAvatar = this.availableAvatar(avatarId, undefined, image);
      if (
        next.ownerSeatId == null &&
        !next.seats.some((seat) => seat.controller === 'human')
      )
        next.ownerSeatId = seatId;
      next.seats.push({
        id: seatId,
        name: normalizedName,
        avatarId: selectedAvatar,
        controller: 'human',
        ready: false,
        tokenHash: hash(credential),
      });
      this.rememberSession(
        next,
        requestKey,
        fingerprint,
        seatId,
        credential,
        duplicateName,
      );
      next.revision++;
      this.updateWindows(next);
      this.commit(
        next,
        false,
        [],
        this.game,
        image ? { avatars: [image] } : undefined,
      );
      return { token: credential, duplicateName };
    });
  }
  requestTransfer(seatId: string, requestKey: string) {
    return this.enqueue(() => {
      requireThat(/^[0-9a-f]{64}$/.test(requestKey), 'invalid-message');
      const previous = this.data.transferRequests?.[hash(requestKey)];
      if (previous) {
        requireThat(previous.seatId === seatId, 'session-request-conflict');
        return transferState(this.data, previous, requestKey);
      }
      const next = copySave(this.data);
      const request = createTransfer(next, seatId, requestKey);
      next.revision++;
      // Metadata does not close independent game/ready windows or reset clocks.
      this.commit(next);
      return transferState(next, request, requestKey);
    });
  }
  transferStatus(requestKey: string) {
    return transferState(
      this.data,
      transferForKey(this.data, requestKey),
      requestKey,
    );
  }
  cancelTransfer(requestKey: string) {
    return this.enqueue(() => {
      const current = this.transferStatus(requestKey);
      if (current.status !== 'pending') return current;
      const next = copySave(this.data);
      transferForKey(next, requestKey).status = 'cancelled';
      next.revision++;
      this.commit(next);
      return transferState(next, transferForKey(next, requestKey), requestKey);
    });
  }
  configureBotLearning(store: BotLearningStore) {
    this.learning = store;
  }
  private learningPosition(data: Save): LearningPosition | null {
    if (!data.manifest) return null;
    return {
      instanceId: data.instanceId,
      branch: data.branch,
      revision: data.revision,
      gameId: data.manifest.id,
      rulesVersion: data.manifest.rulesVersion,
      ...(data.releaseRef === undefined ? {} : { releaseRef: data.releaseRef }),
      ...(data.variantId === undefined ? {} : { variantId: data.variantId }),
    };
  }
  private recordLearning(
    before: Save,
    details?: {
      seat: string;
      action: JsonValue;
      decisionId: string;
      checkpointId: string;
    },
  ) {
    try {
      const position = this.learningPosition(before);
      if (
        !position ||
        !before.snapshot ||
        !this.learning?.wants(position.gameId)
      )
        return;
      let event: LearningEvent | undefined;
      if (details) {
        const policy = before.snapshot.bots[details.seat];
        const viewer = { role: 'player' as const, seatId: details.seat };
        const game = this.game;
        if (!game || !this.data.snapshot) return;
        event = {
          ...position,
          type: 'decision',
          beforeRevision: before.revision,
          revision: this.data.revision,
          seat: before.seats.findIndex(({ id }) => id === details.seat),
          decisionId: details.decisionId,
          checkpointId: details.checkpointId,
          source: policy ? 'bot' : 'player-command',
          observation: game.rules.project(
            structuredClone(before.snapshot.state),
            viewer,
          ),
          actions: game.rules.legalActions(
            structuredClone(before.snapshot.state),
            details.seat,
          ),
          action: details.action,
          ...(policy
            ? {
                policy: {
                  id: policy.id,
                  version: policy.version,
                  difficulty: policy.difficulty ?? 'default',
                  memory: structuredClone(policy.memory),
                  ...(policy.modelRef ? { modelRef: policy.modelRef } : {}),
                },
              }
            : {}),
          ...(this.data.endReason === '游戏完成'
            ? {
                result: game.rules.project(
                  structuredClone(this.data.snapshot.state),
                  { role: 'public' },
                ),
              }
            : {}),
        };
      } else if (
        before.status === 'playing' &&
        (before.instanceId !== this.data.instanceId ||
          ['管理员结束', '房主结束'].includes(this.data.endReason ?? ''))
      ) {
        event = {
          ...position,
          revision: before.revision + 1,
          type: 'abandoned',
        };
      } else if (
        before.branch !== this.data.branch &&
        before.instanceId === this.data.instanceId
      ) {
        const removed = before.history[this.data.history.length];
        if (removed)
          event = {
            ...position,
            type: 'rollback',
            previousBranch: before.branch,
            branch: this.data.branch,
            revision: this.data.revision,
            checkpointId: removed.id,
          };
      }
      if (event) this.learning.record(event);
    } catch {
      // Decision collection is supplementary and never changes a durable acknowledgement.
    }
  }

  view(credential?: string, online: ReadonlySet<string> = new Set()): RoomView {
    const identity = this.identity(credential);
    const projection = projectRoomView(this.data, identity, online, {
      game: this.game,
      catalog: this.registry.catalog(),
      restored: this.restored,
      missingRelease: this.missingRelease,
      restorationReason: this.restorationReason,
      transientBotError: this.transientBotError,
      botModels: this.botModels,
    });
    return identity.role === 'host' && this.learning
      ? { ...projection, botLearning: this.learning.status() }
      : projection;
  }
  private controls(identity: Identity) {
    return controlsRoom(this.data, identity);
  }
  private managesSeats(identity: Identity) {
    return this.controls(identity);
  }
  private acceptsRevision(identity: Identity, envelope: Command) {
    if (envelope.revision === this.data.revision) return true;
    if (envelope.revision > this.data.revision || identity.role !== 'player')
      return false;
    const command = envelope.command;
    if (command.type === 'ready' && this.data.status === 'lobby') {
      const window = this.data.readyWindow;
      return (
        !!window &&
        envelope.revision >= window.floor &&
        envelope.revision >= (window.seats[identity.seatId] ?? window.floor)
      );
    }
    if (
      command.type !== 'game' ||
      !this.data.snapshot ||
      this.data.paused ||
      this.data.status !== 'playing'
    )
      return false;
    const pending = this.rules
      .decisions(this.data.snapshot.state)
      .find(
        (decision) =>
          decision.seatId === identity.seatId &&
          decision.id === command.decisionId,
      );
    const window = this.data.gameWindow;
    return (
      !!window &&
      !!pending?.concurrencyGroup &&
      pending.concurrencyGroup === window.group &&
      envelope.revision >= window.floor
    );
  }
  private updateWindows(
    next: Save,
    command?: Command['command'],
    identity?: Identity,
    rules: GameRules | null = this.game?.rules ?? null,
  ) {
    const ready = command?.type === 'ready' && identity?.role === 'player';
    next.readyWindow =
      ready && this.data.readyWindow
        ? {
            floor: this.data.readyWindow.floor,
            seats: {
              ...this.data.readyWindow.seats,
              [identity.seatId]: next.revision,
            },
          }
        : { floor: next.revision, seats: {} };
    const group =
      next.snapshot && !next.paused && next.status === 'playing'
        ? rules?.decisions(next.snapshot.state)[0]?.concurrencyGroup
        : undefined;
    const submittedGroup =
      command?.type === 'game' &&
      identity?.role === 'player' &&
      this.data.snapshot
        ? this.rules
            .decisions(this.data.snapshot.state)
            .find(
              (decision) =>
                decision.seatId === identity.seatId &&
                decision.id === command.decisionId,
            )?.concurrencyGroup
        : undefined;
    next.gameWindow = group
      ? {
          group,
          floor:
            submittedGroup === group && this.data.gameWindow?.group === group
              ? this.data.gameWindow.floor
              : next.revision,
        }
      : null;
  }
  command(
    credential: string | undefined,
    input: unknown,
  ): Promise<CommandReply> {
    return this.trackCommand(credential, input);
  }
  uploadAvatar(
    credential: string,
    metadata: Omit<Command, 'command'>,
    image: AvatarImage,
  ): Promise<CommandReply> {
    return this.trackCommand(
      credential,
      { ...metadata, command: { type: 'set-avatar', avatarId: image.id } },
      image,
    );
  }
  private commandKeys(identity: Identity, envelope: Command) {
    requireThat(identity.role !== 'public', 'unauthorized');
    const principal = identity.role === 'host' ? 'host' : identity.seatId;
    const key = hash(`${principal}:${envelope.actionId}`);
    return {
      key,
      trackingKey: `${key}:${envelope.instanceId}:${envelope.branch}`,
      fingerprint: hash(JSON.stringify(envelope)),
    };
  }
  private commandFailure(error: unknown): Extract<CommandReply, { ok: false }> {
    return {
      ok: false,
      reason:
        error instanceof Rejection ? error.message : 'save-or-action-failed',
    };
  }
  private pruneRejectedCommands() {
    const now = Date.now();
    for (const [key, result] of this.rejectedCommands)
      if (result.expiresAt <= now) this.rejectedCommands.delete(key);
  }
  private trackCommand(
    credential: string | undefined,
    input: unknown,
    image?: AvatarImage,
  ): Promise<CommandReply> {
    try {
      requireThat(!this.operations.closing, 'service-closing');
      const parsed = CommandSchema.safeParse(input);
      requireThat(parsed.success, 'invalid-message');
      const envelope = parsed.data;
      const identity = this.identity(credential);
      if (image) requireThat(identity.role === 'player', 'unauthorized');
      const { trackingKey, fingerprint } = this.commandKeys(identity, envelope);
      const existing = this.processingCommands.get(trackingKey);
      if (existing) {
        requireThat(existing.fingerprint === fingerprint, 'action-id-conflict');
        return existing.promise;
      }
      const promise = this.enqueue(async () => {
        try {
          // An approval/removal queued before this intent may revoke its owner.
          const currentIdentity = this.identity(credential);
          if (image)
            requireThat(currentIdentity.role === 'player', 'unauthorized');
          return await this.execute(
            currentIdentity,
            envelope,
            undefined,
            image,
          );
        } catch (error) {
          return this.commandFailure(error);
        }
      }).then((reply) => {
        if (this.processingCommands.get(trackingKey) === tracked)
          this.processingCommands.delete(trackingKey);
        this.pruneRejectedCommands();
        if (!reply.ok) {
          this.rejectedCommands.delete(trackingKey);
          this.rejectedCommands.set(trackingKey, {
            fingerprint,
            reply,
            expiresAt: Date.now() + 60_000,
          });
          if (this.rejectedCommands.size > 256)
            this.rejectedCommands.delete(
              this.rejectedCommands.keys().next().value!,
            );
        } else this.rejectedCommands.delete(trackingKey);
        return reply;
      });
      const tracked: TrackedCommand = { fingerprint, promise };
      this.processingCommands.set(trackingKey, tracked);
      return promise;
    } catch (error) {
      return Promise.resolve(this.commandFailure(error));
    }
  }
  // A query never joins the action queue and never executes or saves an intent.
  commandStatus(credential: string | undefined, input: unknown): CommandStatus {
    try {
      const identity = this.identity(credential);
      const parsed = CommandSchema.safeParse(input);
      requireThat(parsed.success, 'invalid-message');
      const envelope = parsed.data;
      const { key, trackingKey, fingerprint } = this.commandKeys(
        identity,
        envelope,
      );
      const receipt = this.data.receipts[key];
      // Existing instance-changing command acknowledgements remain recoverable.
      if (
        envelope.instanceId !== this.data.instanceId &&
        instanceChangingCommands.has(envelope.command.type) &&
        receipt?.fingerprint === fingerprint
      )
        return { status: 'completed', reply: receipt.reply };
      requireThat(
        envelope.instanceId === this.data.instanceId,
        'stale-instance',
      );
      requireThat(envelope.branch === this.data.branch, 'stale-branch');
      if (receipt) {
        requireThat(receipt.fingerprint === fingerprint, 'action-id-conflict');
        return { status: 'completed', reply: receipt.reply };
      }
      const processing = this.processingCommands.get(trackingKey);
      if (processing) {
        requireThat(
          processing.fingerprint === fingerprint,
          'action-id-conflict',
        );
        return { status: 'processing' };
      }
      this.pruneRejectedCommands();
      const rejected = this.rejectedCommands.get(trackingKey);
      if (rejected) {
        requireThat(rejected.fingerprint === fingerprint, 'action-id-conflict');
        return { status: 'completed', reply: rejected.reply };
      }
      return { status: 'unknown' };
    } catch (error) {
      const failure = this.commandFailure(error);
      return {
        status: 'unqueryable',
        reason: failure.reason,
      };
    }
  }
  private async execute(
    identity: Identity,
    envelope: Command,
    botUpdate?: {
      memory: JsonValue;
      random: number;
      source: NonNullable<ReturnType<RoomCoordinator['botTask']>>;
    },
    image?: AvatarImage,
  ): Promise<CommandReply> {
    requireThat(identity.role !== 'public', 'unauthorized');
    const { key, fingerprint } = this.commandKeys(identity, envelope);
    const receipt = this.data.receipts[key];
    if (
      envelope.instanceId !== this.data.instanceId &&
      instanceChangingCommands.has(envelope.command.type) &&
      receipt?.fingerprint === fingerprint
    )
      return receipt.reply;
    requireThat(envelope.instanceId === this.data.instanceId, 'stale-instance');
    requireThat(envelope.branch === this.data.branch, 'stale-branch');
    if (receipt) {
      requireThat(receipt.fingerprint === fingerprint, 'action-id-conflict');
      return receipt.reply;
    }
    // Deadlines win at their boundary even when the event loop delivers a
    // player's intent before the timer callback. Lost ACKs above remain valid.
    this.settleAutomaticDue();
    // Report a lost race even if another claimant advanced the revision.
    // Other stale avatar changes still obey the normal revision boundary.
    if (envelope.command.type === 'set-avatar') {
      requireThat(identity.role === 'player', 'unauthorized');
      requireThat(this.data.status !== 'playing', 'avatars-locked');
      this.availableAvatar(envelope.command.avatarId, identity.seatId, image);
    }
    requireThat(this.acceptsRevision(identity, envelope), 'stale-revision');
    if (botUpdate)
      requireThat(this.botTaskCurrent(botUpdate.source), 'stale-revision');
    let next = copySave(this.data);
    let committedGame = this.game;
    const c = envelope.command;
    const host = () => requireThat(identity.role === 'host', 'unauthorized');
    const control = () => requireThat(this.controls(identity), 'unauthorized');
    const manageSeats = () =>
      requireThat(this.managesSeats(identity), 'unauthorized');
    const lobby = () => requireThat(next.status === 'lobby', 'not-in-lobby');
    let events: PublicEvent[] = [];
    const learningBefore = this.data;
    let extras: SaveExtras | undefined = image
      ? { avatars: [image] }
      : undefined;
    let learningDecision:
      | {
          seat: string;
          action: JsonValue;
          decisionId: string;
          checkpointId: string;
        }
      | undefined;
    switch (c.type) {
      case 'set-bot-learning': {
        host();
        requireThat(this.learning, 'invalid-setting');
        this.learning.update(c.options, this.learningPosition(learningBefore));
        this.notify();
        return { ok: true, revision: next.revision, branch: next.branch };
      }
      case 'set-game-setup': {
        control();
        requireThat(next.status !== 'playing', 'not-in-lobby');
        requireThat(this.game?.rules.setup, 'game-setup-unavailable');
        requireThat(
          next.status === 'lobby' || !this.game!.restoreOnly,
          'game-setup-unavailable',
        );
        let setup: JsonValue;
        try {
          setup = this.rules.setup!.validate(c.setup);
        } catch {
          throw new Rejection('invalid-game-setup');
        }
        if (next.status === 'ended') {
          next.nextGameSetup = setup;
          break;
        }
        next.gameSetup = setup;
        for (const seat of next.seats)
          if (seat.controller === 'human') seat.ready = false;
        break;
      }
      case 'approve-transfer':
      case 'reject-transfer':
        host();
        decideTransfer(next, c.requestId, c.type === 'approve-transfer');
        break;
      case 'set-owner':
        host();
        requireThat(
          c.seatId === null ||
            next.seats.some(
              (seat) => seat.id === c.seatId && seat.controller === 'human',
            ),
          'invalid-seat',
        );
        next.ownerSeatId = c.seatId;
        break;
      case 'select-variant':
      case 'select-game': {
        host();
        if (c.type === 'select-variant')
          requireThat(next.status !== 'playing', 'end-first');
        const gameId =
          c.type === 'select-game' ? c.gameId : this.game?.rules.manifest.id;
        requireThat(gameId, 'game-not-selected');
        requireThat(
          next.status !== 'playing' ||
            (c.type === 'select-game' && c.endCurrent === true),
          'end-first',
        );
        const catalog = this.registry
          .catalog()
          .find((entry) => entry.id === gameId);
        requireThat(catalog, 'unknown-game');
        requireThat(next.seats.length <= catalog.max, 'too-many-seats');
        let game: LoadedGame;
        try {
          game = await this.registry.load(
            gameId,
            c.type === 'select-variant' ? c.variantId : undefined,
          );
        } catch {
          throw new Rejection('game-load-failed');
        }
        requireThat(
          next.seats.length <= game.rules.manifest.players.max,
          'too-many-seats',
        );
        if (
          this.game?.rules.manifest.id === gameId &&
          next.status === 'lobby' &&
          game.variantId === next.variantId &&
          game.releaseRef === next.releaseRef
        )
          break;
        const { levels } = botOptionsForNewMatch(
          game,
          this.botModels,
          next.seats.length,
          game.rules.setup?.defaults,
        );
        requireThat(
          next.seats.every(
            (seat) =>
              seat.controller !== 'bot' ||
              levels.includes(seat.botDifficulty ?? 'default'),
          ),
          'unsupported-bot-difficulty',
        );
        let extras: SaveExtras | undefined;
        if (next.status === 'playing') {
          next.status = 'ended';
          next.endReason = '管理员结束';
          next.revision++;
          this.updateWindows(next);
          synchronizeDecisionClocks(
            next,
            this.data,
            this.game?.rules ?? null,
            Date.now(),
          );
          extras = { journal: [next] };
        }
        const fresh = this.lobbyWithSeats(game);
        const reply: CommandReply = {
          ok: true,
          revision: fresh.revision,
          branch: fresh.branch,
        };
        fresh.receipts[key] = { fingerprint, reply };
        this.commit(fresh, true, [], game, extras);
        this.recordLearning(learningBefore);
        this.restored = false;
        return reply;
      }
      case 'set-play-mode':
        host();
        next.playMode = c.mode;
        break;
      case 'set-countdown':
        host();
        requireThat(next.status !== 'playing', 'not-in-lobby');
        requireThat(
          this.game &&
            this.game.rules.manifest.decisionTimer !== false &&
            (next.status === 'lobby' || !this.game.restoreOnly),
          'invalid-setting',
        );
        if (next.status === 'ended') next.nextCountdownSeconds = c.seconds;
        else next.countdownSeconds = c.seconds;
        break;
      case 'join-open':
        host();
        lobby();
        next.joinOpen = c.open;
        break;
      case 'ready': {
        lobby();
        requireThat(identity.role === 'player', 'unauthorized');
        next.seats.find((s) => s.id === identity.seatId)!.ready = c.ready;
        break;
      }
      case 'set-avatar': {
        requireThat(identity.role === 'player', 'unauthorized');
        requireThat(next.status !== 'playing', 'avatars-locked');
        const seat = next.seats.find(
          (entry) =>
            entry.id === identity.seatId && entry.controller === 'human',
        );
        requireThat(seat, 'unauthorized');
        seat.avatarId = this.availableAvatar(c.avatarId, seat.id, image);
        break;
      }
      case 'add-bot':
        host();
        lobby();
        requireThat(this.game, 'game-not-selected');
        requireThat(
          botOptionsForNewMatch(
            this.game,
            this.botModels,
            next.seats.length + 1,
            next.gameSetup ?? this.rules.setup?.defaults,
          ).levels.includes(c.difficulty ?? 'default'),
          'unsupported-bot-difficulty',
        );
        requireThat(
          next.seats.length < this.rules.manifest.players.max,
          'room-full',
        );
        next.seats.push({
          id: randomUUID(),
          name: normalizePlayerName(c.name),
          avatarId: this.availableAvatar(),
          controller: 'bot',
          ready: true,
          tokenHash: null,
          botDifficulty: c.difficulty ?? 'default',
        });
        break;
      case 'set-bot-difficulty': {
        host();
        lobby();
        const seat = next.seats.find(
          (s) => s.id === c.seatId && s.controller === 'bot',
        );
        requireThat(seat, 'invalid-seat');
        requireThat(this.game, 'game-not-selected');
        requireThat(
          botOptionsForNewMatch(
            this.game,
            this.botModels,
            next.seats.length,
            next.gameSetup ?? this.rules.setup?.defaults,
          ).levels.includes(c.difficulty),
          'unsupported-bot-difficulty',
        );
        seat.botDifficulty = c.difficulty;
        break;
      }
      case 'set-seat-name': {
        manageSeats();
        const seat = next.seats.find((s) => s.id === c.seatId);
        requireThat(seat, 'invalid-seat');
        seat.name = normalizePlayerName(c.name);
        break;
      }
      case 'set-bot-name': {
        manageSeats();
        requireThat(next.status !== 'playing', 'end-first');
        const seat = next.seats.find(
          (s) => s.id === c.seatId && s.controller === 'bot',
        );
        requireThat(seat, 'invalid-seat');
        seat.name = normalizePlayerName(c.name);
        break;
      }
      case 'remove-seat':
        manageSeats();
        requireThat(next.status !== 'playing', 'end-first');
        requireThat(
          identity.role !== 'player' || identity.seatId !== c.seatId,
          'cannot-remove-self',
        );
        requireThat(
          next.seats.some((s) => s.id === c.seatId),
          'invalid-seat',
        );
        if (next.status === 'ended') next = this.lobbyWithSeats();
        next.seats = next.seats.filter((s) => s.id !== c.seatId);
        if (next.hostSeat === c.seatId) next.hostSeat = null;
        if (next.ownerSeatId === c.seatId) next.ownerSeatId = null;
        break;
      case 'order':
        host();
        lobby();
        requireThat(
          c.seats.length === next.seats.length &&
            new Set(c.seats).size === next.seats.length &&
            c.seats.every((id) => next.seats.some((s) => s.id === id)),
          'invalid-order',
        );
        next.seats = c.seats.map((id) => next.seats.find((s) => s.id === id)!);
        break;
      case 'start': {
        control();
        lobby();
        requireThat(this.game, 'game-not-selected');
        if (this.game.restoreOnly) {
          requireThat(
            this.registry
              .catalog()
              .some((item) => item.id === this.rules.manifest.id),
            'game-not-in-current-executable',
          );
          committedGame = await this.registry.load(this.rules.manifest.id);
          if (committedGame.rules.setup)
            next.gameSetup = structuredClone(
              committedGame.rules.setup.defaults,
            );
          else delete next.gameSetup;
          next.manifest = committedGame.rules.manifest;
          if (committedGame.variantId === undefined) delete next.variantId;
          else next.variantId = committedGame.variantId;
          if (committedGame.releaseRef === undefined) delete next.releaseRef;
          else next.releaseRef = committedGame.releaseRef;
        }
        const activeGame = committedGame!;
        const activeRules = activeGame.rules,
          activeStrategy = activeGame.bot;
        requireThat(
          next.seats.length >= activeRules.manifest.players.min &&
            next.seats.every((s) => s.ready),
          'not-ready',
        );
        const random = new RandomSource(randomBytes(4).readUInt32LE() || 1);
        const setup = activeRules.setup?.validate(
          next.gameSetup ?? activeRules.setup.defaults,
        );
        const { levels, requiredRefs } = botOptionsForNewMatch(
          activeGame,
          this.botModels,
          next.seats.length,
          setup,
        );
        requireThat(
          next.seats.every(
            (seat) =>
              seat.controller !== 'bot' ||
              levels.includes(seat.botDifficulty ?? 'default'),
          ),
          'unsupported-bot-difficulty',
        );
        if (setup !== undefined) next.gameSetup = structuredClone(setup);
        const state = activeRules.validateState(
          activeRules.initialize({
            seats: next.seats.map((s) => s.id),
            random,
            ...(setup === undefined ? {} : { setup }),
          }),
          next.seats.map((s) => s.id),
        );

        const selectedModels = new Map<
          NonNullable<BotData['difficulty']>,
          string | undefined
        >(requiredRefs);
        const supportsModel =
          activeStrategy.model?.supportsMatch?.(next.seats.length, setup) ??
          true;
        for (const seat of next.seats.filter(
          (seat) => seat.controller === 'bot',
        )) {
          const difficulty = seat.botDifficulty ?? 'default';
          if (selectedModels.has(difficulty)) continue;
          const binding = supportsModel
            ? botModelBinding(activeGame, difficulty)
            : undefined;
          const modelRef = binding
            ? this.botModels?.active(binding)
            : undefined;
          if (modelRef !== undefined) {
            resolveBotModel(this.botModels, activeGame, {
              id: activeStrategy.id,
              version: activeStrategy.version,
              difficulty,
              random: 1,
              memory: null,
              modelRef,
            });
          }
          selectedModels.set(difficulty, modelRef);
        }
        next.snapshot = {
          state,
          random: random.state,
          bots: Object.fromEntries(
            next.seats
              .filter((s) => s.controller === 'bot')
              .map((s) => [
                s.id,
                {
                  id: activeStrategy.id,
                  version: activeStrategy.version,
                  memory: activeStrategy.validateMemory(null),
                  random: randomBytes(4).readUInt32LE() || 1,
                  difficulty: s.botDifficulty ?? 'default',
                  ...(selectedModels.get(s.botDifficulty ?? 'default') ===
                  undefined
                    ? {}
                    : {
                        modelRef: selectedModels.get(
                          s.botDifficulty ?? 'default',
                        )!,
                      }),
                },
              ]),
          ),
        };
        next.status = activeRules.ended(state) ? 'ended' : 'playing';
        next.joinOpenBeforeStart = next.joinOpen;
        next.joinOpen = false;
        break;
      }
      case 'pause':
        control();
        requireThat(next.status === 'playing', 'not-playing');
        next.paused = true;
        break;
      case 'resume':
        control();
        requireThat(next.status === 'playing', 'not-playing');
        next.paused = false;
        next.botError = null;
        break;
      case 'end': {
        host();
        requireThat(next.status === 'playing', 'not-playing');
        next.status = 'ended';
        next.endReason = '管理员结束';
        if (c.returnToLobby) {
          next.revision++;
          this.updateWindows(next);
          synchronizeDecisionClocks(
            next,
            this.data,
            this.game?.rules ?? null,
            Date.now(),
          );
          const fresh = this.lobbyWithSeats();
          const reply: CommandReply = {
            ok: true,
            revision: fresh.revision,
            branch: fresh.branch,
          };
          fresh.receipts[key] = { fingerprint, reply };
          this.commit(fresh, true, [], this.game, { journal: [next] });
          this.recordLearning(learningBefore);
          this.restored = false;
          return reply;
        }
        break;
      }
      case 'replay':
      case 'new-room':
        if (c.type === 'replay') control();
        else host();
        requireThat(next.status !== 'playing', 'end-first');
        if (c.type === 'replay')
          requireThat(next.status === 'ended', 'not-ended');
        {
          const fresh =
            c.type === 'replay' ? this.lobbyWithSeats() : this.fresh();
          let nextGame = this.game;
          if (nextGame?.restoreOnly) {
            requireThat(
              this.registry
                .catalog()
                .some((item) => item.id === nextGame!.rules.manifest.id),
              'game-not-in-current-executable',
            );
            nextGame = await this.registry.load(nextGame.rules.manifest.id);
            if (nextGame.rules.setup)
              fresh.gameSetup = structuredClone(nextGame.rules.setup.defaults);
            else delete fresh.gameSetup;
            fresh.manifest = nextGame.rules.manifest;
            if (nextGame.variantId === undefined) delete fresh.variantId;
            else fresh.variantId = nextGame.variantId;
            if (nextGame.releaseRef === undefined) delete fresh.releaseRef;
            else fresh.releaseRef = nextGame.releaseRef;
          }
          fresh.playMode = next.playMode ?? 'play';
          if (c.type === 'new-room' || nextGame !== this.game)
            fresh.countdownSeconds =
              next.countdownSeconds ?? DEFAULT_COUNTDOWN_SECONDS;
          const reply: CommandReply = {
            ok: true,
            revision: fresh.revision,
            branch: fresh.branch,
          };
          fresh.receipts[key] = { fingerprint, reply };
          this.commit(fresh, true, undefined, nextGame);
          this.restored = false;
          return reply;
        }
      case 'rollback': {
        host();
        requireThat(next.snapshot, 'not-playing');
        const index = next.history.findIndex((h) => h.id === c.checkpointId);
        requireThat(index >= 0, 'invalid-checkpoint');
        next.snapshot = {
          ...next.history[index]!.before,
          bots: { ...next.history[index]!.before.bots },
        };
        next.history = next.history.slice(0, index);
        next.branch++;
        next.status = 'playing';
        next.paused = true;
        next.botError = null;
        next.endReason = null;
        break;
      }
      case 'lifecycle':
      case 'game': {
        if (c.type === 'lifecycle') {
          control();
          requireThat(
            next.snapshot &&
              !next.paused &&
              !['房主结束', '管理员结束'].includes(next.endReason ?? ''),
            'not-actionable',
          );
        } else
          requireThat(
            identity.role === 'player' &&
              next.status === 'playing' &&
              !next.paused &&
              next.snapshot,
            'not-actionable',
          );
        const seatId = identity.role === 'player' ? identity.seatId : '';
        if (c.type === 'game') {
          requireThat(
            next.seats.some(
              (s) =>
                s.id === seatId &&
                (botUpdate ? s.controller === 'bot' : s.controller === 'human'),
            ),
            'unauthorized',
          );
          requireThat(
            this.rules
              .decisions(next.snapshot.state)
              .some((p) => p.seatId === seatId && p.id === c.decisionId),
            'stale-decision',
          );
        }
        let action: JsonValue;
        try {
          action = this.rules.validateAction(c.action);
        } catch {
          throw new Rejection('illegal-action');
        }
        requireThat(
          c.type === 'lifecycle'
            ? this.rules
                .lifecycleActions(next.snapshot!.state)
                .some((a) => JSON.stringify(a) === JSON.stringify(action))
            : allowsGameAction(
                this.rules,
                next.snapshot!.state,
                action,
                seatId,
              ),
          'illegal-action',
        );
        if (
          c.type === 'lifecycle' &&
          this.rules.lifecyclePermission?.(
            structuredClone(next.snapshot!.state),
            action,
          ) === 'host'
        )
          requireThat(identity.role === 'host', 'unauthorized');
        const before = this.data.snapshot!;
        if (c.type === 'game')
          requireThat(
            actionDelayRemaining(
              this.data,
              this.rules,
              action,
              seatId,
              Date.now(),
            ) === 0,
            'action-not-ready',
          );
        const random = new RandomSource(next.snapshot!.random);
        const context = { seats: next.seats.map((s) => s.id), random };
        const result =
          c.type === 'lifecycle'
            ? this.rules.applyLifecycle(
                structuredClone(next.snapshot!.state),
                action,
                context,
              )
            : this.rules.apply(
                structuredClone(next.snapshot!.state),
                action,
                seatId,
                context,
              );
        next.snapshot!.state = this.rules.validateState(
          result.state,
          next.seats.map((s) => s.id),
        );
        events = result.events ?? [];
        next.snapshot!.random = random.state;
        if (botUpdate) {
          requireThat(
            Number.isInteger(botUpdate.random) &&
              botUpdate.random > 0 &&
              botUpdate.random <= 0xffffffff,
            'invalid-strategy-random',
          );
          const bot = { ...next.snapshot!.bots[seatId]! };
          bot.memory = this.strategy.validateMemory(botUpdate.memory);
          bot.random = botUpdate.random;
          next.snapshot!.bots[seatId] = bot;
        }
        if (this.strategy.observe) {
          for (const [observerSeat, previousBot] of Object.entries(
            next.snapshot!.bots,
          )) {
            const observedBot = { ...previousBot };
            observedBot.memory = this.strategy.validateMemory(
              this.strategy.observe({
                view: structuredClone(
                  this.rules.project(next.snapshot!.state, {
                    role: 'player',
                    seatId: observerSeat,
                  }),
                ),
                memory: structuredClone(observedBot.memory),
                seatId: observerSeat,
                difficulty: observedBot.difficulty ?? 'default',
              }),
            );
            next.snapshot!.bots[observerSeat] = observedBot;
          }
        }
        const checkpointId = randomUUID();
        extras = { appendHistoryFrom: this.data.history };
        next.history.push({
          id: checkpointId,
          ...result.decision,
          before,
          seatId: c.type === 'game' ? seatId : null,
        });
        if (c.type === 'game')
          learningDecision = {
            seat: seatId,
            action,
            decisionId: c.decisionId,
            checkpointId,
          };
        if (this.rules.ended(next.snapshot!.state)) {
          next.status = 'ended';
          next.endReason = '游戏完成';
        } else if (c.type === 'lifecycle') {
          next.status = 'playing';
          next.endReason = null;
        }
        break;
      }
    }
    next.revision++;
    if (c.type !== 'set-seat-name')
      this.updateWindows(next, c, identity, committedGame?.rules ?? null);
    const reply: CommandReply = {
      ok: true,
      revision: next.revision,
      branch: next.branch,
    };
    next.receipts[key] = { fingerprint, reply };
    const changedInstance = next.instanceId !== this.data.instanceId;
    this.commit(
      next,
      changedInstance || c.type === 'resume' || c.type === 'rollback',
      events,
      committedGame,
      extras,
    );
    this.recordLearning(learningBefore, learningDecision);
    if (changedInstance || c.type === 'resume') this.restored = false;
    return reply;
  }
  get canTrainWhileIdle() {
    return (
      !this.operations.closing &&
      !this.missingRelease &&
      this.data.status !== 'playing'
    );
  }
  get botPaused() {
    return this.operations.closing || this.data.paused;
  }
  automaticTask() {
    const d = this.data;
    if (
      this.operations.closing ||
      this.missingRelease ||
      d.paused ||
      d.botError ||
      this.transientBotError
    )
      return null;
    const descriptor = automaticDescriptor(d, this.game?.rules ?? null);
    if (!descriptor || !d.automaticClock) return null;
    return {
      instanceId: d.instanceId,
      branch: d.branch,
      key: descriptor.key,
      remainingMs: remainingActionClock(d.automaticClock, Date.now()),
    };
  }
  private settleAutomaticDue() {
    const task = this.automaticTask();
    if (!task || task.remainingMs > 0) return false;
    const descriptor = automaticDescriptor(this.data, this.rules)!;
    const next = copySave(this.data);
    const before = this.data.snapshot!;
    const random = new RandomSource(before.random);
    const result = this.rules.applyAutomatic!(
      structuredClone(before.state),
      descriptor.action,
      {
        seats: next.seats.map((seat) => seat.id),
        random,
      },
    );
    next.snapshot!.state = this.rules.validateState(
      result.state,
      next.seats.map((seat) => seat.id),
    );
    next.snapshot!.random = random.state;
    // A deadline cannot keep its expired key and spin forever.
    const following = automaticDescriptor(next, this.rules);
    requireThat(
      !following || following.key !== descriptor.key,
      'invalid-automatic-transition',
    );
    next.history.push({
      id: randomUUID(),
      ...result.decision,
      before,
      seatId: null,
    });
    if (this.rules.ended(next.snapshot!.state)) {
      next.status = 'ended';
      next.endReason = '游戏完成';
    }
    next.revision++;
    this.updateWindows(next);
    this.commit(next, false, result.events ?? [], this.game, {
      appendHistoryFrom: this.data.history,
    });
    return true;
  }
  runAutomatic(
    task: NonNullable<ReturnType<RoomCoordinator['automaticTask']>>,
  ) {
    return this.enqueue(() => {
      const current = this.automaticTask();
      if (
        !current ||
        current.instanceId !== task.instanceId ||
        current.branch !== task.branch ||
        current.key !== task.key
      )
        return false;
      try {
        return this.settleAutomaticDue();
      } catch {
        const next = copySave(this.data);
        next.paused = true;
        next.botError = '自动结算失败，请检查后恢复';
        next.revision++;
        this.updateWindows(next);
        try {
          this.commit(next);
        } catch {
          this.transientBotError = '自动结算未能保存，请检查存储后恢复';
          this.notify();
        }
        return false;
      }
    });
  }
  botTasks() {
    const first = this.botTask();
    if (!first) return [];
    if (!first.timing && !first.concurrent) return [first];
    return this.data.seats
      .filter((s) => s.controller === 'bot')
      .flatMap((s) => {
        const task = this.botTask(s.id);
        return task &&
          (first.concurrent
            ? task.concurrent?.group === first.concurrent.group &&
              task.concurrent.floor === first.concurrent.floor
            : task.timing)
          ? [task]
          : [];
      });
  }
  botTask(requestedSeat?: string) {
    const d = this.data;
    if (
      !this.game ||
      d.status !== 'playing' ||
      d.paused ||
      d.botError ||
      this.transientBotError ||
      !d.snapshot
    )
      return null;
    const decision = this.rules
      .decisions(d.snapshot.state)
      .find(
        (p) =>
          (!requestedSeat || p.seatId === requestedSeat) &&
          d.seats.some((s) => s.id === p.seatId && s.controller === 'bot'),
      );
    if (!decision) return null;
    const data = d.snapshot.bots[decision.seatId]!;
    const timing = this.rules.botTiming?.(
      structuredClone(d.snapshot.state),
      decision.seatId,
      data.difficulty ?? 'default',
    );
    const actions = structuredClone(
      this.rules.legalActions(d.snapshot.state, decision.seatId),
    );
    const matches = (types: readonly string[] | undefined) =>
      actions.length > 0 &&
      actions.every(
        (action) =>
          action !== null &&
          typeof action === 'object' &&
          !Array.isArray(action) &&
          typeof action.type === 'string' &&
          !!types?.includes(action.type),
      );
    const immediate =
      matches(this.strategy.immediateActions) ||
      (d.playMode === 'test' && matches(this.strategy.testImmediateActions));
    const concurrent =
      matches(this.strategy.concurrentActions) &&
      decision.concurrencyGroup &&
      d.gameWindow?.group === decision.concurrencyGroup
        ? { group: d.gameWindow.group, floor: d.gameWindow.floor }
        : undefined;
    return {
      ...(concurrent ? { concurrent } : {}),
      ...(timing ? { timing } : {}),
      ...(immediate ? { immediate: true } : {}),
      gameId: this.rules.manifest.id,
      ...(d.releaseRef === undefined ? {} : { releaseRef: d.releaseRef }),
      ...(d.variantId === undefined ? {} : { variantId: d.variantId }),
      rulesVersion: this.rules.manifest.rulesVersion,
      instanceId: d.instanceId,
      revision: d.revision,
      branch: d.branch,
      ...(d.playMode ? { playMode: d.playMode } : {}),
      decision: structuredClone(decision),
      view: structuredClone(
        this.rules.project(d.snapshot.state, {
          role: 'player',
          seatId: decision.seatId,
        }),
      ),
      actions,
      data: structuredClone(data),
    };
  }
  private botTaskCurrent(
    task: NonNullable<ReturnType<RoomCoordinator['botTask']>>,
  ) {
    const current = this.botTask(task.decision.seatId);
    if (
      !current ||
      task.instanceId !== current.instanceId ||
      task.branch !== current.branch ||
      task.rulesVersion !== current.rulesVersion ||
      task.variantId !== current.variantId ||
      task.releaseRef !== current.releaseRef ||
      task.playMode !== current.playMode ||
      task.decision.id !== current.decision.id ||
      JSON.stringify(task.data) !== JSON.stringify(current.data)
    )
      return false;
    return task.concurrent
      ? current.concurrent?.group === task.concurrent.group &&
          current.concurrent.floor === task.concurrent.floor &&
          task.revision >= task.concurrent.floor
      : task.revision === current.revision;
  }
  botActionDelay(
    task: NonNullable<ReturnType<RoomCoordinator['botTask']>>,
    action: JsonValue,
  ) {
    return this.botTaskCurrent(task)
      ? actionDelayRemaining(
          this.data,
          this.rules,
          action,
          task.decision.seatId,
          Date.now(),
        )
      : 0;
  }
  submitBot(
    task: NonNullable<ReturnType<RoomCoordinator['botTask']>>,
    action: JsonValue,
    memory: JsonValue,
    random: number,
  ) {
    return this.enqueue(async () => {
      try {
        return await this.execute(
          { role: 'player', seatId: task.decision.seatId },
          {
            actionId: `bot-${task.branch}-${task.revision}-${task.decision.id}`,
            instanceId: task.instanceId,
            revision: task.revision,
            branch: task.branch,
            command: { type: 'game', decisionId: task.decision.id, action },
          },
          { memory, random, source: task },
        );
      } catch (error) {
        return {
          ok: false as const,
          reason:
            error instanceof Rejection
              ? error.message
              : 'save-or-action-failed',
        };
      }
    });
  }
  botFailed(task: NonNullable<ReturnType<RoomCoordinator['botTask']>>) {
    return this.enqueue(() => {
      if (!this.botTaskCurrent(task)) return;
      const next = copySave(this.data);
      next.botError = '人机行动失败，请检查策略后恢复';
      next.paused = true;
      next.revision++;
      this.updateWindows(next);
      try {
        this.commit(next);
      } catch {
        this.transientBotError = '人机行动未能保存，请检查存储后恢复';
        this.notify();
      }
    });
  }
}
