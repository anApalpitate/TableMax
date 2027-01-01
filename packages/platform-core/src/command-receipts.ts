import type { Command, CommandReply } from '@tablemax/protocol';
import type { Save } from './model';
import { requireThat } from './errors';

const instanceChangingCommands = new Set<Command['command']['type']>([
  'end',
  'new-room',
  'replay',
  'select-game',
  'select-variant',
  'remove-seat',
]);

// A lost acknowledgment may describe the previous instance, but only
// the very operation that replaced it can cross that boundary.
export function lookupReceipt(
  data: Save,
  envelope: Command,
  key: string,
  fingerprint: string,
): CommandReply | undefined {
  const receipt = data.receipts[key];
  if (envelope.instanceId !== data.instanceId) {
    requireThat(
      instanceChangingCommands.has(envelope.command.type) &&
        receipt?.fingerprint === fingerprint,
      'stale-instance',
    );
  } else {
    requireThat(envelope.branch === data.branch, 'stale-branch');
    if (!receipt) return;
    requireThat(receipt.fingerprint === fingerprint, 'action-id-conflict');
  }
  return { ...receipt.reply };
}

// Keep the immutable receipt separate from the in-process caller's reply.
export function recordReceipt(
  data: Save,
  key: string,
  fingerprint: string,
): CommandReply {
  const reply = {
    ok: true as const,
    revision: data.revision,
    branch: data.branch,
  };
  data.receipts[key] = { fingerprint, reply };
  return { ...reply };
}
