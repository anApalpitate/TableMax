import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DataIdentity } from '@tablemax/protocol';
import {
  createDatabaseIdentity,
  defaultDataIdentity,
  FOUNDATION_FORMAT,
  prepareDataDirectory,
  validateDatabaseIdentity,
} from './data-compatibility';

export function openFoundationDatabase(
  dataDir: string,
  identity: DataIdentity = defaultDataIdentity(),
  prepared = false,
) {
  if (!prepared) prepareDataDirectory(dataDir, identity);
  const path = join(dataDir, 'foundation.sqlite');
  const existing = existsSync(path);
  const database = new DatabaseSync(path);
  function transaction<T>(action: () => T): T {
    database.exec('BEGIN IMMEDIATE');
    try {
      const value = action();
      database.exec('COMMIT');
      return value;
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  }

  try {
    // Keep one service authoritative for D across Windows sessions and even
    // frozen portable versions, which also open this database before saves.
    // Set the mode before the first WAL access. ROLLBACK releases the validation
    // transaction but EXCLUSIVE keeps its locks until this connection closes.
    database.exec('PRAGMA locking_mode=EXCLUSIVE; BEGIN EXCLUSIVE;');
    if (existing)
      validateDatabaseIdentity(database, identity, FOUNDATION_FORMAT);
    else if (database.prepare('PRAGMA user_version').get()?.user_version !== 0)
      throw new Error('data-origin-ambiguous');
    database.exec('ROLLBACK;');
    database.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
    if (!existing) {
      database.exec('BEGIN IMMEDIATE');
      database.exec(
        'CREATE TABLE foundation (key TEXT PRIMARY KEY, value INTEGER NOT NULL) STRICT;',
      );
      createDatabaseIdentity(database, identity, FOUNDATION_FORMAT);
      database.exec('COMMIT');
    }
    const starts = transaction(() => {
      database
        .prepare(
          "INSERT INTO foundation(key,value) VALUES ('starts',1) ON CONFLICT(key) DO UPDATE SET value=value+1",
        )
        .run();
      return Number(
        database
          .prepare("SELECT value FROM foundation WHERE key='starts'")
          .get()?.value,
      );
    });

    return {
      starts,
      version: String(
        database.prepare('SELECT sqlite_version() AS version').get()?.version,
      ),
      database,
      transaction,
      close: () => database.close(),
    };
  } catch (error) {
    database.close();
    const sqliteCode = (error as { errcode?: unknown }).errcode;
    if (typeof sqliteCode === 'number' && [5, 6].includes(sqliteCode & 255))
      throw new Error('data-directory-in-use', { cause: error });
    throw error;
  }
}
