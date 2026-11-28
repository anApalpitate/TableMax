import type { RoomProjection } from '@tablemax/protocol';
import type { Socket } from 'socket.io';

/** At most one replaceable view waits for the next Engine.IO poll. */
export class RoomViewDelivery {
  private pending: RoomProjection | undefined;
  private key?: string;
  private readonly polling;
  private readonly ready = () => {
    if (this.polling.writable) this.flush();
  };
  private readonly upgrade = () => {
    this.polling.off('ready', this.ready);
    this.flush();
  };

  constructor(
    private readonly socket: Socket,
    private readonly authorized: (projection: RoomProjection) => boolean,
  ) {
    this.polling = socket.conn.transport;
    this.polling.on('ready', this.ready);
    socket.conn.once('upgrade', this.upgrade);
    socket.once('disconnect', () => {
      this.pending = undefined;
      this.polling.off('ready', this.ready);
      socket.conn.off('upgrade', this.upgrade);
    });
  }

  publish(projection: RoomProjection, priority = false) {
    if (this.socket.conn.transport !== this.polling) {
      this.socket.emit('room:view', projection);
      return;
    }
    const { stamp, syncHint, view } = projection;
    const key = JSON.stringify([
      stamp.serverSessionId,
      stamp.instanceId,
      stamp.branch,
      view.self.role,
      view.self.seatId,
      view.ownerSeatId,
      view.capabilities.manage,
      view.capabilities.control,
      view.capabilities.manageSeats,
      view.status,
      view.paused,
      view.restored,
      view.playMode,
      view.game?.id,
      view.game?.variantId,
      view.game?.releaseRef,
      syncHint,
    ]);
    const replaceable = !priority && this.key === key;
    this.key = key;
    this.pending = undefined;
    if (replaceable && !this.polling.writable) {
      this.pending = projection;
    } else {
      this.socket.emit('room:view', projection);
    }
  }

  /** Preserve ordering ahead of a separate event or command receipt. */
  flush() {
    const pending = this.pending;
    this.pending = undefined;
    if (!pending || !this.socket.connected) return;
    if (this.authorized(pending)) this.socket.emit('room:view', pending);
    else {
      this.socket.emit('room:revoked');
      this.socket.disconnect(true);
    }
  }
}
