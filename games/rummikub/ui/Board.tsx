import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { OverlayPanel, ScenePlane } from '@tablemax/web-host';
import type { DraftContext, DraftGroup, TurnDraft } from './draft';
import { NumberTile } from './NumberTile';
import { ControlIcon } from './ControlIcon';
import { workshopLayout } from './workshop-layout';
import { parseMeld } from '../shared/melds';

function TableInlay({ opening = false }: { opening?: boolean }) {
  return (
    <div className="rk-inlay-center" aria-hidden="true">
      <ScenePlane width={880} height={210} className="rk-atelier">
        <g stroke="currentColor" fill="none" opacity=".56">
          {[1, -1].map((s) => (
            <g
              key={s}
              transform={s === 1 ? undefined : 'translate(880 0) scale(-1 1)'}
            >
              <path d="M273 101H129Q90 101 90 65Q90 44 112 44Q130 44 130 58Q130 74 115 74M288 109H120Q78 109 78 151Q78 174 102 174Q118 174 118 160" />
              <path d="M89 96 72 105 89 114 106 105Z" fill="currentColor" />
              <circle cx="56" cy="105" r="4" fill="currentColor" />
              <path
                d="M150 93 Q155 79 181 86Q172 93 150 93Z M172 115Q179 131 208 122Z"
                fill="currentColor"
              />
            </g>
          ))}
        </g>
      </ScenePlane>

      <svg
        className="rk-inlay"
        viewBox="0 0 320 105"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
      >
        <path d="M3 68h73l10-10 10 10h12M212 68h12l10-10 10 10h73M52 75h32l6 6 6-6h16M208 75h16l6 6 6-6h32" />
        <g strokeWidth="2.2">
          {[-1, 0, 1].map((side) => (
            <g
              key={side}
              transform={`translate(${160 + side * 44} ${side ? 21 : 7}) rotate(${side * 14} 0 36)`}
            >
              <rect x="-19" width="38" height="68" rx="6" fill="#146459" />
              <rect
                x="-15"
                y="4"
                width="30"
                height="60"
                rx="4"
                strokeWidth="1"
              />
              {side < 0 ? (
                <circle cy="34" r="8" />
              ) : side === 0 ? (
                <path d="m0 19 10 15-10 15-10-15Z" />
              ) : (
                <path d="M0 22 10 43H-10Z" />
              )}
            </g>
          ))}
        </g>
      </svg>
      {opening && (
        <div className="rk-open-stamp">
          首出 <b>30</b> 点起
        </div>
      )}
    </div>
  );
}

/** Long runs can extend beyond one phone width. Page through the strip in
 * place, keeping one tile as the visual anchor between consecutive pages. */
