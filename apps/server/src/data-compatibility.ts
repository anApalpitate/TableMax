import { createHash } from 'node:crypto';
import {
  closeSync,
  copyFileSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DataIdentitySchema, type DataIdentity } from '@tablemax/protocol';
import type { Save } from '@tablemax/platform-core';
import project from '../../../package.json';
import { productInput } from './product-input.mjs';
import { readCurrentSave, storageHash } from './save-codec.mjs';

export const DATA_IDENTITY_FILE = '.tablemax-data.json';
export const FOUNDATION_FORMAT = 2;
export const ROOM_FORMAT = 3;

const identityKeys =
  'buildSha256,buildVersion,foundationFormat,roomFormat,schemaVersion';
const digest = /^[a-f0-9]{64}$/;

export type DataCompatibilityReason =
  | 'data-origin-missing'
  | 'data-origin-ambiguous'
  | 'data-origin-incompatible'
  | 'data-format-future'
  | 'data-release-mismatch'
  | 'data-payload-invalid'
  | 'incompatible-save-database'
  | 'damaged-save-database'
  | 'data-directory-in-use';

export class DataCompatibilityError extends Error {
  constructor(
    readonly reason: DataCompatibilityReason,
    cause?: unknown,
  ) {
    super(reason, { cause });
  }
}

function reject(reason: DataCompatibilityReason, cause?: unknown): never {
  throw new DataCompatibilityError(reason, cause);
}

const sourceIdentities = new Map<'standard' | 'dual', DataIdentity>();
/** The native host supplies a verified complete payload identity. Bare source and
 * standalone service entry points have their own exact code identity. */
export function defaultDataIdentity(
  profile: 'standard' | 'dual' = 'standard',
): DataIdentity {
  const prior = sourceIdentities.get(profile);
  if (prior) return prior;
  let version = project.version;
  const hash = createHash('sha256');
  function addFile(path: string, name: string) {
    hash.update(name + '\0');
    hash.update(readFileSync(path));
    hash.update('\0');
  }
  function addTree(path: string, name: string, sourceOnly: boolean) {
    const stats = lstatSync(path, { throwIfNoEntry: false });
    if (!stats) return;
    if (stats.isDirectory()) {
      for (const child of readdirSync(path).sort()) {
        if (
          ['node_modules', 'assets', 'fixtures', '.git', 'dist'].includes(child)
        )
          continue;
        addTree(join(path, child), name + '/' + child, sourceOnly);
      }
    } else if (
      stats.isFile() &&
      (!sourceOnly ||
        (/\.(?:ts|tsx|js|mjs|json)$/.test(name) && !/\.test\./.test(name)))
    ) {
      addFile(path, name);
    }
  }
  if (
    typeof __filename === 'string' &&
    __filename.endsWith('.cjs') &&
    lstatSync(__filename, { throwIfNoEntry: false })?.isFile()
  ) {
    addFile(__filename, 'server.cjs');
    for (const name of ['modules.json', 'games', 'bots', 'preinstalled-games'])
      addTree(join(__dirname, name), name, false);
  } else {
    const root = resolve('.');
    if (
      !lstatSync(join(root, 'apps/server/src/entry.ts'), {
        throwIfNoEntry: false,
      })?.isFile() ||
      !lstatSync(join(root, 'packages/platform-core/src/room.ts'), {
        throwIfNoEntry: false,
      })?.isFile()
    )
      reject('data-origin-ambiguous');
    if (profile === 'dual') {
      const source = productInput(readFileSync(join(root, 'package.json')));
      version = source.version;
      hash.update('package.json\0' + source.input + '\0');
    } else {
      addFile(join(root, 'package.json'), 'package.json');
    }
    for (const name of [
      'pnpm-lock.yaml',
      'apps/server/src',
      'packages/platform-core/src',
      'packages/protocol/src',
      'packages/game-sdk/src',
      'games',
    ])
      addTree(join(root, name), name, name !== 'pnpm-lock.yaml');
  }
  const sourceIdentity = {
    buildVersion: version + '.0',
    buildSha256: hash.digest('hex'),
  };
  sourceIdentities.set(profile, sourceIdentity);
  return sourceIdentity;
}

function origin(identity: DataIdentity) {
  return {
    schemaVersion: 1,
    ...DataIdentitySchema.parse(identity),
    foundationFormat: FOUNDATION_FORMAT,
    roomFormat: ROOM_FORMAT,
  };
}

