import { setTimeout as delay } from 'node:timers/promises';
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  lstatSync,
  renameSync,
  rmSync,
  readdirSync,
  statSync,
  openSync,
  closeSync,
  fsyncSync,
} from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { randomUUID, type KeyLike } from 'node:crypto';
import type {
  GameRelease,
  InstallIndex,
  PackageBlob,
  PackageCatalog,
  PackageTask,
  SignedCatalog,
} from './types';
import { releaseKey } from './types';
import {
  canonical,
  GAME_SIZE_LIMIT,
  readZip,
  safePath,
  sha256,
  verifyCatalog,
  blobIdentity,
  releaseIdentity,
  validateInstalledCatalog,
} from './verification';
import type { ModuleManifest } from '../../../../packages/game-sdk/src/module-manifest';
import { releaseCompatible } from './catalog';
import {
  compatibleModule,
  compatibleManifest,
  releaseCompatibilityIssue,
} from '../../../../packages/game-sdk/src/compatibility.mjs';

export interface PackageStoreOptions {
  root: string;
  publicKey: KeyLike;
  protectedReleaseIds: () => Iterable<string>;
  fault?: (phase: 'before-journal' | 'before-index' | 'after-index') => void;
  /** Development builds select packages already materialized in the build cache. */
  development?: boolean;
}
const emptyIndex = (): InstallIndex => ({
  schemaVersion: 1,
  releases: {},
  blobs: {},
  selected: {},
});
interface ResourceArchive {
  path: string;
  blob: PackageBlob;
  verifiedSha256?: string;
}

/** Validate the exact current signed release mapping without touching user storage. */
export function readPreinstalledMapping(
  directory: string,
  publicKey: KeyLike,
  verifyArchives = true,
) {
  const source = resolve(directory);
  if (!existsSync(source)) throw new Error('missing-preinstalled-games');
  const readLocal = (path: string): Buffer => {
    const file = resolve(path);
    let cursor = file;
    for (;;) {
      // All ancestors of a required member must exist. A separate exists()
      // call adds a filesystem walk without proving that it is safe to read.
      const entry = lstatSync(cursor);
      if (entry.isSymbolicLink()) throw new Error('preinstalled-link-rejected');
      if (cursor === file && !entry.isFile())
        throw new Error('invalid-preinstalled-file');
      const parent = dirname(cursor);
      if (parent === cursor) break;
      cursor = parent;
    }
    return readFileSync(file);
  };
  if (
    readdirSync(source).sort().join(',') !== 'blobs,bootstrap.json,catalog.json'
  )
    throw new Error('extra-preinstalled-file');
  const envelope = JSON.parse(
    readLocal(join(source, 'catalog.json')).toString(),
  ) as SignedCatalog;
  const catalog = verifyCatalog(envelope, publicKey);
  const bootstrapBytes = readLocal(join(source, 'bootstrap.json'));
  const bootstrap = JSON.parse(bootstrapBytes.toString()) as {
    schemaVersion: number;
    releaseIds: string[];
  };
  if (
    Object.keys(bootstrap).sort().join(',') !== 'releaseIds,schemaVersion' ||
    bootstrap.schemaVersion !== 1 ||
    !Array.isArray(bootstrap.releaseIds) ||
    bootstrap.releaseIds.length === 0 ||
    new Set(bootstrap.releaseIds).size !== bootstrap.releaseIds.length ||
    bootstrap.releaseIds.some(
      (id) => typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id),
    )
  )
    throw new Error('invalid-preinstalled-bootstrap');
  const releases = bootstrap.releaseIds.map((id) => {
    const release = catalog.releases.find(
      (release) => release.releaseId === id,
    );
    if (!release) throw new Error('unknown-preinstalled-release');
    return release;
  });
  if (releases.some((release) => !releaseCompatible(release)))
    throw new Error('incompatible-preinstalled-release');
  if (new Set(releases.map(releaseKey)).size !== releases.length)
    throw new Error('duplicate-preinstalled-variant');
  const closure = new Set(
    releases.flatMap((release) => [release.code, ...release.resources]),
  );
  const expected = [...closure].map((id) => `${id}.zip`).sort();
  if (lstatSync(join(source, 'blobs')).isSymbolicLink())
    throw new Error('preinstalled-link-rejected');
  const actual = readdirSync(join(source, 'blobs')).sort();
  if (actual.join(',') !== expected.join(','))
    throw new Error('invalid-preinstalled-closure');
  if (verifyArchives)
    for (const id of closure) {
      const blob = catalog.blobs.find((blob) => blob.id === id)!;
      const bytes = readLocal(join(source, 'blobs', `${id}.zip`));
      if (
        bytes.length !== blob.archiveBytes ||
        sha256(bytes) !== blob.archiveSha256
      )
        throw new Error('archive-hash-mismatch');
    }
  return {
    source,
    envelope,
    catalog,
    bootstrap,
    bootstrapBytes,
    releases,
    closure,
    readLocal,
  };
}

