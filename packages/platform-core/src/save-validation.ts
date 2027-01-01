import type { GameRules, BotStrategy } from '@tablemax/game-sdk';
import {
  AvatarIdSchema,
  CommandReplySchema,
  BotDifficultySchema,
  isStoredPlayerName,
} from '@tablemax/protocol';
import type { Save, Snapshot } from './model';
import { requireThat } from './errors';
import { isSealedCredential } from './session-receipts';
import { isDeepStrictEqual } from 'node:util';
import { pendingActionTimings } from './action-timing';
import { validateAutomaticClock } from './automatic-timing';
import { botDifficultiesForMatch } from './bot-difficulty';
import { requiredBotModelDigest } from './bot-model';
// Authentication and command-status queries also run in the repair lobby.
export function validateSeatIdentities(seats: Save['seats']) {
  const ids = new Set<string>(),
    credentials = new Set<string>();
  for (const seat of seats) {
    requireThat(
      seat &&
        typeof seat.id === 'string' &&
        seat.id.length > 0 &&
        seat.id !== 'host' &&
        !ids.has(seat.id),
      'damaged-save',
    );
    ids.add(seat.id);
    if (seat.controller === 'human') {
      requireThat(
        typeof seat.tokenHash === 'string' &&
          /^[0-9a-f]{64}$/.test(seat.tokenHash) &&
          !credentials.has(seat.tokenHash),
        'damaged-save',
      );
      credentials.add(seat.tokenHash);
    } else
      requireThat(
        seat.controller === 'bot' && seat.tokenHash === null,
        'damaged-save',
      );
  }
  return ids;
}

export function validateReceipts(receipts: Save['receipts']) {
  requireThat(
    receipts && typeof receipts === 'object' && !Array.isArray(receipts),
    'damaged-save',
  );
  for (const [key, r] of Object.entries(receipts)) {
    requireThat(
      /^[0-9a-f]{64}$/.test(key) &&
        r &&
        typeof r.fingerprint === 'string' &&
        /^[0-9a-f]{64}$/.test(r.fingerprint) &&
        r.reply?.ok === true &&
        CommandReplySchema.safeParse(r.reply).success,
      'damaged-save',
    );
  }
}