function isSameOrigin(value: unknown, identity: DataIdentity) {
  return (
    DataIdentitySchema.safeParse(value).success &&
    (value as DataIdentity).buildVersion === identity.buildVersion &&
    (value as DataIdentity).buildSha256 === identity.buildSha256
  );
}

function parseMarker(path: string, identity: DataIdentity) {
  const stats = lstatSync(path, { throwIfNoEntry: false });
  if (!stats) return false;
  if (!stats.isFile() || stats.isSymbolicLink() || stats.size > 1024)
    reject('data-origin-ambiguous');
  const bytes = readFileSync(path, 'utf8');
  let value;
  try {
    value = JSON.parse(bytes);
    // The marker is written by this service and has only scalar values. Reject
    // duplicate JSON keys and escaped look-alikes instead of choosing a winner.
    if (bytes.replace(/\s/g, '') !== JSON.stringify(value))
      reject('data-origin-ambiguous');
  } catch (error) {
    reject('data-origin-ambiguous', error);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    reject('data-origin-ambiguous');
  if (
    value.schemaVersion > 1 ||
    value.foundationFormat > FOUNDATION_FORMAT ||
    value.roomFormat > ROOM_FORMAT
  )
    reject('data-format-future');
  if (
    Object.keys(value).sort().join(',') !== identityKeys ||
    value.schemaVersion !== 1 ||
    !DataIdentitySchema.safeParse({
      buildVersion: value.buildVersion,
      buildSha256: value.buildSha256,
    }).success
  )
    reject('data-origin-ambiguous');
  if (
    value.foundationFormat !== FOUNDATION_FORMAT ||
    value.roomFormat !== ROOM_FORMAT
  )
    reject('incompatible-save-database');
  if (
    !isSameOrigin(
      { buildVersion: value.buildVersion, buildSha256: value.buildSha256 },
      identity,
    )
  )
    reject('data-origin-incompatible');
  return true;
}

const databases = ['foundation.sqlite', 'room.sqlite'] as const;
const sideFiles = ['', '-wal', '-shm', '-journal'];

/** SQLite may ignore an invalid WAL and read an older checkpointed database.
 * Verify its header and committed frames on the disposable copy before opening it.
 * Stale frames from a previous salt and an incomplete uncommitted tail are valid
 * crash-recovery cases; a corrupted complete commit is not. */
function validateWal(path: string, progress?: () => void) {
  const size = lstatSync(path).size;
  if (!size) return;
  const file = openSync(path, 'r');
  try {
    const header = Buffer.alloc(32);
    if (readSync(file, header, 0, header.length, null) !== header.length)
      reject('damaged-save-database');
    const magic = header.readUInt32BE(0);
    const pageSize = header.readUInt32BE(8);
    if (
      (magic !== 0x377f0682 && magic !== 0x377f0683) ||
      header.readUInt32BE(4) !== 3007000 ||
      pageSize < 512 ||
      pageSize > 65536 ||
      (pageSize & (pageSize - 1)) !== 0
    )
      reject('damaged-save-database');
    const littleEndian = magic === 0x377f0682;
    let first = 0,
      second = 0;
    function checksum(bytes: Buffer, length = bytes.length) {
      for (let offset = 0; offset < length; offset += 8) {
        const a = littleEndian
          ? bytes.readUInt32LE(offset)
          : bytes.readUInt32BE(offset);
        const b = littleEndian
          ? bytes.readUInt32LE(offset + 4)
          : bytes.readUInt32BE(offset + 4);
        first = (first + a + second) >>> 0;
        second = (second + b + first) >>> 0;
      }
    }
    checksum(header, 24);
    if (first !== header.readUInt32BE(24) || second !== header.readUInt32BE(28))
      reject('damaged-save-database');
    const frame = Buffer.alloc(24),
      page = Buffer.alloc(pageSize);
    const frameSize = 24 + pageSize;
    let invalidTail = false;
    for (let offset = 32; offset + frameSize <= size; offset += frameSize) {
      if (
        readSync(file, frame, 0, 24, null) !== 24 ||
        readSync(file, page, 0, pageSize, null) !== pageSize
      )
        reject('damaged-save-database');
      if (!frame.subarray(8, 16).equals(header.subarray(16, 24))) break;
      if (!invalidTail) {
        checksum(frame, 8);
        checksum(page);
        invalidTail =
          frame.readUInt32BE(0) === 0 ||
          first !== frame.readUInt32BE(16) ||
          second !== frame.readUInt32BE(20);
      }
      if (invalidTail && frame.readUInt32BE(4) !== 0)
        reject('damaged-save-database');
      progress?.();
    }
  } finally {
    closeSync(file);
  }
}

function persistedState(name: string) {
  return (
    /^\.?tablemax-data\./i.test(name) ||
    /^(?:foundation|room)\.sqlite(?:$|[-.])/i.test(name) ||
    /^room-v\d+-/i.test(name) ||
    /^(?:desktop|learning|logs|desktop-check\.json)$/i.test(name) ||
    /^(?:display|network)-settings(?:[.-]|$)/i.test(name)
  );
}

function signatures(root: string) {
  const directory = lstatSync(root, { throwIfNoEntry: false });
  if (!directory) return 'absent';
  if (!directory.isDirectory() || directory.isSymbolicLink())
    reject('data-origin-ambiguous');
  const entries = readdirSync(root).filter(persistedState).sort();
  return JSON.stringify(
    entries.map((name) => {
      const stats = lstatSync(join(root, name), { bigint: true });
      return [
        name,
        stats.dev.toString(),
        stats.ino.toString(),
        stats.size.toString(),
        stats.mtimeNs.toString(),
        stats.ctimeNs.toString(),
        stats.isFile(),
        stats.isSymbolicLink(),
      ];
    }),
  );
}

export function createDatabaseIdentity(
  database: DatabaseSync,
  identity: DataIdentity,
  version: number,
) {
  database.exec(
    `CREATE TABLE data_identity (id INTEGER PRIMARY KEY CHECK(id=1), build_version TEXT NOT NULL, build_sha256 TEXT NOT NULL) STRICT; PRAGMA user_version=${version};`,
  );
  database
    .prepare('INSERT INTO data_identity VALUES(1,?,?)')
    .run(identity.buildVersion, identity.buildSha256);
}

export function validateDatabaseIdentity(
  database: DatabaseSync,
  identity: DataIdentity,
  version: number,
) {
  const actual = Number(
    database.prepare('PRAGMA user_version').get()?.user_version,
  );
  if (actual > version) reject('data-format-future');
  if (actual !== version) reject('incompatible-save-database');
  if (
    !database
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='data_identity'",
      )
      .get()
  )
    reject('data-origin-ambiguous');
  const rows = database
    .prepare('SELECT id,build_version,build_sha256 FROM data_identity')
    .all();
  if (rows.length !== 1 || rows[0]?.id !== 1) reject('data-origin-ambiguous');
  const data = {
    buildVersion: rows[0].build_version,
    buildSha256: rows[0].build_sha256,
  };
  if (!DataIdentitySchema.safeParse(data).success)
    reject('data-origin-ambiguous');
  if (!isSameOrigin(data, identity)) reject('data-origin-incompatible');
}

