import { serviceDirectory } from '../../../tools/test/fixtures/service-directory';
import { describe, expect, it } from 'vitest';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { DataIdentity, ServiceConfig } from '@tablemax/protocol';
import { RoomCoordinator, type Save } from '@tablemax/platform-core';
import { rules, bot } from '@tablemax/game-template';
import {
  DATA_IDENTITY_FILE,
  defaultDataIdentity,
  inspectDataDirectory,
} from './data-compatibility';
import { createService } from './service';
import { preflightService } from './service-preflight';
import { SqliteSaveRepository } from './save-repository';

const game = { rules, bot };
const origin: DataIdentity = {
  buildVersion: '1.0.9.3',
  buildSha256: 'a'.repeat(64),
};
const other: DataIdentity = {
  buildVersion: '1.0.9.3',
  buildSha256: 'b'.repeat(64),
};

function fixture(dataIdentity = origin): ServiceConfig {
  const root = serviceDirectory('tablemax-origin-');
  const webDir = join(root, 'web');
  mkdirSync(webDir);
  writeFileSync(join(webDir, 'index.html'), '<html>local game fixture</html>');
  return {
    dataDir: join(root, 'data'),
    webDir,
    host: '127.0.0.1',
    port: 0,
    dataIdentity,
  };
}

function snapshot(root: string, prefix = ''): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  for (const name of readdirSync(root).sort()) {
    const path = join(root, name);
    const relative = prefix + name;
    if (statSync(path).isDirectory()) {
      files.set(relative + '/', Buffer.alloc(0));
      for (const [child, bytes] of snapshot(path, relative + '/'))
        files.set(child, bytes);
    } else files.set(relative, readFileSync(path));
  }
  return files;
}

async function saved(config: ServiceConfig) {
  const service = await createService(config, game);
  try {
    const participant = await service.room.join('当前玩家');
    return {
      credential: participant.token,
      view: service.room.view(participant.token),
    };
  } finally {
    await service.close();
  }
}

function changeSave(directory: string, change: (value: Save) => void) {
  const db = new DatabaseSync(join(directory, 'room.sqlite'));
  try {
    const row = db.prepare('SELECT data FROM saves').get()!;
    const stored = JSON.parse(String(row.data));
    change(stored.value as Save);
    const bytes = JSON.stringify(stored);
    db.prepare('UPDATE journal SET data=? WHERE instance=? AND revision=?').run(
      bytes,
      stored.value.instanceId,
      stored.value.revision,
    );
    db.prepare('UPDATE saves SET data=?').run(bytes);
  } finally {
    db.close();
  }
}

