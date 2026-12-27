import { useRef, type ButtonHTMLAttributes, type CSSProperties } from 'react';
import type { RummikubView } from '../types';
import type { DraftContext, DraftGroup } from '../ui/draft';
import type { RackOrder } from '../ui/rack-order';
import { Deck, Jester, Piece, tileName } from './pieces';
import { balancedWidth, rackSize, tableSize, useSize } from './layout';
import { editable, landing, type Sketch } from './studio';

type Surface = {
  game: RummikubView;
  context: DraftContext;
  sketch: Sketch;
  locked: boolean;
  controls: (tile: string) => ButtonHTMLAttributes<HTMLButtonElement>;
};

type FeltProps = Surface & {
  errors: Map<string, string>;
  forced: boolean;
  swaps: string[];
  groupAction: (group: DraftGroup, insert: boolean) => void;
};

export function Felt({
  game,
  context,
  sketch: { draft, picked },
  locked,
  controls,
  groupAction,
  errors,
  swaps,
  forced,
}: FeltProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref);
  const sets = draft.groups.map((group) => ({
    group,
    enabled: !forced && editable(group, game, context),
    count: group.tiles.length,
  }));
  const size = tableSize(width, height, sets, !!game.self);
  const acting = !forced && game.self?.seatId === game.turnSeat;
  return (
    <section className="rm-field">
      <i />
      <i />
      <i />
      <i />
      <div
        className="rm-felt"
        ref={ref}
        data-drop={acting ? 'new' : undefined}
        aria-label={acting ? '桌面试拼，仅自己可见' : '已保存的桌面'}
        style={{ '--size': size + 'px' } as CSSProperties}
      >
        {!sets.length ? (
          <div className="rm-opening">
            <div className="rm-crest">
              <Jester />
            </div>
            {acting ? (
              <div className="rm-hint">
                <strong>{picked.length ? '点「拼新组」' : '三张起组'}</strong>
                <span>同色连号或同数异色</span>
              </div>
            ) : (
              <strong>{forced ? '无人出牌' : '首出 30 点'}</strong>
            )}
          </div>
        ) : (
          <div
            className="rm-melds"
            style={{ maxWidth: balancedWidth(width, sets, size) }}
          >
            {sets.map(({ group, enabled }, index) => {
              const add =
                enabled && picked.some((id) => !group.tiles.includes(id));
              const valid = add && !!landing(group, draft, picked);
              const caption = '第 ' + (index + 1) + ' 组';
              const issue = errors.get(group.id);
              const label = add
                ? '放入' + caption + (valid ? '，可成组' : '，暂拼')
                : '选择' + caption + '全部牌';
              return (
                <div
                  className="rm-set"
                  key={group.id}
                  data-rm-group={group.id}
                  data-invalid={!!issue}
                  data-drop={enabled ? group.id : 'read'}
                  data-target={add ? (valid ? 'valid' : 'try') : undefined}
                  aria-label={
                    caption +
                    '，' +
                    (issue ?? (group.kind === 'run' ? '顺子' : '同数组'))
                  }
                  role="group"
                >
                  {group.tiles.map((id) => (
                    <Piece
                      key={id}
                      tile={context.tiles[id]!}
                      face={draft.bindings[id]}
                      picked={picked.indexOf(id) + 1}
                      mark={
                        swaps.includes(id)
                          ? 'swap'
                          : context.originalRack.has(id)
                            ? 'draft'
                            : game.latest?.placedTileIds.includes(id)
                              ? 'placed'
                              : undefined
                      }
                      controls={enabled ? controls(id) : undefined}
                    />
                  ))}
                  {enabled && (
                    <button
                      className="rm-join"
                      title={label}
                      aria-label={label}
                      disabled={locked}
                      onClick={() => groupAction(group, add)}
                    >
                      <span>{add ? '+' : issue ? '!' : index + 1}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

type RackProps = Surface & {
  box: { width: number; height: number };
  order: RackOrder;
  reorder: (id: string, before: string | null) => void;
  arrange: () => void;
  takeBack: (id: string) => void;
  stock: 'draw' | 'pass' | null;
  draw: () => void;
  drawn: string | undefined;
};

export function Rack({
  box,
  game,
  sketch: { draft, picked },
  context,
  order,
  controls,
  arrange,
  takeBack,
  stock,
  draw,
  drawn,
  locked,
  reorder,
}: RackProps) {
  const { size, lines, columns, wing, scroll } = rackSize(
    box.width,
    box.height,
    order.ids.length,
  );
  const mine = game.self?.seatId === game.turnSeat;
  const visible =
    lines > 1 && !scroll
      ? Math.ceil(order.ids.length / lines)
      : Math.min(columns, order.ids.length);
  return (
    <div
      className="rm-rack"
      style={
        {
          '--size': size + 'px',
          '--wing': wing + 'px',
          '--rows': lines,
          '--columns': visible,
        } as CSSProperties
      }
      data-rm-seat={game.self!.seatId}
      data-scroll={scroll}
    >
      <button
        className="rm-sort"
        aria-label="整理牌架"
        onClick={arrange}
        disabled={locked}
      >
        <span aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        整理
      </button>
      <div
        className="rm-slots"
        data-drop="rack"
        role="group"
        aria-label="我的牌架"
      >
        {order.ids.map((id, index) => {
          const label = tileName(context.tiles[id]!, draft.bindings[id]);
          if (!draft.rack.includes(id))
            return (
              <button
                key={id}
                className="rm-gap"
                data-slot={id}
                disabled={locked}
                onClick={() => takeBack(id)}
                aria-label={'收回' + label}
                title={'收回' + label}
              >
                ↩
              </button>
            );
          return (
            <Piece
              key={id}
              tile={context.tiles[id]!}
              face={draft.bindings[id]}
              picked={picked.indexOf(id) + 1}
              mark={drawn === id ? 'drawn' : undefined}
              controls={{
                ...controls(id),
                title: label + '，拖动或按 Alt 与方向键整理',
                onKeyDown: (event) => {
                  const shift =
                    event.key === 'ArrowLeft'
                      ? -1
                      : event.key === 'ArrowRight'
                        ? 1
                        : event.key === 'ArrowUp'
                          ? -visible
                          : event.key === 'ArrowDown'
                            ? visible
                            : 0;
                  if (!event.altKey || !shift || locked) return;
                  event.preventDefault();
                  const target = Math.max(
                    0,
                    Math.min(order.ids.length - 1, index + shift),
                  );
                  reorder(
                    id,
                    order.ids[target > index ? target + 1 : target] ?? null,
                  );
                  event.currentTarget.focus();
                },
              }}
            />
          );
        })}
      </div>
      {stock && mine ? (
        <button
          className="rm-draw"
          disabled={locked}
          aria-label={stock === 'draw' ? '摸一张并结束回合' : '无牌可出，过牌'}
          title={stock === 'draw' ? '摸一张并结束回合' : '无牌可出，过牌'}
          onClick={draw}
        >
          {stock === 'draw' ? <Deck /> : <span aria-hidden="true">→</span>}
          {stock === 'draw' ? '摸牌' : '过牌'}
        </button>
      ) : (
        <strong className="rm-count">{draft.rack.length} 张</strong>
      )}
    </div>
  );
}
