import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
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
  private writable = false;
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
        this.writable = true;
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
    for (const row of this.database
      .prepare('SELECT data FROM saves UNION ALL SELECT data FROM journal')
      .all()) {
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
    if (!this.writable) {
      this.database.close();
      this.database = new DatabaseSync(this.path);
      validateDatabaseIdentity(this.database, this.identity, ROOM_FORMAT);
      this.database.exec(
        'PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;',
      );
      this.writable = true;
      this.writer = new SaveStorageWriter(this.database);
    }
    this.writer!.write(value, extras);
  }
  close() {
    this.database.close();
  }
}