describe('version baseline data preflight', () => {
  it('does not claim a fresh directory during preflight; same-build restart and independent new game keep identities isolated', async () => {
    const config = fixture();
    expect((await preflightService(config, game)).inspected.status).toBe(
      'empty',
    );
    expect(existsSync(config.dataDir)).toBe(false);
    const initial = await saved(config);
    const bytes = snapshot(config.dataDir);
    expect((await preflightService(config, game)).inspected.status).toBe(
      'compatible',
    );
    expect(snapshot(config.dataDir)).toEqual(bytes);
    await expect(
      preflightService({ ...config, dataIdentity: other }, game),
    ).rejects.toThrow('data-origin-incompatible');
    await expect(
      createService({ ...config, dataIdentity: other }, game),
    ).rejects.toThrow('data-origin-incompatible');
    await expect(
      createService(
        { ...config, dataIdentity: { ...origin, buildVersion: '1.1.0.0' } },
        game,
      ),
    ).rejects.toThrow('data-origin-incompatible');
    expect(snapshot(config.dataDir)).toEqual(bytes);
    const independent = fixture(other);
    const fresh = await createService(independent, game);
    try {
      expect(fresh.room.view().seats).toEqual([]);
      expect(() => fresh.room.identity(initial.credential)).toThrow(
        'invalid-identity',
      );
      await fresh.room.join('独立新桌');
    } finally {
      await fresh.close();
    }
    expect(snapshot(config.dataDir)).toEqual(bytes);
    const restored = await createService(config, game);
    try {
      expect(restored.room.view(initial.credential).self.seatId).toBe(
        initial.view.self.seatId,
      );
      expect(restored.room.view().seats).toEqual(initial.view.seats);
    } finally {
      await restored.close();
    }
  });

  it('refuses old WAL, SHM, identity, settings, history and pending migration without creating any database or log', async () => {
    const config = fixture();
    mkdirSync(config.dataDir);
    const legacy = new DatabaseSync(join(config.dataDir, 'room.sqlite'));
    legacy.exec(
      'PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; CREATE TABLE saves(id INTEGER PRIMARY KEY,data TEXT); PRAGMA user_version=1;',
    );
    legacy.exec("INSERT INTO saves VALUES(1,'old game');");
    const disconnected = fixture();
    mkdirSync(disconnected.dataDir);
    for (const suffix of ['', '-wal', '-shm'])
      copyFileSync(
        join(config.dataDir, 'room.sqlite' + suffix),
        join(disconnected.dataDir, 'room.sqlite' + suffix),
      );
    legacy.close();
    for (const [name, value] of Object.entries({
      'room.sqlite.migration.json': 'old interrupted conversion',
      'display-settings.json': 'old display preferences',
      'network-settings.json': 'old external entry',
    }))
      writeFileSync(join(disconnected.dataDir, name), value);
    mkdirSync(join(disconnected.dataDir, 'desktop'));
    writeFileSync(
      join(disconnected.dataDir, 'desktop', 'identity'),
      'old device credentials',
    );
    const before = snapshot(disconnected.dataDir);
    await expect(preflightService(disconnected, game)).rejects.toThrow(
      'data-origin-missing',
    );
    await expect(createService(disconnected, game)).rejects.toThrow(
      'data-origin-missing',
    );
    expect(
      () => new SqliteSaveRepository(disconnected.dataDir, origin),
    ).toThrow('data-origin-missing');
    expect(snapshot(disconnected.dataDir)).toEqual(before);
    expect(existsSync(join(disconnected.dataDir, 'foundation.sqlite'))).toBe(
      false,
    );
  });

  it.each([
    ['marker-duplicate', 'data-origin-ambiguous'],
    ['marker-future', 'data-format-future'],
    ['sqlite-future', 'data-format-future'],
    ['sqlite-wrong-origin', 'data-origin-incompatible'],
    ['wrong-release', 'data-release-mismatch'],
    ['wrong-variant', 'data-release-mismatch'],
    ['missing-avatar', 'damaged-save-database'],
    ['missing-current', 'damaged-save-database'],
  ])(
    'refuses %s and preserves all original paths and bytes',
    async (scenario, reason) => {
      const config = fixture();
      await saved(config);
      const marker = join(config.dataDir, DATA_IDENTITY_FILE);
      const room = join(config.dataDir, 'room.sqlite');
      if (scenario === 'marker-duplicate') {
        const contents = readFileSync(marker, 'utf8');
        writeFileSync(
          marker,
          contents.replace(
            '"schemaVersion":1',
            '"schemaVersion":1,"schemaVersion":1',
          ),
        );
      } else if (scenario === 'marker-future') {
        const contents = JSON.parse(readFileSync(marker, 'utf8'));
        writeFileSync(
          marker,
          JSON.stringify({ ...contents, roomFormat: 999 }) + '\n',
        );
      } else if (
        scenario.startsWith('sqlite-') ||
        scenario === 'missing-current'
      ) {
        const database = new DatabaseSync(room);
        if (scenario === 'sqlite-future')
          database.exec('PRAGMA user_version=999');
        else if (scenario === 'sqlite-wrong-origin')
          database
            .prepare('UPDATE data_identity SET build_sha256=?')
            .run(other.buildSha256);
        else database.exec('DELETE FROM saves');
        database.close();
      } else
        changeSave(config.dataDir, (value) => {
          if (scenario === 'wrong-release') value.releaseRef = 'c'.repeat(64);
          else if (scenario === 'wrong-variant') value.variantId = 'unknown';
          else delete value.seats[0]!.avatarId;
        });
      const before = snapshot(config.dataDir);
      await expect(preflightService(config, game)).rejects.toThrow(reason);
      await expect(createService(config, game)).rejects.toThrow(reason);
      expect(snapshot(config.dataDir)).toEqual(before);
    },
  );

  it('validates the newest committed value of a same-build WAL without changing its database or volatile side files', async () => {
    const config = fixture();
    const participant = await saved(config);
    const repository = new SqliteSaveRepository(config.dataDir, origin);
    const room = new RoomCoordinator(rules, bot, repository);
    await room.join('后续玩家');
    const copied = fixture();
    mkdirSync(copied.dataDir);
    for (const [name, bytes] of snapshot(config.dataDir)) {
      const destination = join(copied.dataDir, name);
      if (name.endsWith('/')) mkdirSync(destination, { recursive: true });
      else writeFileSync(destination, bytes);
    }
    repository.close();
    const before = snapshot(copied.dataDir);
    expect(before.has('room.sqlite-wal')).toBe(true);
    expect(before.has('room.sqlite-shm')).toBe(true);
    const inspection = inspectDataDirectory(copied.dataDir, origin);
    expect(inspection.current?.seats.map((seat) => seat.name)).toEqual([
      '当前玩家',
      '后续玩家',
    ]);
    expect(snapshot(copied.dataDir)).toEqual(before);
    const walPath = join(copied.dataDir, 'room.sqlite-wal');
    const originalWal = before.get('room.sqlite-wal')!;
    for (const kind of ['header', 'committed-frame']) {
      const invalidWal = Buffer.from(originalWal);
      if (kind === 'header') invalidWal[24] = invalidWal[24]! ^ 0xff;
      else {
        const pageSize = invalidWal.readUInt32BE(8);
        let commit = -1;
        for (
          let offset = 32;
          offset + pageSize + 24 <= invalidWal.length;
          offset += pageSize + 24
        )
          if (
            invalidWal
              .subarray(offset + 8, offset + 16)
              .equals(invalidWal.subarray(16, 24)) &&
            invalidWal.readUInt32BE(offset + 4) > 0
          )
            commit = offset;
        expect(commit).toBeGreaterThanOrEqual(32);
        invalidWal[commit + 24] = invalidWal[commit + 24]! ^ 0xff;
      }
      writeFileSync(walPath, invalidWal);
      const damaged = snapshot(copied.dataDir);
      await expect(preflightService(copied, game)).rejects.toThrow(
        'damaged-save-database',
      );
      await expect(createService(copied, game)).rejects.toThrow(
        'damaged-save-database',
      );
      expect(snapshot(copied.dataDir)).toEqual(damaged);
    }
    writeFileSync(walPath, originalWal);
    expect(snapshot(copied.dataDir)).toEqual(before);
    const service = await createService(copied, game);
    try {
      expect(service.room.view(participant.credential).self.role).toBe(
        'player',
      );
      expect(service.room.view().seats).toHaveLength(2);
    } finally {
      await service.close();
    }
  });

  it('uses a deterministic current source identity when the standalone service config has no native identity', async () => {
    const config = fixture();
    delete config.dataIdentity;
    await saved(config);
    expect(
      JSON.parse(
        readFileSync(join(config.dataDir, DATA_IDENTITY_FILE), 'utf8'),
      ),
    ).toMatchObject(defaultDataIdentity());
    expect((await preflightService(config, game)).inspected.status).toBe(
      'compatible',
    );
  });
});