export function validateSave(
  input: unknown,
  rules: GameRules | null,
  strategy: BotStrategy | null,
  variantId?: string,
  releaseRef?: string,
): Save {
  const d = structuredClone(input) as Save;
  // Older format-1 saves may carry presentation-only reminders. Discard them
  // on the cloned input, never in the original save or a game checkpoint.
  if (d && typeof d === 'object') {
    for (const field of [
      'countdownSeconds',
      'nextCountdownSeconds',
      'decisionClocks',
    ])
      Reflect.deleteProperty(d, field);
  }
  requireThat(
    d &&
      d.releaseRef === releaseRef &&
      (d.releaseRef === undefined || /^[0-9a-f]{64}$/.test(d.releaseRef)),
    'incompatible-save-release',
  );
  requireThat(d && d.variantId === variantId, 'incompatible-save');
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
    d.status === 'lobby'
      ? d.joinOpenBeforeStart === undefined
      : typeof d.joinOpenBeforeStart === 'boolean',
    'damaged-save',
  );
  requireThat(d.playMode === 'play' || d.playMode === 'test', 'damaged-save');
  requireThat(!!rules?.setup === (d.gameSetup !== undefined), 'damaged-save');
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
    Array.isArray(d.seats) &&
      d.seats.length <= (rules?.manifest.players.max ?? 0),
    'damaged-save',
  );
  const seatIds = validateSeatIdentities(d.seats);
  for (const seat of d.seats)
    requireThat(
      typeof seat.name === 'string' &&
        isStoredPlayerName(seat.name) &&
        typeof seat.ready === 'boolean',
      'damaged-save',
    );
  const occupied = new Set<string>();
  for (const seat of d.seats) {
    requireThat(
      typeof seat.avatarId === 'string' &&
        AvatarIdSchema.safeParse(seat.avatarId).success &&
        (seat.avatarId.startsWith('custom-') || !occupied.has(seat.avatarId)),
      'damaged-save',
    );
    occupied.add(seat.avatarId);
  }
  for (const seat of d.seats) {
    if (seat.controller === 'human') {
      requireThat(seat.botDifficulty === undefined, 'damaged-save');
      continue;
    }
    const scopedLobby = d.status === 'lobby' && strategy?.supportsDifficulty;
    requireThat(
      strategy &&
        seat.botDifficulty !== undefined &&
        (scopedLobby
          ? BotDifficultySchema.safeParse(seat.botDifficulty).success
          : (strategy.difficulties ?? ['default']).includes(
              seat.botDifficulty,
            )),
      'incompatible-strategy',
    );
  }
  requireThat(d.hostSeat === null && d.bindings === undefined, 'damaged-save');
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
    d.gameWindow === null ||
      (d.gameWindow !== undefined &&
        typeof d.gameWindow.group === 'string' &&
        revision(d.gameWindow.floor)),
    'damaged-save',
  );
  requireThat(
    d.readyWindow !== undefined &&
      revision(d.readyWindow.floor) &&
      d.readyWindow.seats &&
      typeof d.readyWindow.seats === 'object' &&
      Object.entries(d.readyWindow.seats).every(
        ([seat, value]) => seatIds.has(seat) && revision(value),
      ),
    'damaged-save',
  );
  requireThat(
    Array.isArray(d.history) &&
      new Set(d.history.map((h) => h.id)).size === d.history.length &&
      d.endReason !== '房主结束' &&
      (d.botError === null || typeof d.botError === 'string') &&
      (d.endReason === null || typeof d.endReason === 'string'),
    'damaged-save',
  );
  const botSeats = d.seats.filter((s) => s.controller === 'bot');
  const botIds = new Set(botSeats.map((s) => s.id));
  const levels =
    strategy && botSeats.length
      ? botDifficultiesForMatch(
          strategy,
          d.seats.length,
          d.gameSetup ?? rules?.setup?.defaults,
        )
      : [];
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
    for (const seat of botSeats) {
      const b = snap.bots[seat.id];
      requireThat(
        b && b.id === strategy.id && b.version === strategy.version,
        'incompatible-strategy',
      );
      requireThat(
        b.difficulty !== undefined &&
          levels.includes(b.difficulty) &&
          b.difficulty === seat.botDifficulty,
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
      Object.keys(snap.bots).every((s) => botIds.has(s)),
      'damaged-save',
    );
    requireThat(
      rules.decisions(snap.state).every((p) => seatIds.has(p.seatId)),
      'damaged-save',
    );
  };
  requireThat(
    d.snapshot === null ||
      (d.snapshot !== undefined && typeof d.snapshot === 'object'),
    'damaged-save',
  );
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
        (h.seatId == null || seatIds.has(h.seatId)) &&
        (h.roundNumber === undefined ||
          (Number.isSafeInteger(h.roundNumber) && h.roundNumber > 0)) &&
        typeof h.label === 'string' &&
        typeof h.revealedInformation === 'boolean',
      'damaged-save',
    );
    validateSnapshot(h.before);
  }
  validateReceipts(d.receipts);
  requireThat(
    d.sessionReceipts !== undefined &&
      d.sessionReceipts !== null &&
      typeof d.sessionReceipts === 'object' &&
      !Array.isArray(d.sessionReceipts) &&
      Object.keys(d.sessionReceipts).length <= 128,
    'damaged-save',
  );
  for (const [key, receipt] of Object.entries(d.sessionReceipts))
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
  requireThat(
    d.transferRequests !== undefined &&
      d.transferRequests !== null &&
      typeof d.transferRequests === 'object' &&
      !Array.isArray(d.transferRequests) &&
      Object.keys(d.transferRequests).length <= 128,
    'damaged-save',
  );
  for (const [key, request] of Object.entries(d.transferRequests)) {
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
  return d;
}
