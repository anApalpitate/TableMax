import { useEffect, useState } from 'react';
import type { GameClient } from '@tablemax/web-host';
import type { GameWebManifest } from '@tablemax/game-sdk/metadata';
import { moduleFor } from '../catalog';
import { activateGameStyles, loadGameStyle } from './styles';
export type { GameClient } from '@tablemax/web-host';
type ClientExports = {
  client: GameClient;
  clientsByVariant?: Record<string, GameClient>;
};
// Separate source entry points keep the table and guide from importing a
// failed parent chunk. Production omits both source maps entirely.
const development = {
  first: import.meta.glob<ClientExports>('../../../../games/*/web/index.tsx'),
  retry: import.meta.glob<ClientExports>('../../../../games/*/web/index.tsx', {
    query: '?tablemax-retry',
  }),
};
const loaded = new Map<string, GameClient>();
const pending = new Map<string, Promise<GameClient>>();
const sourceFailures = new Set<string>();
const entryAttempts = new Map<string, number>();

function sourceLoader(id: string) {
  const path = '../../../../games/' + id + '/web/index.tsx';
  const open = sourceFailures.has(id)
    ? development.retry[path]
    : development.first[path];
  if (!open) return;
  return () =>
    open().catch((error: unknown) => {
      sourceFailures.add(id);
      throw error;
    });
}

// A query on entry.js alone leaves all its relative imports at their old
// failed URLs. Use one generation for the release, including its style links.
function releaseWebPrefix(ref: string) {
  const attempt = entryAttempts.get(ref);
  return `/game-packages/${ref}/web/` + (attempt ? `~retry-${attempt}/` : '');
}

async function importEntry(entry: URL, ref?: string): Promise<ClientExports> {
  const key = ref ?? entry.href;
  const attempt = entryAttempts.get(key) ?? 0;
  const url = new URL(entry.href);
  if (!ref && attempt) url.searchParams.set('tablemax-retry', String(attempt));
  try {
    return (await import(/* @vite-ignore */ url.href)) as ClientExports;
  } catch (error) {
    if ((entryAttempts.get(key) ?? 0) === attempt)
      entryAttempts.set(key, attempt + 1);
    throw error;
  }
}
const clientKey = (id: string, variantId?: string, releaseRef?: string) =>
  `${id}:${variantId ?? ''}:${releaseRef ?? 'source'}`;
export const getGameClient = (
  id: string,
  variantId?: string,
  releaseRef?: string,
) => loaded.get(clientKey(id, variantId, releaseRef));
export function loadGameClient(
  id: string,
  variantId?: string,
  releaseRef?: string,
): Promise<GameClient> {
  const key = clientKey(id, variantId, releaseRef);
  if (loaded.has(key)) return Promise.resolve(loaded.get(key)!);
  if (pending.has(key)) return pending.get(key)!;
  const item = moduleFor(id);
  const loader = releaseRef
    ? () => loadRelease(releaseRef, id)
    : import.meta.env.PROD
      ? item && (() => loadProduction(item))
      : sourceLoader(id);
  if (!loader) return Promise.reject(new Error('此游戏的界面尚未安装。'));
  const request = loader()
    .then(({ client: originalClient, clientsByVariant }) => {
      const client =
        variantId === undefined
          ? originalClient
          : clientsByVariant?.[variantId];
      if (!client) throw new Error('incompatible-game-variant');
      loaded.set(key, client);
      pending.delete(key);
      return client;
    })
    .catch((error: unknown) => {
      pending.delete(key);
      throw error;
    });
  pending.set(key, request);
  return request;
}
export function useGameClient(
  id: string | undefined,
  variantId?: string,
  releaseRef?: string,
) {
  const key = id ? clientKey(id, variantId, releaseRef) : undefined;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    id: string;
    client: GameClient | null;
    error: string;
  }>({ id: '', client: null, error: '' });
  useEffect(() => {
    if (!id) return;
    let active = true;
    void loadGameClient(id, variantId, releaseRef).then(
      (client) => {
        if (active) {
          activateGameStyles(
            releaseRef ? releaseWebPrefix(releaseRef) : `/games/${id}/web/`,
          );
          setState({ id: key!, client, error: '' });
        }
      },
      () => {
        if (active)
          setState({
            id: key!,
            client: null,
            error: '游戏界面暂时无法加载，请重试。已保存的对局仍保留。',
          });
      },
    );
    return () => {
      active = false;
    };
  }, [id, key, variantId, releaseRef, attempt]);
  return {
    client: state.id === key ? state.client : null,
    error: state.id === key ? state.error : '',
    retry: () => {
      setState({ id: '', client: null, error: '' });
      setAttempt((value) => value + 1);
    },
  };
}

async function loadProduction(
  item: NonNullable<ReturnType<typeof moduleFor>>,
): Promise<ClientExports> {
  const response = await fetch(`/games/${item.id}/web/module.json`);
  if (!response.ok) throw new Error('missing-game-web-module');
  const descriptor = (await response.json()) as GameWebManifest;
  if (descriptor.id !== item.id || descriptor.compatibility.webHost !== 1)
    throw new Error('incompatible-web-host');
  const entry = new URL(descriptor.entries.web, location.origin);
  if (
    entry.origin !== location.origin ||
    !entry.pathname.startsWith('/games/' + item.id + '/web/')
  )
    throw new Error('invalid-web-entry');
  const styles = (descriptor.styles ?? []).map((style) => {
    const url = new URL(style, location.origin);
    if (
      url.origin !== location.origin ||
      !url.pathname.startsWith('/games/' + item.id + '/web/')
    )
      throw new Error('invalid-web-style');
    return url;
  });
  return loadAssets(entry, styles);
}

// Validate the whole manifest first. Fetch independent resources together,
// keeping link order stable and all styles inactive until this client wins.
async function loadAssets(
  entry: URL,
  styles: URL[],
  ref?: string,
): Promise<ClientExports> {
  const [module] = await Promise.all([
    importEntry(entry, ref),
    Promise.all(styles.map(loadGameStyle)),
  ]);
  return module;
}

async function loadRelease(
  ref: string,
  gameId: string,
): Promise<ClientExports> {
  if (!/^[a-f0-9]{64}$/.test(ref)) throw new Error('invalid-release');
  const response = await fetch(`/api/game-packages/releases/${ref}`);
  if (!response.ok) throw new Error('missing-game-release');
  const item = (await response.json()) as {
    gameId: string;
    module: GameWebManifest;
  };
  if (
    item.gameId !== gameId ||
    item.module.id !== gameId ||
    item.module.compatibility.webHost !== 1
  )
    throw new Error('incompatible-web-host');
  const prefix = `/game-packages/${ref}/`;
  const local = (path: string) => {
    const url = new URL(prefix + path, location.origin);
    if (
      url.origin !== location.origin ||
      !url.pathname.startsWith(prefix + 'web/')
    )
      throw new Error('invalid-web-entry');
    url.pathname =
      releaseWebPrefix(ref) + url.pathname.slice(prefix.length + 'web/'.length);
    return url;
  };
  return loadAssets(
    local(item.module.entries.web),
    (item.module.styles ?? []).map(local),
    ref,
  );
}
