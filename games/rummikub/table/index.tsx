import { TableValue } from '@tablemax/web-host';
import { LobbyButton, MenuIcon, type TableProps } from '@tablemax/web-host';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  contextFor,
  initialDraft,
  isJoker,
  turnScope,
  type TurnDraft,
} from '../ui/draft';
import {
  moveRackTile,
  restoreRackCache,
  sortRack,
  type RackSort,
} from '../ui/rack-order';
import { COLOR_NAMES } from '../ui/labels';
import type { Action, RummikubView } from '../types';
import { Felt, Rack } from './felt';
import { Deck, Pip, tileName } from './pieces';
import { useSavedResult } from './feedback';
import { useSize } from './layout';
import { Honours, Ledger, Medal, Seats, name, type Scene } from './seats';
import { ChooseJoker, Panel } from './panel';
import { useGrip } from './touch';
import { useTileMotion } from './tactile';
import { regroupedTiles } from '../ui/saved-audio';
import {
  bind,
  exchange,
  exchanges,
  move,
  readCache,
  restoreSketch,
  reviewTurn,
  saveCache,
  split,
  type Destination,
  type Sketch,
} from './studio';
import './table.css';

const DRAFT = 'rummikub.table.sketch';
const RACK = 'rummikub.table.order';

function has(actions: unknown[], type: Action['type']) {
  return actions.some(
    (action) =>
      action &&
      typeof action === 'object' &&
      'type' in action &&
      action.type === type,
  );
}

export default function TileTable(host: TableProps) {
  const root = useRef<HTMLDivElement>(null);
  const { view } = host;
  const game = useMemo(() => {
    const projected = view.gameView as RummikubView;
    return view.self.role === 'player' &&
      view.self.seatId === projected.self?.seatId
      ? projected
      : { ...projected, self: null };
  }, [view.gameView, view.self.role, view.self.seatId]);
  const box = useSize(root);
  // Keep the public standings mounted when the private turn editor is replaced.
  const bookId = JSON.stringify([
    view.instanceId,
    view.branch,
    view.self.role,
    game.self?.seatId,
    game.gameNumber,
    game.phase,
  ]);
  const [book, read] = useState<string>();
  const reading = book === bookId;
  const openLedger = () => read(bookId);
  const saved = useSavedResult(host, game, root, reading);
  const scene = { host, game };
  const event = game.latest;
  const last = event?.actor ? (
    <>
      <Medal scene={scene} id={event.actor} />{' '}
      {event.verb === 'draw' ? (
        <>
          {' '}
          摸了 <TableValue kind="cards">1 张</TableValue>
        </>
      ) : event.verb === 'pass' ? (
        ' 过牌'
      ) : (
        <>
          {saved?.cue === 'opening'
            ? ' 首出 '
            : saved?.cue === 'regroup'
              ? ' 重组并出 '
              : ' 打出 '}{' '}
          <TableValue kind="cards">{event.placedTileIds.length} 张</TableValue>
        </>
      )}
    </>
  ) : game.turnSeat ? (
    <>
      <Medal scene={scene} id={game.turnSeat} /> 先手
    </>
  ) : (
    ''
  );

  const scope =
    game.gameNumber +
    ':' +
    game.phase +
    ':' +
    turnScope(view.instanceId, view.branch, game);
  return (
    <div
      ref={root}
      className="rm-table"
      data-reduced={host.reducedMotion}
      data-light={host.light}
    >
      <Turn
        key={scope}
        {...{ game, host, root, saved, scope, box, last, reading, openLedger }}
      />
      {reading && (
        <Panel title="各家战绩" close={() => read(undefined)}>
          <Ledger scene={scene} />
          {last && (
            <p className="rm-last-move">
              <b>最近行动</b>
              {last}
            </p>
          )}
          {game.self && game.phase === 'playing' && (
            <p>
              {game.self.opened ? (
                <>
                  重组桌面时，至少要打出
                  <bdi data-table-cue="value">一张自己的手牌</bdi>。
                </>
              ) : (
                <>
                  首出只能用自己的牌，合计
                  <bdi data-table-cue="value">至少 30 点</bdi>。完成首出后的
                  <bdi data-table-cue="limit">下一回合</bdi>才能重组桌面。
                </>
              )}
            </p>
          )}
        </Panel>
      )}
      <span className="rm-flying-back" aria-hidden="true">
        <Deck />
      </span>
    </div>
  );
}