function MeldStrip({
  children,
  total,
  browsing,
  index,
}: {
  children: ReactNode;
  total: number;
  browsing: boolean;
  index: number;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({ first: 1, last: total });
  useLayoutEffect(() => {
    const row = strip.current;
    if (!row || !browsing) return;
    const measure = () => {
      const bounds = row.getBoundingClientRect();
      const visible = Array.from(row.children).flatMap((child, i) => {
        const rect = child.getBoundingClientRect();
        return rect.left >= bounds.left - 0.5 &&
          rect.right <= bounds.right + 0.5
          ? [i + 1]
          : [];
      });
      const first = visible.at(0) ?? 1,
        last = visible.at(-1) ?? total;
      setRange((previous) =>
        previous.first === first && previous.last === last
          ? previous
          : { first, last },
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.addEventListener('scroll', measure);
    measure();
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', measure);
    };
  }, [total, browsing]);
  const page = (direction: number) => {
    const row = strip.current;
    if (!row) return;
    // Keep one whole tile at the join, even with non-default font or
    // tile sizes. The same measured pitch is used in both directions.
    const first = row.children[0],
      second = row.children[1];
    if (!first || !second) return;
    const pitch =
      second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    if (pitch <= 0) return;
    const slots = Math.max(1, Math.floor(row.clientWidth / pitch) - 1);
    row.scrollBy({ left: direction * slots * pitch, behavior: 'instant' });
  };
  const overflow = browsing && (range.first > 1 || range.last < total);
  return (
    <div className="rk-strip">
      <div ref={strip} className="rk-meld-tiles">
        {children}
      </div>
      {overflow && (
        <div className="rk-strip-nav">
          <button
            type="button"
            aria-label={`第 ${index} 组前一段`}
            disabled={range.first === 1}
            onClick={() => page(-1)}
          >
            ‹
          </button>
          <span>
            {range.first}–{range.last} / {total} 张
          </span>
          <button
            type="button"
            aria-label={`第 ${index} 组后一段`}
            disabled={range.last === total}
            onClick={() => page(1)}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

export function DraftBoard({
  draft,
  context,
  selected,
  choose,
  chooseGroup,
  move,
  split,
  sort,
  changeKind,
  disabled,
  opened,
}: {
  draft: TurnDraft;
  context: DraftContext;
  selected: string[];
  choose(id: string): void;
  chooseGroup(ids: string[]): void;
  move(group: string, index?: number): void;
  split(group: string, before: string): void;
  sort(group: string): void;
  changeKind(group: string, kind: DraftGroup['kind']): void;
  disabled: boolean;
  opened: boolean;
}) {
  const [tools, setTools] = useState<string | null>(null);
  return (
    <div className="rk-table" data-draft-table>
      {!draft.groups.length && (
        <div className="rk-empty-table">
          <TableInlay />
        </div>
      )}
      {draft.groups.map((group, index) => {
        const original = group.id.startsWith('saved-');
        const readonly = !opened && original;
        const bound = group.tiles.every(
          (id) => !context.tiles[id]?.joker || draft.bindings[id],
        );
        const legal =
          bound && parseMeld(group.tiles, draft.bindings, group.kind) !== null;
        const canSplit =
          selected.length === 1 && group.tiles.indexOf(selected[0]!) > 0;
        const compact = legal && !readonly && group.tiles.length <= 4;
        return (
          <article
            key={group.id}
            className={`rk-meld${legal ? '' : ' rk-meld--incomplete'}${readonly ? ' rk-meld--readonly' : ''}`}
            data-group-id={group.id}
            data-kind={group.kind}
            data-compact={compact || undefined}
            data-group-legal={legal}
            tabIndex={-1}
            aria-label={`第 ${index + 1} 组${legal ? '' : '，待整理'}`}
          >
            <div className="rk-meld-heading">
              <h3>
                <span>{index + 1}</span>
                {group.kind === 'run' ? '顺子' : '同数组'}
              </h3>
              {!legal && <span className="rk-group-state">待整理</span>}
              {readonly ? (
                <span className="rk-group-state">首出前只读</span>
              ) : (
                <button
                  className="rk-icon-button"
                  type="button"
                  aria-label={`第 ${index + 1} 组操作`}
                  aria-expanded={tools === group.id}
                  onClick={() => setTools(tools === group.id ? null : group.id)}
                  disabled={disabled}
                >
                  <ControlIcon name="more" />
                </button>
              )}
            </div>
            <MeldStrip
              total={group.tiles.length}
              index={index + 1}
              browsing={readonly || !selected.length}
            >
              {group.tiles.map((id) => (
                <NumberTile
                  key={id}
                  tile={context.tiles[id]!}
                  {...(draft.bindings[id]
                    ? { binding: draft.bindings[id] }
                    : {})}
                  selected={selected.indexOf(id) + 1}
                  placed={context.originalRack.has(id)}
                  {...(!readonly ? { onSelect: () => choose(id) } : {})}
                  disabled={disabled}
                />
              ))}
            </MeldStrip>
            {!readonly && (
              <div
                className="rk-meld-drop"
                data-has-selection={selected.length > 0}
              >
                <button
                  type="button"
                  disabled={disabled || !selected.length}
                  onClick={() => move(group.id, 0)}
                  aria-label="放到开头"
                >
                  {compact ? '组首' : '放到开头'}
                </button>
                <button
                  type="button"
                  disabled={disabled || !selected.length}
                  onClick={() => move(group.id)}
                  aria-label="放到末尾"
                >
                  {compact ? '组尾' : '放到末尾'}
                </button>
              </div>
            )}
            {tools === group.id && !readonly && (
              <OverlayPanel
                title={`第 ${index + 1} 组操作`}
                close={() => setTools(null)}
                className="rk-overlay"
              >
                <div className="rk-screen rk-panel rk-selection-actions">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      chooseGroup(group.tiles);
                      setTools(null);
                    }}
                  >
                    选中整组
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      sort(group.id);
                      setTools(null);
                    }}
                  >
                    按数字排
                  </button>
                  <button
                    type="button"
                    disabled={disabled || !canSplit}
                    onClick={() => {
                      if (selected[0]) split(group.id, selected[0]);
                      setTools(null);
                    }}
                  >
                    从选中牌拆分
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      changeKind(
                        group.id,
                        group.kind === 'run' ? 'group' : 'run',
                      );
                      setTools(null);
                    }}
                  >
                    {group.kind === 'run' ? '改为同数组' : '改为顺子'}
                  </button>
                </div>
              </OverlayPanel>
            )}
          </article>
        );
      })}
    </div>
  );
}

