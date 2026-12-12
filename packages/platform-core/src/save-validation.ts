import type { GameRules, BotStrategy } from '@tablemax/game-sdk';
import {
  AVATAR_PRESETS,
  AvatarIdSchema,
  BotDifficultySchema,
  CountdownSecondsSchema,
  DEFAULT_COUNTDOWN_SECONDS,
} from '@tablemax/protocol';
import type { Save, Snapshot } from './model';
import { requireThat } from './errors';
import { decisionClockKey } from './countdown';
import { isSealedCredential } from './session-receipts';
import { isDeepStrictEqual } from 'node:util';
import { pendingActionTimings } from './action-timing';
import { validateAutomaticClock } from './automatic-timing';
import { botDifficultiesForMatch } from './bot-difficulty';
import { requiredBotModelDigest } from './bot-model';
export function validateSave(
  input: unknown,
  rules: GameRules | null,
  strategy: BotStrategy | null,
  variantId?: string,
  releaseRef?: string,
): Save {
  const d = structuredClone(input) as Save;
  requireThat(
    d &&
      (d.releaseRef === undefined ||
        (/^[0-9a-f]{64}$/.test(d.releaseRef) && d.releaseRef === releaseRef)),
    'incompatible-save-release',
  );
  if (releaseRef !== undefined) d.releaseRef = releaseRef;
  requireThat(
    d && (d.variantId === undefined || d.variantId === variantId),
    'incompatible-save',
  );
  if (variantId !== undefined) d.variantId = variantId;
  requireThat(
    d &&
      d.formatVersion === 1 &&
      (rules
        ? d.manifest &&
          ['id', 'gameVersion', 'rulesVersion', 'stateVersion'].every(
            (key) =>
              d.manifest![key as keyof NonNullable<Save['manifest']>] ===
              rules.manifest[key as keyof NonNullable<Save['manifest']>],
          )
        : d.manifest === null),
    'incompatible-save',
  );
  requireThat(
    typeof d.instanceId === 'string' &&
      /^[0-9a-f-]{36}$/.test(d.instanceId) &&
      Number.isSafeInteger(d.revision) &&
      d.revision >= 0 &&
      Number.isSafeInteger(d.branch) &&
      d.branch >= 0 &&
      ['lobby', 'playing', 'ended'].includes(d.status) &&
      typeof d.paused === 'boolean' &&
      typeof d.joinOpen === 'boolean',
    'damaged-save',
  );
  requireThat(
    d.joinOpenBeforeStart === undefined ||
      typeof d.joinOpenBeforeStart === 'boolean',
    'damaged-save',
  );
  requireThat(
    d.playMode === undefined || d.playMode === 'play' || d.playMode === 'test',
    'damaged-save',
  );
  d.playMode ??= 'play';
  if (d.gameSetup !== undefined) {
    requireThat(rules?.setup, 'damaged-save');
    try {
      d.gameSetup = rules!.setup!.validate(d.gameSetup);
    } catch {
      requireThat(false, 'damaged-save');
    }
  }
  if (d.nextGameSetup !== undefined) {
    requireThat(rules?.setup && d.status !== 'lobby', 'damaged-save');
    try {
      d.nextGameSetup = rules!.setup!.validate(d.nextGameSetup);
    } catch {
      requireThat(false, 'damaged-save');
    }
  }
  requireThat(
    d.countdownSeconds === undefined ||
      CountdownSecondsSchema.safeParse(d.countdownSeconds).success,
    'damaged-save',
  );
  d.countdownSeconds ??= DEFAULT_COUNTDOWN_SECONDS;
  requireThat(
    d.nextCountdownSeconds === undefined ||
      (d.status !== 'lobby' &&
        !!rules &&
        rules.manifest.decisionTimer !== false &&
        CountdownSecondsSchema.safeParse(d.nextCountdownSeconds).success),
    'damaged-save',
  );
  requireThat(
    d.decisionClocks === undefined ||
      (Array.isArray(d.decisionClocks) &&
        d.decisionClocks.length <= 32 &&
        new Set(d.decisionClocks.map((clock) => clock?.key)).size ===
          d.decisionClocks.length &&
        d.decisionClocks.every(
          (clock) =>
            clock &&
            Object.keys(clock).sort().join(',') ===
              'id,key,remainingMs,startedAt' &&
            typeof clock.key === 'string' &&
            /^[0-9a-f]{64}$/.test(clock.key) &&
            typeof clock.id === 'string' &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
              clock.id,
            ) &&
            Number.isSafeInteger(clock.remainingMs) &&
            clock.remainingMs >= 0 &&
            clock.remainingMs <= d.countdownSeconds! * 1000 &&
            (clock.startedAt === null ||
              (Number.isSafeInteger(clock.startedAt) && clock.startedAt >= 0)),
        )),
    'damaged-save',
  );
  const legacyClocks = d.decisionClocks === undefined;
  d.decisionClocks ??= [];
  requireThat(
    Array.isArray(d.seats) &&
      d.seats.length <= (rules?.manifest.players.max ?? 0) &&
      new Set(d.seats.map((s) => s.id)).size === d.seats.length,
    'damaged-save',
  );
  for (const s of d.seats)
    requireThat(
      typeof s.id === 'string' &&
        typeof s.name === 'string' &&
        s.name.length > 0 &&
        s.name.length <= 24 &&
        ['human', 'bot'].includes(s.controller) &&
        typeof s.ready === 'boolean' &&
        (s.tokenHash === null || /^[0-9a-f]{64}$/.test(s.tokenHash)),
      'damaged-save',
    );
  const occupied = new Set<string>();
  for (const seat of d.seats) {
    if (seat.avatarId === undefined) continue;
    requireThat(
      AvatarIdSchema.safeParse(seat.avatarId).success &&
        (seat.avatarId.startsWith('custom-') || !occupied.has(seat.avatarId)),
      'damaged-save',
    );
    occupied.add(seat.avatarId);
  }
  for (const seat of d.seats) {
    if (seat.avatarId !== undefined) continue;
    // Preserve the former six-avatar hash when free, then use the first free ID.
    const legacy =
      AVATAR_PRESETS[
        [...seat.id].reduce(
          (sum, character) => sum + character.charCodeAt(0),
          0,
        ) % 6
      ]!;
    const preset = !occupied.has(legacy.id)
      ? legacy
      : AVATAR_PRESETS.find((entry) => !occupied.has(entry.id));
    requireThat(preset, 'damaged-save');
    seat.avatarId = preset.id;
    occupied.add(preset.id);
  }
  for (const seat of d.seats) {
    if (seat.controller === 'human') {
      requireThat(seat.botDifficulty === undefined, 'damaged-save');
      continue;
    }
    if (seat.botDifficulty === undefined) seat.botDifficulty = 'default';
    const scopedLobby = d.status === 'lobby' && strategy?.supportsDifficulty;
    requireThat(
      strategy &&
        (scopedLobby
          ? BotDifficultySchema.safeParse(seat.botDifficulty).success
          : (strategy.difficulties ?? ['default']).includes(
              seat.botDifficulty,
            )),
      'incompatible-strategy',
    );
  }
  requireThat(
    d.hostSeat == null ||
      d.seats.some(
        (seat) => seat.id === d.hostSeat && seat.controller === 'human',
      ),
    'damaged-save',
  );
  d.ownerSeatId ??= null;
  requireThat(
    d.ownerSeatId === null ||
      d.seats.some(
        (seat) => seat.id === d.ownerSeatId && seat.controller === 'human',
      ),
    'damaged-save',
  );
  const revision = (value: number) =>
    Number.isSafeInteger(value) && value >= 0 && value <= d.revision;
  requireThat(
    d.gameWindow == null ||
      (typeof d.gameWindow.group === 'string' && revision(d.gameWindow.floor)),
    'damaged-save',
  );
  requireThat(
    d.readyWindow === undefined ||
      (revision(d.readyWindow.floor) &&
        d.readyWindow.seats &&
        typeof d.readyWindow.seats === 'object' &&
        Object.entries(d.readyWindow.seats).every(
          ([seat, value]) =>
            d.seats.some((entry) => entry.id === seat) && revision(value),
        )),
    'damaged-save',
  );
  requireThat(
    Array.isArray(d.history) &&
      new Set(d.history.map((h) => h.id)).size === d.history.length &&
      d.receipts &&
      typeof d.receipts === 'object' &&
      (d.botError === null || typeof d.botError === 'string') &&
      (d.endReason === null || typeof d.endReason === 'string'),
    'damaged-save',
  );
  const validateSnapshot = (snap: Snapshot) => {
    requireThat(rules && strategy, 'damaged-save');
    requireThat(
      snap &&
        Number.isInteger(snap.random) &&
        snap.random > 0 &&
        snap.random <= 0xffffffff &&
        snap.bots &&
        typeof snap.bots === 'object',
      'damaged-save',
    );
    snap.state = rules.validateState(
      snap.state,
      d.seats.map((s) => s.id),
    );
    const levels = botDifficultiesForMatch(
      strategy,
      d.seats.length,
      d.gameSetup ?? rules.setup?.defaults,
    );
    for (const seat of d.seats.filter((s) => s.controller === 'bot')) {
      const b = snap.bots[seat.id];
      requireThat(
        b && b.id === strategy.id && b.version === strategy.version,
        'incompatible-strategy',
      );
      if (b.difficulty === undefined) b.difficulty = 'default';
      requireThat(
        levels.includes(b.difficulty) && b.difficulty === seat.botDifficulty,
        'incompatible-strategy',
      );
      requireThat(
        Number.isInteger(b.random) && b.random > 0 && b.random <= 0xffffffff,
        'damaged-save',
      );
      if (b.modelRef !== undefined) {
        requireThat(
          typeof b.modelRef === 'string' &&
            /^[a-f0-9]{64}$/.test(b.modelRef) &&
            !!releaseRef &&
            !!strategy.model?.difficulties.includes(b.difficulty),
          'incompatible-bot-model',
        );
      }
      if (requiredBotModelDigest(strategy, b.difficulty))
        requireThat(b.modelRef !== undefined, 'missing-bot-model');
      requireThat(
        b.modelRef === d.snapshot?.bots[seat.id]?.modelRef,
        'incompatible-bot-model',
      );
      b.memory = strategy.validateMemory(b.memory);
    }
    requireThat(
      Object.keys(snap.bots).every((s) =>
        d.seats.some((seat) => seat.id === s && seat.controller === 'bot'),
      ),
      'damaged-save',
    );
    requireThat(
      rules
        .decisions(snap.state)
        .every((p) => d.seats.some((s) => s.id === p.seatId)),
      'damaged-save',
    );
  };
  if (d.snapshot) validateSnapshot(d.snapshot);
  if (d.gameSetup !== undefined && d.snapshot && rules?.setup?.fromState)
    requireThat(
      isDeepStrictEqual(d.gameSetup, rules.setup.fromState(d.snapshot.state)),
      'damaged-save',
    );
  const actionTimings = pendingActionTimings(d, rules);
  validateAutomaticClock(d, rules);
  requireThat(
    (d.actionClocks === undefined && actionTimings.size === 0) ||
      (Array.isArray(d.actionClocks) &&
        d.actionClocks.length === actionTimings.size &&
        new Set(d.actionClocks.map((clock) => clock?.key)).size ===
          d.actionClocks.length &&
        d.actionClocks.every(
          (clock) =>
            clock &&
            Object.keys(clock).sort().join(',') ===
              'key,remainingMs,startedAt' &&
            actionTimings.has(clock.key) &&
            Number.isSafeInteger(clock.remainingMs) &&
            clock.remainingMs >= 0 &&
            clock.remainingMs <= actionTimings.get(clock.key)! &&
            (d.paused
              ? clock.startedAt === null
              : Number.isSafeInteger(clock.startedAt) && clock.startedAt! >= 0),
        )),
    'damaged-save',
  );
  if (!legacyClocks) {
    const pending =
      d.status === 'playing' && d.snapshot && rules
        ? rules.decisions(d.snapshot.state)
        : [];
    const keys = new Set(pending.map(decisionClockKey));
    // Adding an independent-decision group must not invalidate saves written
    // when the same decisions still had one clock per seat. Accept only the
    // complete exact former key set, and retain its earliest saved reminder.
    if (d.decisionClocks.some((clock) => !keys.has(clock.key))) {
      const formerKeys = new Map(
        pending.map((decision) => [
          decisionClockKey({ id: decision.id, seatId: decision.seatId }),
          decisionClockKey(decision),
        ]),
      );
      if (
        d.decisionClocks.length === formerKeys.size &&
        d.decisionClocks.every((clock) => formerKeys.has(clock.key)) &&
        new Set(d.decisionClocks.map((clock) => clock.startedAt)).size === 1
      ) {
        const grouped = new Map<
          string,
          NonNullable<Save['decisionClocks']>[number]
        >();
        for (const clock of d.decisionClocks) {
          const key = formerKeys.get(clock.key)!;
          const previous = grouped.get(key);
          if (!previous || clock.remainingMs < previous.remainingMs)
            grouped.set(key, { ...clock, key });
        }
        d.decisionClocks = [...grouped.values()];
      }
    }
    requireThat(
      d.decisionClocks.length === keys.size &&
        d.decisionClocks.every(
          (clock) =>
            keys.has(clock.key) &&
            (d.paused ? clock.startedAt === null : clock.startedAt !== null),
        ),
      'damaged-save',
    );
  }
  requireThat(
    d.status === 'lobby'
      ? d.snapshot === null && d.history.length === 0
      : d.snapshot !== null &&
          !!rules &&
          d.seats.length >= rules.manifest.players.min,
    'damaged-save',
  );
  for (const h of d.history) {
    requireThat(
      typeof h.id === 'string' &&
        (h.seatId == null || d.seats.some((s) => s.id === h.seatId)) &&
        (h.roundNumber === undefined ||
          (Number.isSafeInteger(h.roundNumber) && h.roundNumber > 0)) &&
        typeof h.label === 'string' &&
        typeof h.revealedInformation === 'boolean',
      'damaged-save',
    );
    validateSnapshot(h.before);
  }
  for (const r of Object.values(d.receipts))
    requireThat(
      r &&
        typeof r.fingerprint === 'string' &&
        r.reply &&
        r.reply.ok === true &&
        Number.isInteger(r.reply.revision) &&
        Number.isInteger(r.reply.branch),
      'damaged-save',
    );
  for (const value of [d.sessionReceipts])
    requireThat(
      value === undefined ||
        (value !== null &&
          typeof value === 'object' &&
          !Array.isArray(value) &&
          Object.keys(value).length <= 128),
      'damaged-save',
    );
  for (const [key, receipt] of Object.entries(d.sessionReceipts ?? {}))
    requireThat(
      /^[0-9a-f]{64}$/.test(key) &&
        receipt &&
        /^[0-9a-f]{64}$/.test(receipt.fingerprint) &&
        isSealedCredential(receipt.sealedCredential) &&
        typeof receipt.seatId === 'string' &&
        typeof receipt.duplicateName === 'boolean' &&
        Number.isSafeInteger(receipt.expires) &&
        receipt.expires > 0,
      'damaged-save',
    );
  d.sessionReceipts ??= {};
  requireThat(
    d.transferRequests === undefined ||
      (d.transferRequests !== null &&
        typeof d.transferRequests === 'object' &&
        !Array.isArray(d.transferRequests) &&
        Object.keys(d.transferRequests).length <= 128),
    'damaged-save',
  );
  for (const [key, request] of Object.entries(d.transferRequests ?? {})) {
    requireThat(
      /^[0-9a-f]{64}$/.test(key) &&
        request &&
        typeof request.id === 'string' &&
        /^[0-9a-f-]{36}$/.test(request.id) &&
        typeof request.seatId === 'string' &&
        /^[0-9a-f]{64}$/.test(request.previousTokenHash) &&
        /^[0-9a-f]{64}$/.test(request.candidateTokenHash) &&
        isSealedCredential(request.sealedCredential) &&
        /^[0-9]{6}$/.test(request.verificationCode) &&
        Number.isSafeInteger(request.expires) &&
        request.expires > 0 &&
        ['pending', 'approved', 'rejected', 'cancelled'].includes(
          request.status,
        ),
      'damaged-save',
    );
  }
  d.transferRequests ??= {};
  d.readyWindow ??= { floor: d.revision, seats: {} };
  // Old binding requests are inert; existing phone credentials still restore.
  delete d.bindings;
  return d;
}
