import { CommandSchema, type Command, type RoomView } from '@tablemax/protocol';

/** Verification codes and local learning settings belong to platform controls. */
export function tableProjection(view: RoomView) {
  const projection = { ...view };
  delete projection.transferRequests;
  delete projection.botLearning;
  return projection;
}

/** Retain the original revision. Only the server knows which earlier
 * revisions still belong to the same simultaneous decision window. */
export function tableCommand(
  snapshot: RoomView,
  current: RoomView | null,
  action: unknown,
  actionId: string,
): Command | null {
  if (
    !current ||
    !current.game ||
    !current.gameView ||
    current.status === 'lobby' ||
    snapshot.status !== current.status ||
    snapshot.paused ||
    current.paused ||
    current.botError ||
    snapshot.self.role !== current.self.role ||
    snapshot.self.seatId !== current.self.seatId ||
    snapshot.game?.id !== current.game.id ||
    snapshot.game.variantId !== current.game.variantId ||
    snapshot.game.releaseRef !== current.game.releaseRef ||
    snapshot.instanceId !== current.instanceId ||
    snapshot.branch !== current.branch ||
    snapshot.decisionId !== current.decisionId ||
    snapshot.selectionToken !== current.selectionToken
  )
    return null;

  try {
    const matches = (choice: unknown) =>
      JSON.stringify(choice) === JSON.stringify(action);
    const lifecycle = snapshot.lifecycleActions.some(matches);
    if (lifecycle) {
      if (
        current.self.role === 'public' ||
        !snapshot.capabilities.control ||
        !current.capabilities.control ||
        snapshot.revision !== current.revision ||
        !current.lifecycleActions.some(matches)
      )
        return null;
    } else if (
      current.self.role !== 'player' ||
      !current.self.seatId ||
      current.status !== 'playing' ||
      !current.decisionId
    )
      return null;

    // Parse into a separate JSON envelope. Mutating a draft while confirmation
    // is pending cannot change the payload subsequently used for a status check.
    const parsed = CommandSchema.safeParse({
      actionId,
      instanceId: snapshot.instanceId,
      branch: snapshot.branch,
      revision: snapshot.revision,
      command: lifecycle
        ? { type: 'lifecycle', action }
        : { type: 'game', decisionId: snapshot.decisionId, action },
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** One outstanding command per private room session, including legacy clients.
 * A timeout, a newer projection and an unknown status are all non-terminal. */
export class PendingCommand {
  envelope: Command | null = null;
  private resolve: ((saved: boolean) => void) | undefined;
  private unknown = false;

  begin(envelope: Command, resolve?: (saved: boolean) => void) {
    if (this.envelope !== envelope) {
      this.cancel();
      this.envelope = envelope;
      this.resolve = resolve;
    }
    this.unknown = false;
  }

  status(envelope: Command, status: 'unknown' | 'processing') {
    if (this.envelope === envelope) this.unknown = status === 'unknown';
  }

  get needsStatusCheck() {
    return Boolean(this.resolve) && !this.unknown;
  }

  finish(envelope: Command, saved: boolean) {
    if (this.envelope !== envelope) return;
    this.resolve?.(saved);
    this.resolve = undefined;
    this.envelope = null;
  }

  cancel() {
    if (this.envelope) this.finish(this.envelope, false);
  }
}
