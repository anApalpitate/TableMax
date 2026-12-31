import assert from 'node:assert/strict';
import { fileRecord } from '../runner/evidence.mjs';

// Agree on the required pair before choosing a local executable or evidence.
// Each machine must construct its own plan, using its own frozen bytes.
export function restorePlan(root, target, snapshotPath, test) {
  const obligations = ['win32-x64', 'darwin-arm64'].map((machine) => ({
    id: machine + '/restore-all',
    target: machine,
    mode: 'automatic',
    risk: 'host',
    inputs: [
      machine === 'win32-x64'
        ? 'Windows development runtime'
        : 'Apple Silicon development runtime',
    ],
  }));
  const here = obligations.find((item) => item.target === target);
  assert(here && test.id === here.id);
  return {
    scope: 'full',
    target,
    tests: [test],
    inputs: [fileRecord(root, snapshotPath)],
    obligations,
    blocked: [],
    pending: obligations.filter((item) => item.target !== target),
    verified: false,
  };
}