export class PackageStore {
  private verifiedMappingSha256: string | null = null;
  get currentMappingSha256() {
    return this.verifiedMappingSha256;
  }
  private bundled = new Map<string, GameRelease>();
  private index: InstallIndex = emptyIndex();
  private catalog: PackageCatalog = {
    schemaVersion: 1,
    releases: [],
    blobs: [],
  };
  private tasks = new Map<string, PackageTask>();
  private operations = new Map<string, Promise<void>>();
  private cancelled = new Set<string>();
  private listeners = new Set<() => void>();
  private verifiedDirectories = new Set<string>();
  private activeReleases = new Map<string, GameRelease>();
  private resourceArchives = new Map<string, ResourceArchive>();
  private retainedResourceIds = new Set<string>();
  private resourceCache:
    { id: string; sha256: string; members: Map<string, Buffer> } | undefined;
  readonly root: string;
  constructor(private readonly options: PackageStoreOptions) {
    this.root = resolve(options.root);
    this.ensureDirectory(this.root);
    for (const dir of ['.staging', '.transactions'])
      this.ensureDirectory(join(this.root, dir));
    if (existsSync(join(this.root, 'index.json')))
      this.index = this.readIndex(join(this.root, 'index.json'));
    this.recover();
    this.loadRetainedResources();
  }
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private emit(): void {
    for (const listener of this.listeners) listener();
  }
  snapshot(): {
    index: InstallIndex;
    catalog: PackageCatalog;
    tasks: PackageTask[];
    unavailableReleaseIds: string[];
  } {
    return structuredClone({
      index: this.index,
      catalog: this.catalog,
      tasks: [...this.tasks.values()],
      unavailableReleaseIds: Object.keys(this.index.releases).filter(
        (id) => !this.resolveModule(id),
      ),
    });
  }
  setCatalog(envelope: SignedCatalog): void {
    const verified = verifyCatalog(envelope, this.options.publicKey);
    this.writeVerifiedMetadata(join(this.root, 'catalog.json'), envelope);
    this.catalog = verified;
    this.emit();
  }
  selected(gameId: string, variantId?: string): GameRelease | undefined {
    return this.index.releases[
      this.index.selected[
        releaseKey({ gameId, ...(variantId ? { variantId } : {}) })
      ] ?? ''
    ];
  }
  /** Only the verified payload of this executable determines new games. */
  current(gameId: string, variantId?: string): GameRelease | undefined {
    const release = this.bundled.get(
      releaseKey({ gameId, ...(variantId ? { variantId } : {}) }),
    );
    return release ? structuredClone(release) : undefined;
  }
  currentReleases(): GameRelease[] {
    return structuredClone([...this.bundled.values()]);
  }
  /** Index metadata only. Resolve a release before reading or running any of its files. */
  installedReleases(): GameRelease[] {
    return structuredClone(Object.values(this.index.releases));
  }
  resolveModule(
    releaseId: string,
  ): { release: GameRelease; root: string } | undefined {
    const release = this.index.releases[releaseId];
    if (release && releaseCompatible(release)) {
      try {
        for (const blobId of [release.code, ...release.resources]) {
          const archive = this.resourceArchives.get(blobId);
          if (archive) {
            this.verifyResourceArchive(archive);
            continue;
          }
          const directory = join(this.root, release.gameId, 'blobs', blobId);
          if (!this.verifiedDirectories.has(directory)) {
            this.verifyInstalled(directory, this.index.blobs[blobId]!);
            this.verifiedDirectories.add(directory);
          }
        }
      } catch {
        return undefined;
      }
      return {
        release: structuredClone(release),
        root: join(this.root, release.gameId, 'blobs', release.code),
      };
    }
    return undefined;
  }
  resolvePublicFile(releaseId: string, path: string): string | undefined {
    if (!safePath(path)) return undefined;
    const release = this.index.releases[releaseId];
    if (!release) return undefined;
    const resource = release.resourceMap[path];
    const blobId = resource?.blobId ?? release.code;
    // Development builds keep assets beside web code. Resolve only their inventoried namespace.
    const relative =
      resource?.path ??
      (this.options.development &&
      release.development &&
      path.startsWith(release.gameId + '/')
        ? 'web/resources/' + path
        : path);
    if (
      /\.cjs(?:\.br)?$/i.test(relative) ||
      relative === release.module.entries.rules ||
      relative === release.module.entries.bot
    )
      return undefined;
    if (!resource && !relative.startsWith('web/')) return undefined;
    if (!this.index.blobs[blobId]?.files.some((file) => file.path === relative))
      return undefined;
    if (this.resourceArchives.has(blobId)) return undefined;
    const target = join(this.root, release.gameId, 'blobs', blobId, relative);
    this.assertSafe(target);
    return target;
  }
  /** Same public namespace, with immutable signed resource members served in memory. */
  resolvePublicResource(
    releaseId: string,
    path: string,
  ): { path: string; data?: Buffer } | undefined {
    if (!safePath(path)) return undefined;
    const release = this.index.releases[releaseId];
    const resource = release?.resourceMap[path];
    if (resource && this.resourceArchives.has(resource.blobId)) {
      if (/\.cjs(?:\.br)?$/i.test(resource.path)) return undefined;
      const blob = this.index.blobs[resource.blobId];
      const archive = this.resourceArchives.get(resource.blobId)!;
      if (!blob || canonical(blob) !== canonical(archive.blob))
        return undefined;
      const data = this.readResourceArchive(resource.blobId).get(resource.path);
      return data ? { path: resource.path, data } : undefined;
    }
    const file = this.resolvePublicFile(releaseId, path);
    return file ? { path: file } : undefined;
  }