type TurnProps = Scene & {
  root: RefObject<HTMLDivElement | null>;
  scope: string;
  last: React.ReactNode;
  reading: boolean;
  openLedger: () => void;
  saved: ReturnType<typeof useSavedResult>;
  box: ReturnType<typeof useSize>;
};
type Overlay = '整理牌架' | '指定百搭' | '换下百搭' | '放弃本次试拼';
function Turn({
  game,
  host,
  root,
  scope,
  saved,
  box,
  last,
  reading,
  openLedger,
}: TurnProps) {
  const { view } = host;
  const scene = { game, host };
  const self = game.self;
  const playing = game.phase === 'playing';
  const active = !!self && playing && game.turnSeat === self.seatId;
  const forced = active && has(view.actions, 'pass');
  const mine = active && !forced;
  const context = useMemo(() => contextFor(game), [game]);
  const baseline = useMemo(() => initialDraft(game), [game]);
  const [sketch, set] = useState(() =>
    restoreSketch(game, context, scope, mine ? readCache(DRAFT) : null),
  );
  const { draft, picked } = sketch;
  const history = useRef<(Sketch & { cut?: string | undefined })[]>([]);
  const location = useRef<string | null>(null);
  const [overlay, show] = useState<Overlay | null>(null);
  const [inspect, seeTable] = useState(false);
  const [expanded, expand] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, reject] = useState(false);
  const busy = useRef(false);
  const locked = sending || host.locked || view.paused;

  const [columns, setColumns] = useState<HTMLElement | null>(null);
  const rackScope = JSON.stringify([
    view.instanceId,
    view.branch,
    game.gameNumber,
    self?.seatId,
  ]);
  const [order, reorder] = useState(() =>
    restoreRackCache(
      self ? readCache(RACK) : null,
      rackScope,
      self?.rack ?? [],
    ),
  );
  const check = useMemo(
    () => reviewTurn(game, draft, context),
    [game, draft, context],
  );
  const changed = JSON.stringify(baseline) !== JSON.stringify(draft);
  const regrouped = useMemo(
    () =>
      changed ? regroupedTiles(game.table, draft.groups) : saved?.regrouped,
    [changed, game.table, draft.groups, saved],
  );
  const swaps = exchanges(game, draft, context, picked);
  const one = picked.length === 1 ? picked[0] : undefined;
  const canSplit =
    one && draft.groups.some((group) => group.tiles.indexOf(one) > 0);
  const canReturn =
    picked.every((id) => context.originalRack.has(id)) &&
    picked.some((id) => !draft.rack.includes(id));
  const stock = forced
    ? 'pass'
    : mine && has(view.actions, 'draw')
      ? 'draw'
      : null;
  const result = !playing && !inspect;

  useLayoutEffect(() => {
    saveCache(
      DRAFT,
      mine && (changed || picked.length) ? { scope, draft, picked } : null,
    );
    const id = location.current;
    if (!id) return;
    location.current = null;
    const target = [
      ...root.current!.querySelectorAll<HTMLElement>('[data-rm-tile]'),
    ].find((el) => el.dataset.rmTile === id);
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (target && document.activeElement === document.body)
      target.focus({ preventScroll: true });
  }, [changed, draft, mine, picked, scope, root]);
  useLayoutEffect(() => {
    saveCache(RACK, self ? { scope: rackScope, order } : null);
  }, [order, rackScope, self]);
  useLayoutEffect(() => {
    if (columns) columns.scrollLeft = columns.scrollWidth;
  }, [picked, columns]);

  const motion = useTileMotion(
    root,
    host.reducedMotion || reading || !!overlay || view.paused,
  );
  function edit(
    next: TurnDraft,
    nextPicked: string[] = [],
    locate?: string,
    cut?: string,
  ) {
    if (!mine || locked || next === draft) return;
    motion.prepare();
    history.current.push({ ...sketch, cut });
    if (history.current.length > 60) history.current.shift();
    reject(false);
    location.current = locate ?? null;
    set({ draft: next, picked: nextPicked });
  }
  function select(ids: string[]) {
    if (!locked && mine) set({ draft, picked: ids });
  }
  function undo() {
    if (!mine || locked) return;
    const last = history.current.pop();
    if (last) {
      reject(false);
      motion.prepare();
      location.current = last.cut ?? last.picked[0] ?? null;
      set({ draft: last.draft, picked: last.picked });
    }
  }
  function place(ids: string[], where: Destination) {
    edit(move(draft, ids, where, context), [], ids[0]);
  }
  function trade(choice: (typeof swaps)[number]) {
    show(null);
    const next = exchange(draft, choice, context);
    edit(next.draft, next.picked, choice.id);
  }
  function sort(mode: RackSort) {
    motion.prepare();
    reorder({ ids: sortRack(self!.rack, mode), mode });
    show(null);
  }
  function shuffle(id: string, before: string | null) {
    motion.prepare();
    reorder((old) => moveRackTile(old, id, before));
  }
  async function submit(action: Action) {
    if (locked || busy.current) return;
    busy.current = true;
    setSending(true);
    reject(false);
    show(null);
    try {
      if (!(await host.act(action))) reject(true);
    } catch {
      reject(true);
    } finally {
      setSending(false);
      busy.current = false;
    }
  }
  const grip = useGrip(
    root,
    locked || reading || !!overlay,
    (id, { zone, target, box }) => {
      motion.release(id, box);
      try {
        if (zone === 'rack' && draft.rack.includes(id)) {
          shuffle(id, target);
          return;
        }
        if (!mine || zone === 'read') return;
        const ids = picked.includes(id) ? picked : [id];
        if (zone === 'new' || zone === 'rack') {
          place(ids, zone);
          return;
        }
        const group = draft.groups.find((g) => g.id === zone);
        if (
          !group ||
          (group.tiles.includes(id) &&
            ids.every((t) => group.tiles.includes(t)))
        )
          return;
        const swap = exchanges(game, draft, context, ids).find(
          (choice) => choice.id === target,
        );
        if (swap) {
          trade(swap);
          return;
        }
        place(ids, {
          group: group.id,
          index: target ? group.tiles.indexOf(target) : group.tiles.length,
        });
      } finally {
        motion.clear();
      }
    },
  );
  const surface = {
    game,
    context,
    sketch,
    locked,
    controls: (id: string) => ({
      ...grip(id, () =>
        select(
          picked.includes(id)
            ? picked.filter((t) => t !== id)
            : [...picked, id],
        ),
      ),
      disabled: locked,
      'aria-disabled': !mine,
    }),
  };
  const event = game.latest;
  const count = check.count;
  const waiting = !active && playing;
  const actor = game.turnSeat;
  const stage = !playing ? (
    host.finished ? (
      '整场结束'
    ) : (
      '本局结束'
    )
  ) : forced ? (
    '只能过牌'
  ) : mine ? (
    !self.opened ? (
      <span
        className="rm-threshold"
        data-met={check.points >= 30}
        style={
          {
            '--progress': Math.min(100, (check.points / 30) * 100) + '%',
          } as React.CSSProperties
        }
      >
        首出 {check.points}/30点
      </span>
    ) : changed || picked.length ? (
      '试拼 ' + count + ' 张'
    ) : (
      '可重组'
    )
  ) : (
    '第 ' + game.turnNumber + ' 回合'
  );
  const status = sending ? (
    '正在保存…'
  ) : failed ? (
    '未保存，可重试'
  ) : forced ? (
    '牌池已空，无牌可出'
  ) : waiting ? (
    last
  ) : !changed ? (
    self?.opened ? (
      <>
        可重组桌面，至少出 <bdi data-table-cue="value">1 张手牌</bdi>
      </>
    ) : (
      <>
        选手牌再点「拼新组」，首出满 <bdi data-table-cue="value">30 点</bdi>
      </>
    )
  ) : (
    check.issue || (
      <>
        出 <TableValue kind="cards">{count} 张</TableValue>，余{' '}
        <TableValue kind="cards">{draft.rack.length} 张</TableValue>
      </>
    )
  );
  const firstError = check.errors.keys().next().value;
  const prior = history.current.at(-1);
  const seam = prior?.cut;
  const source =
    seam && prior?.draft.groups.find((g) => g.tiles.includes(seam));
  const splitAt = source ? source.tiles.indexOf(seam!) : -1;
  function findTile(id: string) {
    const tile = [
      ...root.current!.querySelectorAll<HTMLElement>('[data-rm-tile]'),
    ].find((el) => el.dataset.rmTile === id);
    tile?.scrollIntoView({ block: 'center', inline: 'center' });
    tile?.focus({ preventScroll: true });
  }
  function findError() {
    const issue = [
      ...root.current!.querySelectorAll<HTMLElement>('[data-rm-group]'),
    ].find((el) => el.dataset.rmGroup === firstError);
    issue?.scrollIntoView({ block: 'center', inline: 'nearest' });
    issue?.querySelector('button')?.focus({ preventScroll: true });
  }
  return (
    <>
      <main
        className="rm-stage"
        data-role={self ? 'player' : 'host'}
        data-result={result}
        data-expanded={expanded}
        inert={reading || !!overlay}
        onKeyDown={(event) => {
          if (locked) return;
          if (event.key === 'Escape' && picked.length) {
            event.stopPropagation();
            select([]);
          } else if (event.key === 'Escape' && expanded) expand(false);
          else if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === 'z'
          ) {
            event.preventDefault();
            undo();
          }
        }}
      >
        <header className="rm-rail">
          <LobbyButton />
          <button
            className="rm-flat"
            aria-label="设置"
            title="设置"
            onClick={host.menu}
          >
            <MenuIcon />
          </button>
          <strong className="rm-round">
            {game.gameNumber} / {game.gameCount} 局
          </strong>
          {actor && (
            <div
              className="rm-actor"
              data-mine={active}
              data-rm-seat={self && !active ? actor : undefined}
              data-table-hint={name(scene, actor) + ' 行动中'}
            >
              <Medal scene={scene} id={actor} />
              <strong>
                {active ? (
                  '轮到你'
                ) : (
                  <>
                    <span data-player-name>{name(scene, actor)}</span> 行动中
                  </>
                )}
              </strong>
            </div>
          )}
          <strong
            className="rm-stage-name"
            data-waiting={!!self && waiting}
            aria-live="polite"
          >
            {stage}
          </strong>
          {playing && event && !self && (
            <span className="rm-last" data-rm-actor={event?.actor}>
              {last}
            </span>
          )}
          <span
            className="rm-pool"
            role="img"
            aria-label={'牌池剩 ' + game.poolCount + ' 张'}
            data-table-hint="牌池余量"
          >
            <Deck />
            <span className="rm-pool-label">牌池 </span>
            {game.poolCount}
          </span>
          {self && playing && (
            <button
              className="rm-flat rm-extend"
              aria-pressed={expanded}
              aria-label={expanded ? '显示牌架' : '展开桌面'}
              title={expanded ? '显示牌架' : '展开桌面'}
              onClick={() => expand(!expanded)}
            >
              <svg
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <rect
                  x="6"
                  y="6"
                  width="12"
                  height="12"
                  rx="2"
                  fill={expanded ? '#ffcb61' : '#5bcab9'}
                  stroke="#286472"
                  strokeWidth="1.5"
                />
                <path
                  stroke="#174f5b"
                  d={
                    expanded
                      ? 'M3 9H9V3M15 3V9H21M3 15H9V21M15 21V15H21'
                      : 'M9 3H3V9M15 3H21V9M3 15V21H9M15 21H21V15'
                  }
                />
              </svg>
            </button>
          )}
          <button
            className="rm-flat rm-scores"
            aria-label="各家战绩"
            title="各家战绩"
            onClick={openLedger}
          >
            <svg
              viewBox="0 0 26 26"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <g stroke="#5f3e2c" strokeWidth="1.7">
                <rect
                  x="2"
                  y="11"
                  width="6"
                  height="11"
                  rx="1"
                  fill="#5cbdb6"
                />
                <rect
                  x="9.5"
                  y="4"
                  width="7"
                  height="18"
                  rx="1"
                  fill="#ffcf56"
                />
                <rect
                  x="18"
                  y="14"
                  width="6"
                  height="8"
                  rx="1"
                  fill="#f68b63"
                />
                <path d="M2 23H24M12 8h2" strokeLinecap="round" />
              </g>
            </svg>
          </button>
        </header>
        {result ? (
          <div className="rm-finish">
            <Honours scene={scene} />
          </div>
        ) : (
          <Felt
            {...surface}
            forced={forced}
            drafting={changed}
            regrouped={regrouped}
            swaps={swaps.map((s) => s.id)}
            errors={check.errors}
            groupAction={(group, insert) => {
              if (insert) place(picked, { group: group.id });
              else
                select(
                  group.tiles.every((id) => picked.includes(id))
                    ? []
                    : [...new Set([...picked, ...group.tiles])],
                );
            }}
          />
        )}
        {!playing ? (
          <nav className="rm-controls">
            <button className="rm-key" onClick={() => seeTable(!inspect)}>
              {inspect ? '查看结算' : '查看终局牌桌'}
            </button>
            {failed && <span role="alert">未保存，可重试</span>}
            {game.phase === 'game-result' ? (
              has(view.lifecycleActions, 'next-game') ? (
                <button
                  className="rm-key rm-gold"
                  disabled={locked}
                  onClick={() => void submit({ type: 'next-game' })}
                >
                  下一局
                </button>
              ) : (
                <span>等待房主或管理员开局</span>
              )
            ) : (
              host.finished &&
              host.replay && (
                <button
                  className="rm-key rm-gold"
                  disabled={locked}
                  onClick={host.replay}
                >
                  原班再玩
                </button>
              )
            )}
          </nav>
        ) : self ? (
          <nav className="rm-controls" aria-label="试拼">
            {expanded && (
              <button className="rm-key" onClick={() => expand(false)}>
                牌架
              </button>
            )}
            {mine && (
              <button
                className="rm-icon"
                title="撤销"
                aria-label="撤销"
                disabled={locked || !history.current.length}
                onClick={undo}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 9H14A6 6 0 0 1 14 21H10M9 3L3 9L9 14" />
                </svg>
              </button>
            )}
            {picked.length ? (
              <>
                <button
                  className="rm-key"
                  aria-label="取消选牌"
                  disabled={locked}
                  onClick={() => select([])}
                >
                  取消
                </button>
                <div
                  ref={setColumns}
                  className="rm-picks"
                  role="group"
                  aria-label="拿起的牌"
                >
                  {picked.map((id) => {
                    const tile = context.tiles[id]!;
                    const face = tile.joker ? draft.bindings[id] : tile;
                    return (
                      <button
                        type="button"
                        onClick={() => findTile(id)}
                        className="rm-chip"
                        key={id}
                        data-color={face?.color ?? 'joker'}
                        aria-label={
                          '定位选牌，' + tileName(tile, draft.bindings[id])
                        }
                      >
                        {face?.color && <Pip color={face.color} />}
                        {tile.joker ? '★' : ''}
                        {face?.value}
                      </button>
                    );
                  })}
                </div>
                {canReturn && (
                  <button
                    className="rm-key"
                    disabled={locked}
                    data-drop="rack"
                    onClick={() => place(picked, 'rack')}
                  >
                    收回
                  </button>
                )}
                {canSplit && (
                  <button
                    className="rm-key"
                    disabled={locked}
                    title="从选中牌前拆开"
                    onClick={() => edit(split(draft, one), [], one, one)}
                  >
                    拆开
                  </button>
                )}
                {one && isJoker(one) && (
                  <button
                    className="rm-key"
                    disabled={locked}
                    onClick={() => show('指定百搭')}
                  >
                    指定百搭
                  </button>
                )}
                {!!swaps.length && (
                  <button
                    className="rm-key rm-gold"
                    disabled={locked}
                    onClick={() =>
                      swaps.length === 1 ? trade(swaps[0]!) : show('换下百搭')
                    }
                  >
                    换下百搭
                  </button>
                )}
                <button
                  className="rm-key rm-gold"
                  disabled={locked}
                  data-drop="new"
                  onClick={() => place(picked, 'new')}
                >
                  拼新组
                </button>
              </>
            ) : (
              <>
                {mine && (
                  <button
                    className="rm-icon"
                    aria-label="重置试拼"
                    title="重置试拼"
                    disabled={locked || !changed}
                    onClick={() => edit(baseline)}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 4V10H9M4 9A9 9 0 1 1 4 16" />
                    </svg>
                  </button>
                )}
                {source && mine && prior && (
                  <span
                    className="rm-seam"
                    role="group"
                    aria-label={
                      '拆开前，' +
                      source.tiles
                        .map((id) =>
                          tileName(
                            context.tiles[id]!,
                            prior.draft.bindings[id],
                          ),
                        )
                        .join('、')
                    }
                  >
                    <span>定位原组</span>
                    {source.tiles.map((id, i) => {
                      if (i < splitAt - 3 || i > splitAt + 2) return null;
                      const t = context.tiles[id]!;
                      const face = t.joker ? prior.draft.bindings[id] : t;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => findTile(id)}
                          aria-label={
                            '定位原组第' +
                            (i + 1) +
                            '张，' +
                            tileName(t, prior.draft.bindings[id])
                          }
                          className="rm-chip"
                          data-near={i === splitAt - 1 || i === splitAt}
                          data-cut={i === splitAt}
                          data-color={face?.color ?? 'joker'}
                        >
                          {face?.color && <Pip color={face.color} />}
                          {t.joker ? '★' : face?.value}
                        </button>
                      );
                    })}
                  </span>
                )}
                <span
                  className="rm-caption"
                  data-rm-actor={waiting ? event?.actor : undefined}
                  role="status"
                  data-alert={failed || !!firstError}
                >
                  {firstError && mine && !failed ? (
                    <button className="rm-error" onClick={findError}>
                      {status} 定位 ↗
                    </button>
                  ) : (
                    status
                  )}
                </span>
                {mine && (
                  <button
                    className="rm-key rm-gold"
                    disabled={!check.action || locked}
                    onClick={() => check.action && void submit(check.action)}
                  >
                    提交回合
                  </button>
                )}
              </>
            )}
          </nav>
        ) : null}
        {self && playing ? (
          <Rack
            {...surface}
            {...{ box, order, stock }}
            reorder={shuffle}
            arrange={() => show('整理牌架')}
            drawn={saved?.drawn}
            takeBack={(id) => place([id], 'rack')}
            draw={() => {
              if (stock) {
                if (changed || picked.length) show('放弃本次试拼');
                else void submit({ type: stock });
              }
            }}
          />
        ) : !self && playing ? (
          <Seats scene={scene} />
        ) : null}
      </main>
      {overlay && (
        <Panel title={overlay} close={() => show(null)}>
          {overlay === '整理牌架' && (
            <>
              <div className="rm-options">
                <button className="rm-key" onClick={() => sort('color')}>
                  按颜色
                </button>
                <button className="rm-key" onClick={() => sort('value')}>
                  按数字
                </button>
                <button className="rm-key" onClick={() => sort('dealt')}>
                  发牌顺序
                </button>
              </div>
              <p>拖动手牌，或聚焦手牌后按 Alt 和方向键调整位置。</p>
            </>
          )}
          {overlay === '指定百搭' && one && (
            <ChooseJoker
              initial={draft.bindings[one]}
              choose={(face) => {
                show(null);
                edit(bind(draft, one, face), picked, one);
              }}
            />
          )}
          {overlay === '换下百搭' && (
            <div className="rm-options">
              {swaps.map((choice) => {
                const face = draft.bindings[choice.id];
                return (
                  <button
                    className="rm-key"
                    key={choice.id}
                    onClick={() => trade(choice)}
                  >
                    第{' '}
                    {draft.groups.findIndex((g) => g.id === choice.group) + 1}{' '}
                    组 {face && COLOR_NAMES[face.color]}
                    {face?.value}
                  </button>
                );
              })}
            </div>
          )}
          {overlay === '放弃本次试拼' && stock && (
            <>
              <p>
                未提交的试拼会清空。
                {stock === 'draw' ? '新摸的牌下回合才能用。' : ''}
              </p>
              <div className="rm-options">
                <button className="rm-key" onClick={() => show(null)}>
                  继续试拼
                </button>
                <button
                  className="rm-key rm-gold"
                  disabled={locked}
                  onClick={() => void submit({ type: stock })}
                >
                  {stock === 'draw' ? '放弃并摸牌' : '放弃并过牌'}
                </button>
              </div>
            </>
          )}
        </Panel>
      )}
    </>
  );
}
