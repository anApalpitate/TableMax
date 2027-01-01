import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { existsSync, lstatSync } from 'node:fs';
import type { Save, SaveExtras, SaveRepository } from '@tablemax/platform-core';
import type { DataIdentity } from '@tablemax/protocol';
import { readCurrentSave } from './save-audit';
import { createSaveStorage, SaveStorageWriter } from './save-storage';
import {
  defaultDataIdentity,
  prepareDataDirectory,
  ROOM_FORMAT,
  validateDatabaseIdentity,
} from './data-compatibility';

export class SqliteSaveRepository implements SaveRepository {
  private database: DatabaseSync;
  private path: string;
  private writer: SaveStorageWriter | undefined;
  constructor(
    dataDir: string,
    private readonly identity: DataIdentity = defaultDataIdentity(),
    prepared = false,
  ) {
    if (!prepared) prepareDataDirectory(dataDir, identity);
    const path = join(dataDir, 'room.sqlite');
    this.path = path;
    const existing = existsSync(path);
    this.database = new DatabaseSync(path, { readOnly: existing });
    try {
      if (existing)
        validateDatabaseIdentity(this.database, identity, ROOM_FORMAT);
      else if (
        this.database.prepare('PRAGMA user_version').get()?.user_version !== 0
      )
        throw new Error('data-origin-ambiguous');
      if (
        this.database.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok'
      )
        throw new Error('damaged-save-database');
      if (existing) {
        // Validate without touching the original file. Opening the write handle
        // performs no schema or journal mutations before game compatibility checks.
        this.database.prepare('SELECT data FROM saves WHERE id=1').get();
        this.database
          .prepare('SELECT instance,revision FROM journal LIMIT 1')
          .get();
      } else {
        this.database.exec(
          'PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;',
        );
        createSaveStorage(this.database, identity);
        this.writer = new SaveStorageWriter(this.database);
      }
    } catch (error) {
      this.database.close();
      throw error;
    }
  }
  load(): unknown | null {
    return readCurrentSave(this.database);
  }
  referencedReleases(): string[] {
    const refs = new Set<string>();
    const entries = this.database.prepare(
      'SELECT data FROM saves UNION ALL SELECT data FROM journal',
    );
    for (const row of entries.iterate()) {
      const stored = JSON.parse(String(row.data));
      const ref = stored.value?.releaseRef;
      if (typeof ref === 'string' && /^[a-f0-9]{64}$/.test(ref)) refs.add(ref);
    }
    return [...refs];
  }
  getAvatar(id: string): Uint8Array | null {
    const row = this.database
      .prepare('SELECT png FROM avatar_images WHERE id=?')
      .get(id);
    return row ? (row.png as Uint8Array) : null;
  }
  save(value: Save, extras?: SaveExtras) {
    if (!this.writer) {
      // Keep the validated reader usable until the write connection and all
      // its receipt/checkpoint state have been initialized successfully.
      if (!lstatSync(this.path).isFile()) throw Error('damaged-save-database');
      const writable = new DatabaseSync(this.path);
      try {
        validateDatabaseIdentity(writable, this.identity, ROOM_FORMAT);
        writable.exec(
          'PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;',
        );
        const writer = new SaveStorageWriter(writable);
        this.database.close();
        this.database = writable;
        this.writer = writer;
      } catch (error) {
        writable.close();
        throw error;
      }
    }
    this.writer.write(value, extras);
  }
  close() {
    this.database.close();
  }
}