  private readArchiveFile(path: string, expectedSize?: number): Buffer {
    const absolute = resolve(path);
    const file = lstatSync(absolute);
    if (file.isSymbolicLink()) throw new Error('resource-link-rejected');
    if (!file.isFile()) throw new Error('invalid-resource-archive');
    if (expectedSize !== undefined && file.size !== expectedSize)
      throw new Error('archive-hash-mismatch');
    for (let cursor = dirname(absolute); ; cursor = dirname(cursor)) {
      if (lstatSync(cursor).isSymbolicLink())
        throw new Error('resource-link-rejected');
      if (dirname(cursor) === cursor) break;
    }
    return readFileSync(absolute);
  }

  private readVerifiedArchiveBytes(source: ResourceArchive): Buffer {
    const bytes = this.readArchiveFile(source.path, source.blob.archiveBytes);
    if (
      bytes.length !== source.blob.archiveBytes ||
      sha256(bytes) !== source.blob.archiveSha256
    )
      throw new Error('archive-hash-mismatch');
    return bytes;
  }

  private verifyResourceArchive(source: ResourceArchive): void {
    // Recheck the file on every use. An exact byte match preserves the
    // in-process proof of ZIP structure and each signed member.
    const bytes = this.readVerifiedArchiveBytes(source);
    if (source.verifiedSha256 !== source.blob.archiveSha256)
      this.decodeResourceArchive(source, bytes);
  }

  private readResourceArchive(id: string): Map<string, Buffer> {
    const source = this.resourceArchives.get(id)!;
    const bytes = this.readVerifiedArchiveBytes(source);
    if (
      this.resourceCache?.id === id &&
      this.resourceCache.sha256 === source.blob.archiveSha256
    )
      return this.resourceCache.members;
    return this.decodeResourceArchive(source, bytes);
  }

  /** Decode only the bytes already matched to this signed archive. */
  private decodeResourceArchive(
    source: ResourceArchive,
    bytes: Buffer,
  ): Map<string, Buffer> {
    const members = readZip(bytes);
    if (members.size !== source.blob.files.length)
      throw new Error('extra-package-file');
    for (const file of source.blob.files) {
      const data = members.get(file.path);
      if (!data || data.length !== file.size || sha256(data) !== file.sha256)
        throw new Error('package-file-hash-mismatch');
    }
    source.verifiedSha256 = source.blob.archiveSha256;
    this.resourceCache = undefined;
    if (
      source.blob.files.reduce((sum, file) => sum + file.size, 0) <=
      16 * 1024 * 1024
    )
      this.resourceCache = {
        id: source.blob.id,
        sha256: source.blob.archiveSha256,
        members,
      };
    return members;
  }

