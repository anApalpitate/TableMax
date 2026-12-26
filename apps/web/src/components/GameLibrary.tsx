import { moduleFor } from '../catalog';
import type { RoomSession } from '../session/useRoomSession';
import { useEffect, useId, useState } from 'react';
import { useCoverTone } from '../assets/cover-tone';
import { gameCover } from '../assets/game-covers';
import { ConfirmationDialog } from './ConfirmationDialog';
import { SelectionButton } from './game-library/SelectionButton';
import { feedbackText } from '../content/feedback';
import {
  availableLibraryTags,
  filterLibraryGames,
  type LibraryGame,
} from './game-library/filter';
import { plannedLibraryGames } from './game-library/candidates';
import { CandidateCover } from './game-library/CandidateCover';
import './game-library/library.css';

/** Catalog thumbnails are deliberately separate from the game client bundle. */
export function GameLibrary({
  session,
  close,
  openSeats,
}: {
  session: RoomSession;
  close?: () => void;
  openSeats?: () => void;
}) {
  const { view, isHost, locked, command } = session;
  const prefix = useId();
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [players, setPlayers] = useState<number | null>(null);
  const seated = view?.seats.length ?? 0;
  const [useTableSize, setUseTableSize] = useState(false);
  const [expandedTags, setExpandedTags] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    gameId: string;
    instanceId: string;
  } | null>(null);
  const target = view?.catalog.find((game) => game.id === targetId);
  const catalogGames = (view?.catalog ?? []).map((game) => {
    const module = moduleFor(game.id);
    return {
      ...game,
      displayName: module?.library?.displayName ?? game.name,
      tags: module?.library?.tags ?? ['未分类'],
      searchTerms: [
        ...(module?.library?.searchTerms ?? []),
        ...(module?.variants?.flatMap((variant) => [
          variant.name,
          variant.description,
        ]) ?? []),
      ],
      tagline:
        module?.variants?.map((variant) => variant.name).join(' / ') ?? '',
      development: module?.development ?? false,
    };
  });
  const games: LibraryGame[] = [
    ...catalogGames,
    ...plannedLibraryGames.filter(
      (planned) => !catalogGames.some((game) => game.id === planned.id),
    ),
  ];
  const tags = availableLibraryTags(games);
  const maximumPlayers = Math.min(
    12,
    Math.max(2, ...catalogGames.map((game) => game.max)),
  );
  const canFilterByTable = seated >= 2 && seated <= maximumPlayers;
  const matchTable = canFilterByTable && useTableSize;
  const count = matchTable ? seated : players;
  const visible = filterLibraryGames(games, { query, tag, players: count });
  const published = visible.filter(
    (game) => !game.planned && !game.development,
  );
  const allOverCapacity =
    published.length > 0 &&
    published.every((game) => game.max !== null && seated > game.max);
  const offerSeats =
    openSeats &&
    view?.status !== 'playing' &&
    catalogGames.some((game) => !game.development && seated > game.max);
  const filtered = Boolean(query || tag !== null || count !== null);
  const firstTags = tags.slice(0, 5);
  if (tag && !firstTags.includes(tag)) firstTags.push(tag);
  const resetFilters = () => {
    setQuery('');
    setTag(null);
    setPlayers(null);
    setUseTableSize(false);
  };
  useEffect(() => {
    if (
      submitted &&
      view?.game?.id === submitted.gameId &&
      view.instanceId !== submitted.instanceId
    ) {
      close?.();
    }
  }, [submitted, view?.game?.id, view?.instanceId, close]);
  return (
    <section className="game-library" aria-label="游戏库">
      <div className="game-library__heading">
        <h2>今天玩什么？</h2>
        <div className="game-library__summary">
          <span role="status" aria-live="polite">
            {visible.length} / {games.length} 款
          </span>
          {offerSeats && (
            <button
              type="button"
              className="game-library__seats"
              onClick={openSeats}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7M5 16v5m14-5v5M4 12h16a1 1 0 0 1 1 1v3H3v-3a1 1 0 0 1 1-1Z" />
              </svg>
              调整座位
            </button>
          )}
        </div>
      </div>
      {!isHost && <p>{feedbackText('library.waitingForHost')}</p>}
      <div
        className="game-library__filters"
        role="search"
        aria-label="筛选游戏"
      >
        <div className="game-library__search-row">
          <label className="game-library__search">
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              type="search"
              aria-label="搜索游戏"
              placeholder="搜索名称、玩法或分类"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="game-library__player-filter">
            <span>人数</span>
            <select
              aria-label="按人数筛选"
              value={count ?? ''}
              onChange={(event) => {
                setUseTableSize(false);
                setPlayers(
                  event.target.value ? Number(event.target.value) : null,
                );
              }}
            >
              <option value="">不限</option>
              {Array.from({ length: maximumPlayers - 1 }, (_, i) => i + 2).map(
                (count) => (
                  <option key={count} value={count}>
                    {count} 人
                  </option>
                ),
              )}
            </select>
          </label>
          {canFilterByTable && (
            <button
              className="secondary game-library__table-size"
              type="button"
              aria-pressed={matchTable}
              onClick={() => {
                setUseTableSize(!matchTable);
                setPlayers(null);
              }}
            >
              本桌 {seated} 人
            </button>
          )}
        </div>
        <div
          className="game-library__categories"
          role="group"
          aria-label="游戏分类"
        >
          <button
            type="button"
            className="secondary"
            aria-pressed={tag === null}
            onClick={() => setTag(null)}
          >
            全部
          </button>
          {tags.map((value) => (
            <button
              type="button"
              className="secondary"
              key={value}
              aria-pressed={tag === value}
              data-collapsed={
                (!expandedTags && !firstTags.includes(value)) || undefined
              }
              onClick={() => setTag(value)}
            >
              {value}
            </button>
          ))}
          {tags.length > firstTags.length && (
            <button
              type="button"
              className="secondary game-library__more-tags"
              aria-expanded={expandedTags}
              onClick={() => setExpandedTags(!expandedTags)}
            >
              {expandedTags ? '收起分类' : '更多分类'}
            </button>
          )}
          {filtered && (
            <button
              type="button"
              className="secondary game-library__reset"
              onClick={resetFilters}
            >
              重置筛选
            </button>
          )}
        </div>
      </div>
      {allOverCapacity && (
        <p className="game-library__conflict" role="status">
          {view?.status === 'playing' && isHost
            ? feedbackText('library.seatLimitConflict')
            : `当前结果中的正式游戏都容纳不了本桌 ${seated} 人。`}
        </p>
      )}
      <div className="game-library__list">
        {visible.map((game) => (
          <article
            className="game-library__item"
            key={game.id}
            data-game-id={game.id}
            data-planned={game.planned || undefined}
            data-current={
              (view?.game?.id === game.id && !view.game.restoreOnly) ||
              undefined
            }
          >
            <LibraryCover
              game={game}
              current={view?.game?.id === game.id && !view.game.restoreOnly}
            />
            <div className="game-library__details">
              <h3 id={prefix + game.id}>{game.displayName ?? game.name}</h3>
              <div className="game-library__tags" aria-label="分类标签">
                {game.tags.map((value) => (
                  <span key={value}>{value}</span>
                ))}
              </div>
              <span className="game-library__players">
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                >
                  <circle
                    cx="9"
                    cy="7"
                    r="3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 10v-3a6 6 0 0 0-2-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
                {game.planned
                  ? '版次与人数待确认'
                  : `${game.min}–${game.max} 人`}
              </span>
              {!isHost &&
                game.max !== null &&
                (view?.seats.length ?? 0) > game.max && (
                  <span className="game-library__capacity-warning">
                    最多 {game.max} 席
                  </span>
                )}
            </div>
            {game.planned ? (
              <span className="game-library__planned-status">待开发</span>
            ) : isHost ? (
              <SelectionButton
                describedBy={prefix + game.id}
                disabled={
                  game.development ||
                  locked ||
                  (game.max !== null && (view?.seats.length ?? 0) > game.max)
                }
                current={view?.game?.id === game.id && !view.game.restoreOnly}
                select={() => {
                  if (game.development || !view) return;
                  if (view.status === 'playing') {
                    setTargetId(game.id);
                    return;
                  }
                  command({ type: 'select-game', gameId: game.id });
                  setSubmitted({
                    gameId: game.id,
                    instanceId: view.instanceId,
                  });
                }}
                installedLabel={
                  game.development
                    ? '开发中'
                    : game.max !== null && (view?.seats.length ?? 0) > game.max
                      ? `最多 ${game.max} 席`
                      : '选择游戏'
                }
              />
            ) : (
              <span>{view?.game?.id === game.id ? '已选择' : ''}</span>
            )}
          </article>
        ))}
      </div>
      {!visible.length && (
        <div className="game-library__empty" role="status">
          <p>
            {feedbackText(
              games.length ? 'library.noResults' : 'library.emptyCatalog',
            )}
          </p>
          {filtered && (
            <button type="button" className="secondary" onClick={resetFilters}>
              重置筛选
            </button>
          )}
        </div>
      )}
      {submitted && !target && <p role="status">{session.message}</p>}
      {target && view && (
        <ConfirmationDialog
          title={view.status === 'playing' ? '结束并切换游戏' : '切换游戏'}
          cancel={() => setTargetId(null)}
          disabled={
            moduleFor(target.id)?.development ||
            locked ||
            view.seats.length > target.max ||
            view.game?.id === target.id
          }
          confirm={() => {
            command({
              type: 'select-game',
              gameId: target.id,
              ...(view.status === 'playing' ? { endCurrent: true } : {}),
            });
            setSubmitted({ gameId: target.id, instanceId: view.instanceId });
          }}
        >
          <p>
            {feedbackText(
              view.status === 'playing'
                ? 'library.confirmEndAndSwitch'
                : 'library.confirmSwitch',
              { game: target.name },
            )}
          </p>
          {submitted && <p role="status">{session.message}</p>}
        </ConfirmationDialog>
      )}
    </section>
  );
}

function LibraryCover({
  game,
  current,
}: {
  game: LibraryGame;
  current: boolean;
}) {
  const src = game.planned ? undefined : gameCover(game.id);
  const light = useCoverTone(src);
  return (
    <div className="game-library__cover" style={light.style}>
      {game.planned ? (
        <CandidateCover id={game.id} />
      ) : src && !light.failed ? (
        <img
          src={src}
          alt=""
          width="96"
          height="120"
          onLoad={light.onLoad}
          onError={light.onError}
        />
      ) : (
        <span className="game-library__placeholder" aria-hidden="true">
          ⚄
        </span>
      )}
      {current && <span className="game-library__current-badge">已选择</span>}
    </div>
  );
}