/** Observe the available felt, independent of the groups' intrinsic size.
 * Read-only displays can use all the space. The private draft and rack
 * have their own editable flow and never receive these coordinates. */
function useFelt(sizeToTable: boolean) {
  const surface = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const node = surface.current;
    if (!node || !sizeToTable) return;
    const measure = () => {
      const width = node.clientWidth - 24,
        height = node.clientHeight - 24;
      setBounds((last) =>
        last.width === width && last.height === height
          ? last
          : { width, height },
      );
    };
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    measure();
    return () => resize.disconnect();
  }, [sizeToTable]);
  return { surface, bounds };
}
export function PublicBoard({
  table,
  placed = [],
  sizeToTable = false,
}: {
  table: import('../types').Meld[];
  placed?: string[];
  sizeToTable?: boolean;
}) {
  const recent = new Set(placed);
  const { surface, bounds } = useFelt(sizeToTable);
  const fit =
    sizeToTable &&
    workshopLayout(
      bounds.width,
      bounds.height,
      table.map((g) => g.tiles.length),
    );
  return (
    <div
      className="rk-table rk-table--public"
      ref={surface}
      data-rk-felt={sizeToTable || undefined}
      data-rk-shelves={
        fit ? (fit.compact ? 'packed' : fit.side ? 'side' : 'top') : undefined
      }
      style={
        fit
          ? ({
              '--rk-block-width': fit.tile + 'px',
              '--rk-block-height': fit.block + 'px',
              '--rk-group-padding': fit.padding + 'px',
              '--rk-block-gap': fit.gutter + 'px',
              '--rk-heading-size': fit.header + 'px',
            } as CSSProperties)
          : undefined
      }
      data-saved-table
      data-density={table.length >= 9 ? 'dense' : 'regular'}
    >
      {fit && fit.groups.every((group) => group.x > bounds.width * 0.22) && (
        <ScenePlane width={1050} height={305} className="rk-gilt-flourish">
          {[1, -1].map((side) => (
            <g
              key={side}
              transform={
                side === 1 ? undefined : 'translate(1050 0) scale(-1 1)'
              }
              fill="none"
              stroke="currentColor"
            >
              <path d="M24 152H130L160 122H205L228 145M24 158H130L160 188H205L228 165" />
              <path d="M96 149Q46 103 83 79Q110 65 120 88Q126 106 108 108Q95 108 98 96M96 161Q46 207 83 231Q110 245 120 222Q126 204 108 202Q95 202 98 214" />
              <path
                d="M129 136C100 98 136 70 165 64C164 92 135 99 129 136ZM129 174C100 212 136 240 165 246C164 218 135 211 129 174Z"
                fill="currentColor"
                opacity=".47"
              />
              <path
                d="M46 155L58 143L70 155L58 167ZM156 155L181 130L206 155L181 180Z"
                fill="currentColor"
                opacity=".6"
              />
              <path d="M174 155L181 143L188 155L181 167Z" fill="#07483e" />
            </g>
          ))}
        </ScenePlane>
      )}
      {!table.length && (
        <div className="rk-empty-table">
          <TableInlay opening />
          <p>等待首出</p>
        </div>
      )}
      {table.map((group, index) => (
        <article
          className="rk-meld"
          data-sequence={index + 1}
          style={
            fit
              ? {
                  left: fit.groups[index]!.x + 12,
                  top: fit.groups[index]!.y + 12,
                  width: fit.groups[index]!.width,
                  height: fit.groups[index]!.height,
                }
              : undefined
          }
          data-kind={group.kind}
          data-fresh={
            group.tiles.some((p) => recent.has(p.tileId)) || undefined
          }
          key={group.tiles.map((tile) => tile.tileId).join(':')}
        >
          <div className="rk-meld-heading">
            <h3>
              <span>{index + 1}</span>
              <b>{group.kind === 'run' ? '顺子' : '同数组'}</b>
            </h3>
          </div>
          <MeldStrip
            index={index + 1}
            browsing={!fit}
            total={group.tiles.length}
          >
            {group.tiles.map((placement) => (
              <NumberTile
                key={placement.tileId}
                tile={{
                  id: placement.tileId,
                  color: placement.color,
                  value: placement.value,
                  joker: placement.tileId.startsWith('joker-'),
                }}
                {...(placement.tileId.startsWith('joker-')
                  ? {
                      binding: {
                        color: placement.color,
                        value: placement.value,
                      },
                    }
                  : {})}
                placed={recent.has(placement.tileId)}
              />
            ))}
          </MeldStrip>
        </article>
      ))}
    </div>
  );
}