  private loadRetainedResources(): void {
    const root = join(this.root, '.resource-archives');
    const catalogs = join(root, 'catalogs');
    if (!existsSync(catalogs)) return;
    this.assertSafe(catalogs);
    for (const name of readdirSync(catalogs)) {
      if (!/^[a-f0-9]{64}\.json$/.test(name))
        throw new Error('invalid-resource-catalog');
      const bytes = this.readArchiveFile(join(catalogs, name));
      if (sha256(bytes) + '.json' !== name)
        throw new Error('resource-catalog-hash-mismatch');
      const catalog = verifyCatalog(
        JSON.parse(bytes.toString()),
        this.options.publicKey,
      );
      for (const blob of catalog.blobs) {
        const path = join(root, 'blobs', blob.id + '.zip');
        if (blob.kind !== 'resources' || !existsSync(path)) continue;
        const archive = { path, blob };
        this.verifyResourceArchive(archive);
        this.resourceArchives.set(blob.id, archive);
        this.retainedResourceIds.add(blob.id);
      }
    }
  }
  async importOffline(file: string): Promise<string> {
    if (statSync(file).size >= 64_000_000)
      throw new Error('offline-package-size-limit');
    const bytes = readFileSync(file);
    if (bytes.length >= 64_000_000)
      throw new Error('offline-package-size-limit');
    const members = readZip(bytes, 128_000_000);
    const catalogBytes = members.get('catalog.json'),
      releaseBytes = members.get('release.json');
    if (!catalogBytes || !releaseBytes)
      throw new Error('invalid-offline-package');
    const envelope = JSON.parse(catalogBytes.toString()) as SignedCatalog;
    const catalog = verifyCatalog(envelope, this.options.publicKey);
    const { releaseId } = JSON.parse(releaseBytes.toString()) as {
      releaseId: string;
    };
    const release = catalog.releases.find((r) => r.releaseId === releaseId);
    if (!release) throw new Error('missing-offline-release');
    const closure = [...new Set([release.code, ...release.resources])];
    if (
      members.size !== closure.length + 2 ||
      [...members.keys()].some(
        (path) =>
          path !== 'catalog.json' &&
          path !== 'release.json' &&
          !closure.some((id) => path === `blobs/${id}.zip`),
      )
    )
      throw new Error('extra-offline-file');
    if (this.catalog.releases.length === 0) this.setCatalog(envelope);
    await this.run(
      releaseId,
      async (blob) => {
        const archive = members.get(`blobs/${blob.id}.zip`);
        if (!archive) throw new Error('missing-offline-dependency');
        return archive;
      },
      catalog,
    );
    return releaseId;
  }
  /** Local signed full-distribution payload. Never changes an existing selection. */
  async importPreinstalled(
    directory: string,
    progress?: () => void,
  ): Promise<string[]> {
    const {
      source,
      envelope,
      catalog,
      bootstrap,
      bootstrapBytes,
      releases,
      closure,
      readLocal,
    } = readPreinstalledMapping(directory, this.options.publicKey, false);
    const receipt = join(
      this.root,
      '.preinstalled',
      sha256(canonical(bootstrap)) + '.json',
    );
    const archives = new Map<string, Buffer>();
    for (const id of closure) {
      const blob = catalog.blobs.find((blob) => blob.id === id)!;
      const path = join(source, 'blobs', `${id}.zip`);
      if (lstatSync(path).size !== blob.archiveBytes)
        throw new Error('archive-hash-mismatch');
      const bytes = readLocal(path);
      if (
        bytes.length !== blob.archiveBytes ||
        sha256(bytes) !== blob.archiveSha256
      )
        throw new Error('archive-hash-mismatch');
      if (blob.kind === 'resources') {
        const archive = { path, blob };
        this.decodeResourceArchive(archive, bytes);
        this.resourceArchives.set(blob.id, archive);
      }
      archives.set(id, bytes);
      progress?.();
    }
    if (this.catalog.releases.length === 0) this.setCatalog(envelope);
    await this.verifyInstalledCodeAtStartup(releases, catalog);
    for (const release of releases) {
      if (!this.resolveModule(release.releaseId))
        await this.run(
          release.releaseId,
          async (blob) => archives.get(blob.id)!,
          catalog,
          true,
        );
      progress?.();
    }
    this.ensureDirectory(dirname(receipt));
    this.writeVerifiedMetadata(receipt, bootstrap);
    this.bundled = new Map(
      releases.map((release) => [releaseKey(release), release]),
    );
    this.verifiedMappingSha256 = sha256(bootstrapBytes);
    // Reinstallation can make a managed retained archive redundant. Only remove
    // a previously signature-verified archive after the entire new preload and
    // its release mapping have succeeded; unknown files and catalogs stay intact.
    for (const id of closure) {
      if (!this.retainedResourceIds.has(id)) continue;
      const blob = catalog.blobs.find((item) => item.id === id)!;
      if (blob.kind !== 'resources') continue;
      const retained = join(
        this.root,
        '.resource-archives',
        'blobs',
        id + '.zip',
      );
      const bytes = this.readArchiveFile(retained);
      if (
        bytes.length !== blob.archiveBytes ||
        sha256(bytes) !== blob.archiveSha256
      )
        throw new Error('retained-resource-hash-mismatch');
      rmSync(retained);
      this.retainedResourceIds.delete(id);
    }
    return releases.map((release) => release.releaseId);
  }

  private async verifyInstalledCodeAtStartup(
    releases: GameRelease[],
    catalog: PackageCatalog,
  ): Promise<void> {
    const unique = new Map<string, PackageBlob>();
    for (const release of releases) {
      if (!this.index.releases[release.releaseId]) continue;
      const directory = join(this.root, release.gameId, 'blobs', release.code);
      if (this.verifiedDirectories.has(directory)) continue;
      const code = catalog.blobs.find((blob) => blob.id === release.code)!;
      unique.set(directory, code);
    }
    const checks = [...unique];
    // Bound both disk concurrency and the number of member buffers in memory.
    for (let offset = 0; offset < checks.length; offset += 4) {
      await Promise.all(
        checks.slice(offset, offset + 4).map(async ([directory, code]) => {
          try {
            this.verifyInstalledInventory(directory, code);
            for (const file of code.files) {
              const path = join(directory, file.path);
              const bytes = await this.readInstalledMember(path, file.size);
              if (bytes.length !== file.size || sha256(bytes) !== file.sha256)
                throw new Error('installed-package-corrupt');
            }
            this.verifiedDirectories.add(directory);
          } catch {
            // Resolve and repair damaged or absent directories through the
            // existing signed installation path.
            this.verifiedDirectories.delete(directory);
          }
        }),
      );
    }
  }

