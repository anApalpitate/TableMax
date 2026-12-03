import { createHash } from 'node:crypto';
import {
  lstatSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  unlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import {
  assertLearningBudget,
  learningModelByteLimit,
} from '../../../packages/platform-core/src/learning-storage';
import type { JsonValue } from '@tablemax/game-sdk';
import type {
  BotModelBinding,
  BotModelProvider,
} from '@tablemax/platform-core';

const digest = /^[a-f0-9]{64}$/;
export const botModelEnvelopeByteLimit = 16 * 1024;

export interface ModelEnvelope {
  version: 1;
  binding: BotModelBinding;
  reviews: {
    calibration: string;
    comparison: string;
    runtime: string;
  };
  model: JsonValue;
}

/** Locally promoted data only; game module bytes stay under the game package store. */
export class LocalBotModels implements BotModelProvider {
  private readonly learningDir: string;
  private readonly modelsDir: string;
  private readonly stagingPath: string;

  constructor(
    private readonly dataDir: string,
    private readonly byteLimit = learningModelByteLimit,
  ) {
    this.learningDir = join(dataDir, 'learning');
    this.modelsDir = join(this.learningDir, 'models');
    this.stagingPath = join(this.modelsDir, '.activation-staging.json');
  }

  private readFile(name: string) {
    for (const directory of [this.learningDir, this.modelsDir]) {
      const stats = lstatSync(directory, { throwIfNoEntry: false });
      if (!stats) throw new Error('missing-bot-model');
      if (!stats.isDirectory() || stats.isSymbolicLink())
        throw new Error('incompatible-bot-model');
    }
    const path = join(this.modelsDir, name);
    const stats = lstatSync(path, { throwIfNoEntry: false });
    if (!stats) throw new Error('missing-bot-model');
    if (
      !stats.isFile() ||
      stats.isSymbolicLink() ||
      stats.size > botModelEnvelopeByteLimit
    )
      throw new Error('incompatible-bot-model');
    const bytes = readFileSync(path);
    if (bytes.length > botModelEnvelopeByteLimit)
      throw new Error('incompatible-bot-model');
    return bytes;
  }

  private read(ref: string): ModelEnvelope {
    if (!digest.test(ref)) throw new Error('incompatible-bot-model');
    const bytes = this.readFile(ref + '.json');
    if (createHash('sha256').update(bytes).digest('hex') !== ref)
      throw new Error('incompatible-bot-model');
    try {
      const value = JSON.parse(bytes.toString('utf8')) as ModelEnvelope;
      if (
        value?.version !== 1 ||
        !value.binding ||
        !value.reviews ||
        !digest.test(value.reviews.calibration) ||
        !digest.test(value.reviews.comparison) ||
        !digest.test(value.reviews.runtime) ||
        value.model === undefined
      )
        throw new Error('incompatible-bot-model');
      return value;
    } catch (cause) {
      throw new Error('incompatible-bot-model', { cause });
    }
  }

  private activeRefs(): string[] {
    let bytes: Buffer;
    try {
      bytes = this.readFile('active.json');
    } catch (error) {
      if (error instanceof Error && error.message === 'missing-bot-model')
        return [];
      throw error;
    }
    const index = JSON.parse(bytes.toString('utf8')) as {
      version: number;
      refs: string[];
    };
    if (
      index?.version !== 1 ||
      !Array.isArray(index.refs) ||
      index.refs.length > 32 ||
      new Set(index.refs).size !== index.refs.length ||
      index.refs.some((ref) => typeof ref !== 'string' || !digest.test(ref))
    )
      throw new Error('incompatible-bot-model');
    return index.refs;
  }

  /** The caller verifies the independent promotion reports before invoking this method. */
  promote(envelope: ModelEnvelope): string {
    const parent = lstatSync(this.dataDir, { throwIfNoEntry: false });
    if (!parent?.isDirectory() || parent.isSymbolicLink())
      throw new Error('incompatible-bot-model');
    for (const directory of [this.learningDir, this.modelsDir]) {
      mkdirSync(directory, { recursive: true });
      const existing = lstatSync(directory);
      if (!existing.isDirectory() || existing.isSymbolicLink())
        throw new Error('incompatible-bot-model');
    }
    const bytes = Buffer.from(JSON.stringify(envelope));
    if (
      bytes.length > botModelEnvelopeByteLimit ||
      !digest.test(envelope.reviews.calibration) ||
      !digest.test(envelope.reviews.comparison) ||
      !digest.test(envelope.reviews.runtime)
    )
      throw new Error('incompatible-bot-model');
    const ref = createHash('sha256').update(bytes).digest('hex');
    const path = join(this.modelsDir, ref + '.json');
    this.mutateIndex(() => {
      if (!lstatSync(path, { throwIfNoEntry: false })) {
        assertLearningBudget(this.modelsDir, bytes.length, this.byteLimit);
        this.publish(path, bytes);
      }
      this.load(envelope.binding, ref);
      const existing = this.activeRefs().filter((activeRef) => {
        try {
          return !isDeepStrictEqual(
            this.read(activeRef).binding,
            envelope.binding,
          );
        } catch {
          return true;
        }
      });
      this.updateActive([...existing, ref]);
    });
    return ref;
  }

  deactivate(ref: string): void {
    if (!digest.test(ref)) throw new Error('incompatible-bot-model');
    if (!this.activeRefs().includes(ref)) return;
    this.mutateIndex(() => {
      const refs = this.activeRefs();
      if (refs.includes(ref))
        this.updateActive(refs.filter((active) => active !== ref));
    });
  }

  private mutateIndex(operation: () => void) {
    // An empty database provides an OS-backed writer lock for the existing JSON store.
    // SQLite drops it when the process exits, including an interrupted registration.
    const path = join(this.learningDir, 'model-activation.sqlite');
    const lock = lstatSync(path, { throwIfNoEntry: false });
    if (lock && (!lock.isFile() || lock.size !== 0))
      throw new Error('incompatible-bot-model');
    const database = new DatabaseSync(path);
    try {
      try {
        database.exec('BEGIN IMMEDIATE');
      } catch (error) {
        const errno = (error as { errcode?: unknown }).errcode;
        if (typeof errno === 'number' && [5, 6].includes(errno & 255))
          throw new Error('bot-model-activation-busy', { cause: error });
        throw error;
      }
      const leftover = lstatSync(this.stagingPath, { throwIfNoEntry: false });
      if (leftover) {
        if (!leftover.isFile()) throw new Error('incompatible-bot-model');
        unlinkSync(this.stagingPath);
      }
      operation();
    } finally {
      database.close();
    }
  }

  private updateActive(refs: string[]) {
    if (refs.length > 32) throw new Error('model-activation-limit');
    this.publish(
      join(this.modelsDir, 'active.json'),
      JSON.stringify({ version: 1, refs }),
    );
  }

  private publish(path: string, bytes: Buffer | string) {
    writeFileSync(this.stagingPath, bytes, {
      flag: 'wx',
      flush: true,
    });
    try {
      renameSync(this.stagingPath, path);
    } catch (error) {
      unlinkSync(this.stagingPath);
      throw error;
    }
  }

  active(binding: BotModelBinding): string | undefined {
    try {
      const refs = this.activeRefs();
      const matching = [];
      for (const ref of refs) {
        try {
          if (isDeepStrictEqual(this.read(ref).binding, binding))
            matching.push(ref);
        } catch {
          // A missing candidate cannot affect a new match that has no model binding.
        }
      }
      return matching.length === 1 ? matching[0] : undefined;
    } catch {
      return undefined;
    }
  }

  load(binding: BotModelBinding, ref: string): JsonValue {
    const envelope = this.read(ref);
    if (!isDeepStrictEqual(envelope.binding, binding))
      throw new Error('incompatible-bot-model');
    return envelope.model;
  }
}