export type SaveBinding = Pick<Save, 'manifest' | 'variantId' | 'releaseRef'>;
interface RoomInspection {
  current: Save | null;
  bindings: SaveBinding[];
  avatars: Map<string, Uint8Array>;
}

export interface DataInspection extends RoomInspection {
  status: 'empty' | 'compatible';
  signature: string;
}

function* storedRows(database: DatabaseSync, query: string) {
  const statement = database.prepare(query);
  yield* statement.iterate();
  // Node 22.14 iterators do not retain their StatementSync while reading rows.
  return statement;
}

function validateRoom(
  database: DatabaseSync,
  progress?: () => void,
): RoomInspection {
  if (database.prepare('PRAGMA foreign_key_check').get())
    reject('damaged-save-database');
  type Node = { previous: string | null; instance?: string; depth?: number };
  const checkpoints = new Map<string, Node>();
  const receipts = new Map<string, Node>();
  for (const row of storedRows(
    database,
    'SELECT id,instance,checkpoint_id,previous,data FROM checkpoint_nodes',
  )) {
    const checkpoint = JSON.parse(String(row.data));
    if (
      typeof row.id !== 'string' ||
      typeof row.instance !== 'string' ||
      storageHash(
        JSON.stringify({
          instance: row.instance,
          previous: row.previous,
          data: row.data,
        }),
      ) !== row.id ||
      !checkpoint ||
      checkpoint.id !== row.checkpoint_id
    )
      reject('damaged-save-database');
    checkpoints.set(row.id, {
      previous: row.previous as string | null,
      instance: row.instance,
    });
    progress?.();
  }
  for (const row of storedRows(
    database,
    'SELECT id,previous,data FROM receipt_nodes',
  )) {
    const delta = JSON.parse(String(row.data));
    if (
      typeof row.id !== 'string' ||
      !delta?.set ||
      typeof delta.set !== 'object' ||
      Array.isArray(delta.set) ||
      !Array.isArray(delta.deleted) ||
      delta.deleted.some((key: unknown) => typeof key !== 'string') ||
      storageHash(
        JSON.stringify({ previous: row.previous, data: row.data }),
      ) !== row.id
    )
      reject('damaged-save-database');
    receipts.set(row.id, { previous: row.previous as string | null });
    progress?.();
  }
  function depth(
    nodes: Map<string, Node>,
    start: string | null,
    instance?: string,
  ) {
    const pending: Node[] = [];
    const seen = new Set<string>();
    let head = start;
    let count = 0;
    while (head !== null) {
      const node = nodes.get(head);
      if (!node || seen.has(head) || node.instance !== instance)
        reject('damaged-save-database');
      if (node.depth !== undefined) {
        count = node.depth;
        break;
      }
      seen.add(head);
      pending.push(node);
      head = node.previous;
    }
    for (const node of pending.reverse()) node.depth = ++count;
    return count;
  }
  for (const [id, node] of checkpoints) depth(checkpoints, id, node.instance);
  for (const id of receipts.keys()) depth(receipts, id);
  const bindings = new Map<string, SaveBinding>();
  function validateEnvelope(
    raw: unknown,
    instance?: unknown,
    revision?: unknown,
  ) {
    const stored = JSON.parse(String(raw));
    if (stored?._storage > 2 || stored?.value?.formatVersion > 1)
      reject('data-format-future');
    const value = stored?.value as Save | undefined;
    if (
      stored?._storage !== 2 ||
      !value ||
      value.formatVersion !== 1 ||
      typeof value.instanceId !== 'string' ||
      !Number.isSafeInteger(value.revision) ||
      value.revision < 0 ||
      !Number.isSafeInteger(value.branch) ||
      value.branch < 0 ||
      !['lobby', 'playing', 'ended'].includes(value.status) ||
      !Array.isArray(value.seats) ||
      typeof value.paused !== 'boolean' ||
      typeof value.joinOpen !== 'boolean' ||
      (instance !== undefined &&
        (instance !== value.instanceId || revision !== value.revision)) ||
      !Number.isSafeInteger(stored.historyLength) ||
      stored.historyLength < 0 ||
      stored.historyLength !==
        depth(checkpoints, stored.historyHead, value.instanceId) ||
      typeof stored.hasSessionReceipts !== 'boolean'
    )
      reject('damaged-save-database');
    depth(receipts, stored.receiptsHead);
    depth(receipts, stored.sessionReceiptsHead);
    if (value.manifest !== null) {
      if (
        !value.manifest ||
        typeof value.manifest.id !== 'string' ||
        (value.releaseRef !== undefined && !digest.test(value.releaseRef)) ||
        (value.variantId !== undefined && typeof value.variantId !== 'string')
      )
        reject('damaged-save-database');
      const binding: SaveBinding = {
        manifest: value.manifest,
        ...(value.variantId !== undefined
          ? { variantId: value.variantId }
          : {}),
        ...(value.releaseRef !== undefined
          ? { releaseRef: value.releaseRef }
          : {}),
      };
      bindings.set(JSON.stringify(binding), binding);
    } else if (
      value.releaseRef !== undefined ||
      value.variantId !== undefined
    ) {
      reject('data-release-mismatch');
    }
  }
  const currentRow = database
    .prepare('SELECT data FROM saves WHERE id=1')
    .get();
  if (currentRow) {
    validateEnvelope(currentRow.data);
    const value = JSON.parse(String(currentRow.data)).value;
    const journalRow = database
      .prepare('SELECT data FROM journal WHERE instance=? AND revision=?')
      .get(value.instanceId, value.revision);
    if (!journalRow || journalRow.data !== currentRow.data)
      reject('damaged-save-database');
  } else if (database.prepare('SELECT 1 FROM journal LIMIT 1').get())
    reject('damaged-save-database');
  for (const row of storedRows(
    database,
    'SELECT instance,revision,data FROM journal',
  )) {
    validateEnvelope(row.data, row.instance, row.revision);
    progress?.();
  }
  const current = readCurrentSave(database) as Save | null;
  const avatars = new Map<string, Uint8Array>();
  for (const seat of current?.seats ?? []) {
    if (!seat.avatarId?.startsWith('custom-')) continue;
    const row = database
      .prepare('SELECT png FROM avatar_images WHERE id=?')
      .get(seat.avatarId);
    if (
      !row ||
      !(row.png instanceof Uint8Array) ||
      'custom-' + createHash('sha256').update(row.png).digest('hex') !==
        seat.avatarId
    )
      reject('damaged-save-database', new Error('damaged-avatar-image'));
    avatars.set(seat.avatarId, row.png);
  }
  return { current, bindings: [...bindings.values()], avatars };
}