  private async readInstalledMember(
    path: string,
    size: number,
  ): Promise<Buffer> {
    const absolute = this.storePath(path);
    const file = await lstat(absolute);
    if (!file.isFile() || file.isSymbolicLink() || file.size !== size)
      throw new Error('installed-package-corrupt');
    for (let cursor = dirname(absolute); ; cursor = dirname(cursor)) {
      if ((await lstat(cursor)).isSymbolicLink())
        throw new Error('store-link-rejected');
      if (dirname(cursor) === cursor) break;
    }
    return readFile(absolute);
  }
  cancel(releaseId: string): void {
    this.cancelled.add(releaseId);
    const task = this.tasks.get(releaseId);
    if (task && task.phase !== 'complete') {
      task.phase = 'cancelled';
      this.emit();
    }
  }

  rollback(releaseId: string): void {
    const release = this.index.releases[releaseId];
    if (!release) throw new Error('uninstalled-release');
    const next = structuredClone(this.index);
    next.selected[releaseKey(release)] = releaseId;
    this.commitIndex(next);
    this.emit();
  }
  uninstall(releaseId: string): void {
    if (new Set(this.options.protectedReleaseIds()).has(releaseId))
      throw new Error('release-in-use');
    const release = this.index.releases[releaseId];
    if (!release) return;
    const next = structuredClone(this.index);
    delete next.releases[releaseId];
    if (next.selected[releaseKey(release)] === releaseId)
      delete next.selected[releaseKey(release)];
    // Keep immutable bytes for history safety and active HTTP readers; maintenance may collect only after independently checking all references.
    this.commitIndex(next);
    this.emit();
  }
  protected run(
    releaseId: string,
    source: (blob: PackageBlob) => Promise<Buffer>,
    catalog = this.catalog,
    preserveSelection = false,
  ): Promise<void> {
    const current = this.operations.get(releaseId);
    if (current) return current;
    const release =
      catalog.releases.find((r) => r.releaseId === releaseId) ??
      this.index.releases[releaseId];
    if (!release) return Promise.reject(new Error('unknown-release'));
    if (!releaseCompatible(release))
      return Promise.reject(
        new Error(
          releaseCompatibilityIssue(release) ?? 'incompatible-game-module',
        ),
      );
    const blobs = [...new Set([release.code, ...release.resources])].map(
      (id) => catalog.blobs.find((b) => b.id === id) ?? this.index.blobs[id]!,
    );
    this.activeReleases.set(releaseId, release);
    const missing = blobs.filter((b) => {
      const archive = this.resourceArchives.get(b.id);
      if (archive && canonical(archive.blob) === canonical(b)) {
        this.verifyResourceArchive(archive);
        return false;
      }
      const directory = join(this.root, release.gameId, 'blobs', b.id);
      try {
        if (!this.index.blobs[b.id]) return true;
        this.verifyInstalled(directory, b);
        return false;
      } catch {
        this.verifiedDirectories.delete(directory);
        return true;
      }
    });
    const task: PackageTask = {
      releaseId,
      phase: 'queued',
      transferredBytes: 0,
      totalBytes: missing.reduce((n, b) => n + b.archiveBytes, 0),
    };
    this.cancelled.delete(releaseId);
    this.tasks.set(releaseId, task);
    this.emit();
    const operation = (async () => {
      const txn = randomUUID(),
        stage = join(this.root, '.staging', txn);
      this.ensureDirectory(stage);
      try {
        task.phase = 'downloading';
        this.emit();
        const archives = await Promise.all(
          missing.map(async (blob) => ({ blob, bytes: await source(blob) })),
        );
        this.checkCancelled(releaseId);
        task.transferredBytes = task.totalBytes;
        task.phase = 'verifying';
        this.emit();
        for (const { blob, bytes } of archives) {
          if (
            bytes.length !== blob.archiveBytes ||
            sha256(bytes) !== blob.archiveSha256
          )
            throw new Error('archive-hash-mismatch');
          const members = readZip(bytes);
          if (members.size !== blob.files.length)
            throw new Error('extra-package-file');
          const destination = join(stage, blob.id);
          this.ensureDirectory(destination);
          for (const file of blob.files) {
            const data = members.get(file.path);
            if (
              !data ||
              data.length !== file.size ||
              sha256(data) !== file.sha256
            )
              throw new Error('package-file-hash-mismatch');
            const target = join(destination, file.path);
            this.ensureDirectory(dirname(target));
            writeFileSync(target, data, { flag: 'wx' });
          }
        }
        this.checkCancelled(releaseId);
        task.phase = 'installing';
        this.emit();
        const nextIndex = () => {
          const next = structuredClone(this.index);
          for (const blob of blobs) next.blobs[blob.id] = blob;
          next.releases[releaseId] = release;
          const key = releaseKey(release);
          if (!preserveSelection || !next.selected[key])
            next.selected[key] = releaseId;
          return next;
        };
        this.options.fault?.('before-journal');
        this.atomicJson(join(this.root, '.transactions', txn + '.json'), {
          gameId: release.gameId,
          stage: txn,
          blobs: missing.map((b) => b.id),
          index: nextIndex(),
        });
        for (const blob of missing) {
          const target = join(this.root, release.gameId, 'blobs', blob.id);
          this.ensureDirectory(dirname(target));
          this.assertSafe(target);
          if (existsSync(target)) {
            try {
              this.verifyInstalled(target, blob);
            } catch {
              const quarantine = join(
                this.root,
                '.quarantine',
                release.gameId,
                blob.id + '-' + txn,
              );
              this.ensureDirectory(dirname(quarantine));
              await this.renameInstalled(target, quarantine);
              await this.renameInstalled(join(stage, blob.id), target);
            }
          } else await this.renameInstalled(join(stage, blob.id), target);
        }
        this.options.fault?.('before-index');
        // Renames may yield to another install or management operation. Merge
        // the latest index with no await between this read and the atomic commit.
        this.commitIndex(nextIndex());
        this.options.fault?.('after-index');
        rmSync(join(this.root, '.transactions', txn + '.json'));
        task.phase = 'complete';
        this.emit();
      } catch (error) {
        if (task.phase !== 'cancelled') {
          task.phase = 'failed';
          task.error =
            error instanceof Error ? error.message : 'installation-failed';
          this.emit();
        }
        throw error;
      } finally {
        this.assertSafe(stage);
        rmSync(stage, { recursive: true, force: true });
      }
    })();
    this.operations.set(releaseId, operation);
    void operation
      .finally(() => {
        this.operations.delete(releaseId);
        this.activeReleases.delete(releaseId);
      })
      .catch(() => {});
    return operation;
  }
  private checkCancelled(id: string): void {
    if (this.cancelled.has(id)) throw new Error('installation-cancelled');
  }
  private async renameInstalled(source: string, target: string): Promise<void> {
    // Windows scanners may briefly hold newly written files; retain the transaction
    // and retry only the same bounded, checked rename, never download or installation.
    for (let attempt = 0; ; attempt++) {
      this.assertSafe(source);
      this.assertSafe(target);
      try {
        renameSync(source, target);
        return;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (
          process.platform !== 'win32' ||
          attempt === 10 ||
          !['EPERM', 'EACCES', 'EBUSY'].includes(code ?? '')
        )
          throw error;
        await delay(100);
      }
    }
  }
  /** The current source build, rather than a previous cache selection, owns new development games. */
  loadDevelopment(directory: string): void {
    if (!this.options.development) throw new Error('not-development-build');
    const releases = this.registerLocalRuntime(resolve(directory));
    const current = new Map<string, GameRelease>();
    for (const id of releases) {
      const installed = this.resolveModule(id);
      if (!installed) throw new Error('invalid-development-module');
      current.set(releaseKey(installed.release), installed.release);
    }
    this.bundled = current;
  }
  private registerLocalRuntime(source: string): string[] {
    const assertSource = (path: string) => {
      const absolute = resolve(path);
      if (
        absolute !== source &&
        !absolute.startsWith(source + requireSeparator())
      )
        throw new Error('runtime-path-escape');
      for (let cursor = absolute; ; cursor = dirname(cursor)) {
        try {
          if (lstatSync(cursor).isSymbolicLink())
            throw new Error('runtime-link-rejected');
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
        if (dirname(cursor) === cursor) break;
      }
    };
    const readSource = (path: string) => {
      assertSource(path);
      return readFileSync(path);
    };
    assertSource(source);
    const modules = JSON.parse(
      readSource(join(source, 'modules.json')).toString(),
    ) as ModuleManifest[];
    const registered: string[] = [];
    for (const original of modules) {
      if (
        !/^[a-z][a-z0-9-]*$/.test(original.id) ||
        !compatibleManifest(original)
      )
        throw new Error('invalid-development-module');
      const files: { path: string; data: Buffer }[] = [];
      for (const part of ['rules', 'bot'] as const) {
        const entry = original.entries[part];
        if (
          !safePath(entry) ||
          !entry.startsWith(part === 'rules' ? 'games/' : 'bots/')
        )
          throw new Error('invalid-development-entry');
        files.push({ path: entry, data: readSource(join(source, entry)) });
        if (existsSync(join(source, entry + '.br')))
          files.push({
            path: entry + '.br',
            data: readSource(join(source, entry + '.br')),
          });
      }
      const visit = (directory: string, relative: string): void => {
        assertSource(directory);
        for (const entry of readdirSync(directory, { withFileTypes: true })) {
          if (entry.isSymbolicLink())
            throw new Error('development-link-rejected');
          const next = relative + '/' + entry.name;
          if (!safePath(next)) throw new Error('invalid-development-path');
          if (entry.isDirectory()) visit(join(directory, entry.name), next);
          else if (entry.isFile())
            files.push({
              path: next,
              data: readSource(join(directory, entry.name)),
            });
          else throw new Error('development-special-file');
        }
      };
      visit(join(source, 'web', 'games', original.id), 'web');
      const inventory = files.map((f) => ({
        path: f.path,
        size: f.data.length,
        sha256: sha256(f.data),
      }));
      const blob: PackageBlob = {
        id: '',
        kind: 'code',
        files: inventory,
        archiveBytes: 1,
        archiveSha256: sha256(
          canonical(inventory.map(({ path, sha256 }) => ({ path, sha256 }))),
        ),
        installedBytes: files.reduce((n, f) => n + f.data.length, 0),
        assetName: 'development.zip',
        releaseTag: 'development',
      };
      blob.id = blobIdentity(blob);
      const target = join(this.root, original.id, 'blobs', blob.id);
      let verified = false;
      if (existsSync(target)) {
        try {
          this.verifyInstalled(target, blob);
          verified = true;
        } catch {
          const quarantine = join(
            this.root,
            '.quarantine',
            original.id,
            blob.id + '-' + randomUUID(),
          );
          this.ensureDirectory(dirname(quarantine));
          renameSync(target, quarantine);
          this.verifiedDirectories.delete(target);
        }
      }
      if (!verified) {
        this.ensureDirectory(target);
        for (const file of files) {
          const path = join(target, file.path);
          this.ensureDirectory(dirname(path));
          writeFileSync(path, file.data, { flag: 'wx' });
        }
        this.verifyInstalled(target, blob);
      }
      // This registration always checks the current source and complete target.
      // resolveModule may reuse that proof, without another read of each member.
      this.verifiedDirectories.add(target);
      const variants = original.variants?.length
        ? original.variants.map((v) => ({
            id: v.id,
            compatibility: v.compatibility,
          }))
        : [
            {
              id: original.defaultVariantId,
              compatibility: original.compatibility,
            },
          ];
      for (const variant of variants) {
        const module = structuredClone(original);
        module.compatibility = variant.compatibility;
        const webEntry = original.entries.web.replace(
          /^\/?(?:web\/)?games\/[^/]+\//,
          '',
        );
        module.entries.web = 'web/' + webEntry;
        module.styles = (original.styles ?? []).map(
          (path) => 'web/' + path.replace(/^\/?(?:web\/)?games\/[^/]+\//, ''),
        );
        if (original.details !== undefined)
          module.details =
            'web/' +
            original.details.replace(/^\/?(?:web\/)?games\/[^/]+\//, '');
        const release: GameRelease = {
          releaseId: '',
          development: true,
          gameId: original.id,
          ...(variant.id ? { variantId: variant.id } : {}),
          module,
          code: blob.id,
          resources: [],
          resourceMap: {},
          releaseTag: 'development',
        };
        release.releaseId = releaseIdentity(release);
        const next = structuredClone(this.index);
        next.blobs[blob.id] = blob;
        next.releases[release.releaseId] = release;
        if (!next.selected[releaseKey(release)])
          next.selected[releaseKey(release)] = release.releaseId;
        this.commitIndex(next);
        registered.push(release.releaseId);
      }
    }
    this.emit();
    return registered;
  }
  private recover(): void {
    const uuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
    const temporaryJournal = new RegExp(`^(${uuid})\\.json\\.${uuid}\\.tmp$`);
    for (const name of readdirSync(join(this.root, '.transactions'))) {
      const temporary = temporaryJournal.exec(name);
      if (temporary) {
        const path = join(this.root, '.transactions', name);
        this.assertSafe(path);
        if (!lstatSync(path).isFile())
          throw new Error('invalid-install-journal');
        // An atomic temporary has never crossed the journal rename boundary;
        // its bytes may be empty or partial and cannot be trusted as a journal.
        rmSync(path);
        const stage = join(this.root, '.staging', temporary[1]!);
        this.assertSafe(stage);
        rmSync(stage, { recursive: true, force: true });
        continue;
      }
      if (!/^[a-f0-9-]+\.json$/.test(name))
        throw new Error('invalid-install-journal');
      const path = join(this.root, '.transactions', name);
      const txn = JSON.parse(this.readSafe(path).toString()) as {
        gameId: string;
        stage: string;
        blobs: string[];
        index: InstallIndex;
      };
      if (
        !/^[a-z][a-z0-9-]*$/.test(txn.gameId) ||
        !/^[a-f0-9-]+$/.test(txn.stage) ||
        txn.blobs.some((id) => !/^[a-f0-9]{64}$/.test(id))
      )
        throw new Error('invalid-install-journal');
      // Index commit is the only visibility boundary. Incomplete transactions never replace the old selection.
      for (const id of txn.blobs) {
        const target = join(this.root, txn.gameId, 'blobs', id);
        this.assertSafe(target);
      }
      this.assertSafe(path);
      rmSync(path);
      const stage = join(this.root, '.staging', txn.stage);
      this.assertSafe(stage);
      rmSync(stage, { recursive: true, force: true });
    }
  }
  private verifyInstalledInventory(path: string, blob: PackageBlob): void {
    const actual: string[] = [];
    const visit = (directory: string, prefix: string): void => {
      this.assertSafe(directory);
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (entry.isSymbolicLink()) throw new Error('store-link-rejected');
        const relative = prefix ? prefix + '/' + entry.name : entry.name;
        if (entry.isDirectory()) visit(join(directory, entry.name), relative);
        else if (entry.isFile()) actual.push(relative);
        else throw new Error('installed-special-file');
      }
    };
    visit(path, '');
    if (
      actual.length !== blob.files.length ||
      actual.some((relative) => !blob.files.some((f) => f.path === relative))
    )
      throw new Error('extra-installed-file');
  }

  private verifyInstalled(path: string, blob: PackageBlob): void {
    this.verifyInstalledInventory(path, blob);
    for (const file of blob.files) {
      const bytes = this.readSafe(join(path, file.path));
      if (bytes.length !== file.size || sha256(bytes) !== file.sha256)
        throw new Error('installed-package-corrupt');
    }
  }
  private commitIndex(next: InstallIndex): void {
    this.atomicJson(join(this.root, 'index.json'), next);
    this.index = next;
  }
  private readIndex(path: string): InstallIndex {
    const index = JSON.parse(this.readSafe(path).toString()) as InstallIndex;
    if (
      index.schemaVersion !== 1 ||
      !index.releases ||
      !index.blobs ||
      !index.selected
    )
      throw new Error('invalid-install-index');
    // Variants can reference one materialized blob. This proof is local to the
    // index read; later source registration still checks its target afresh.
    const verifiedLocalDirectories = new Set<string>();
    validateInstalledCatalog(
      {
        schemaVersion: 1,
        releases: Object.values(index.releases),
        blobs: Object.values(index.blobs),
      },
      (release, code) => {
        // Only development builds accept a local runtime receipt. Prove its materialized files.
        if (
          !this.options.development ||
          release.development !== true ||
          release.releaseTag !== 'development' ||
          release.resources.length !== 0 ||
          Object.keys(release.resourceMap).length !== 0 ||
          !compatibleModule(release.module.compatibility) ||
          code.archiveBytes !== 1 ||
          code.assetName !== 'development.zip' ||
          code.releaseTag !== 'development' ||
          code.archiveSha256 !==
            sha256(
              canonical(
                code.files.map(({ path, sha256 }) => ({ path, sha256 })),
              ),
            )
        )
          return false;
        const target = join(this.root, release.gameId, 'blobs', code.id);
        if (
          code.installedBytes >= GAME_SIZE_LIMIT &&
          !verifiedLocalDirectories.has(target)
        ) {
          this.verifyInstalled(target, code);
          verifiedLocalDirectories.add(target);
        }
        return true;
      },
    );
    for (const [id, release] of Object.entries(index.releases))
      if (id !== release.releaseId) throw new Error('invalid-install-index');
    for (const [id, blob] of Object.entries(index.blobs))
      if (id !== blob.id) throw new Error('invalid-install-index');
    for (const [key, id] of Object.entries(index.selected))
      if (!index.releases[id] || releaseKey(index.releases[id]!) !== key)
        throw new Error('invalid-install-selection');
    return index;
  }
  /** Only avoid rewriting an identical copy of already verified metadata.
   * Index commits and transaction journals always go through fsync. */
  private writeVerifiedMetadata(path: string, value: unknown): void {
    const existing = this.assertSafe(path);
    const encoded = Buffer.from(canonical(value));
    if (
      existing?.isFile() &&
      existing.size === encoded.length &&
      this.readSafe(path).equals(encoded)
    )
      return;
    this.atomicJson(path, value);
  }
  private atomicJson(path: string, value: unknown): void {
    this.assertSafe(path);
    const temporary = path + '.' + randomUUID() + '.tmp';
    const descriptor = openSync(temporary, 'wx');
    try {
      writeFileSync(descriptor, canonical(value));
      fsyncSync(descriptor);
    } finally {
      closeSync(descriptor);
    }
    renameSync(temporary, path);
  }
  private readSafe(path: string): Buffer {
    this.assertSafe(path);
    return readFileSync(path);
  }
  private ensureDirectory(path: string): void {
    if (this.assertSafe(path)?.isDirectory()) return;
    mkdirSync(path, { recursive: true });
    this.assertSafe(path);
  }
  private storePath(path: string): string {
    const absolute = resolve(path);
    if (
      absolute !== this.root &&
      !absolute.startsWith(this.root + requireSeparator())
    )
      throw new Error('store-path-escape');
    return absolute;
  }
  private assertSafe(path: string) {
    const absolute = this.storePath(path);
    const leaf = lstatSync(absolute, { throwIfNoEntry: false });
    for (let cursor = absolute; ;) {
      const entry =
        cursor === absolute
          ? leaf
          : lstatSync(cursor, { throwIfNoEntry: false });
      if (entry?.isSymbolicLink()) throw new Error('store-link-rejected');
      const parent = dirname(cursor);
      if (parent === cursor) break;
      cursor = parent;
    }
    return leaf;
  }
}
function requireSeparator(): string {
  return process.platform === 'win32' ? '\\' : '/';
}