/** SQLite may create/recover WAL and SHM even through a read-only connection.
 * Inspect disposable copies before opening any real database or writing settings. */
export function inspectDataDirectory(
  dataDir: string,
  identity: DataIdentity,
  progress?: () => void,
): DataInspection {
  const initial = signatures(dataDir);
  const marker = join(dataDir, DATA_IDENTITY_FILE);
  const marked = parseMarker(marker, identity);
  const empty: RoomInspection = {
    current: null,
    bindings: [],
    avatars: new Map(),
  };
  if (!marked) {
    if (initial !== 'absent' && initial !== '[]') reject('data-origin-missing');
    return { ...empty, status: 'empty', signature: initial };
  }
  const names = readdirSync(dataDir);
  if (
    names.some((name) =>
      /^room\.sqlite\.migration\b|^room-v\d+-staging-/i.test(name),
    )
  )
    reject('data-origin-ambiguous');
  if (
    names.some((name) =>
      /^(?:desktop|learning|logs|display-settings|network-settings)/i.test(
        name,
      ),
    ) &&
    (!names.some((name) => name === 'room.sqlite') ||
      !names.some((name) => name === 'foundation.sqlite'))
  )
    reject('damaged-save-database');
  let inspection = empty;
  const scratch = mkdtempSync(join(tmpdir(), 'tablemax-data-preflight-'));
  try {
    for (const [index, file] of databases.entries()) {
      const present = sideFiles.filter((suffix) =>
        lstatSync(join(dataDir, file + suffix), { throwIfNoEntry: false }),
      );
      if (!present.length) continue;
      if (!present.includes('')) reject('data-origin-ambiguous');
      progress?.();
      for (const suffix of present) {
        const source = join(dataDir, file + suffix);
        const stats = lstatSync(source);
        if (!stats.isFile() || stats.isSymbolicLink())
          reject('data-origin-ambiguous');
        // SHM is a transient read index. Rebuild it in the isolated copy.
        if (suffix !== '-shm') {
          const destination = join(scratch, file + suffix);
          copyFileSync(source, destination);
          if (suffix === '-wal') validateWal(destination, progress);
          if (suffix === '-journal' && stats.size > 0)
            reject('damaged-save-database');
        }
      }
      const database = new DatabaseSync(join(scratch, file));
      try {
        validateDatabaseIdentity(
          database,
          identity,
          index === 0 ? FOUNDATION_FORMAT : ROOM_FORMAT,
        );
        if (database.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok')
          reject('damaged-save-database');
        if (index === 0) {
          const row = database
            .prepare("SELECT value FROM foundation WHERE key='starts'")
            .get();
          if (
            row &&
            (!Number.isSafeInteger(row.value) || Number(row.value) < 1)
          )
            reject('damaged-save-database');
        } else inspection = validateRoom(database, progress);
      } finally {
        database.close();
      }
    }
  } catch (error) {
    if (signatures(dataDir) !== initial) reject('data-directory-in-use', error);
    if (error instanceof DataCompatibilityError) throw error;
    reject('damaged-save-database', error);
  } finally {
    if (
      dirname(resolve(scratch)) === resolve(tmpdir()) &&
      basename(scratch).startsWith('tablemax-data-preflight-')
    )
      rmSync(scratch, { recursive: true, force: true });
  }
  if (signatures(dataDir) !== initial) reject('data-directory-in-use');
  return { ...inspection, status: 'compatible', signature: initial };
}

/** Claim only an inspected empty location. An existing origin is never rewritten. */
export function prepareDataDirectory(
  dataDir: string,
  identity: DataIdentity,
  inspected = inspectDataDirectory(dataDir, identity),
) {
  if (signatures(dataDir) !== inspected.signature)
    reject('data-directory-in-use');
  if (inspected.status === 'compatible') return;
  mkdirSync(dataDir, { recursive: true });
  const marker = join(dataDir, DATA_IDENTITY_FILE);
  let file: number;
  try {
    file = openSync(marker, 'wx');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      reject('data-directory-in-use');
    throw error;
  }
  try {
    writeFileSync(file, JSON.stringify(origin(identity)) + '\n');
    fsyncSync(file);
  } finally {
    closeSync(file);
  }
}
