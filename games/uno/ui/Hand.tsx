/* eslint-disable react-refresh/only-export-components -- Color labels are shared by the player and public table. */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  COLORS,
  type Action,
  type Card as UnoCard,
  type Color,
  type UnoView,
} from '../types';
import { Card, cardName } from './Card';
import { useHandOrder } from './use-hand-order';
import { HandOverview } from './HandOverview';

export const colorNames: Record<Color, string> = {
  red: '红色',
  yellow: '黄色',
  green: '绿色',
  blue: '蓝色',
};
const colorShapes: Record<Color, string> = {
  red: '●',
  yellow: '▲',
  green: '■',
  blue: '◆',
};

export function ColorChoice({
  locked,
  choose,
}: {
  locked: boolean;
  choose(color: Color): void;
}) {
  return (
    <div className="uno-colors" role="group" aria-label="选择下一位要跟的颜色">
      {COLORS.map((color) => (
        <button
          type="button"
          className={`uno-color-choice uno-color-choice--${color}`}
          key={color}
          disabled={locked}
          onClick={() => choose(color)}
        >
          <span aria-hidden="true">{colorShapes[color]}</span>
          {colorNames[color]}
        </button>
      ))}
    </div>
  );
}

export function Hand({
  game,
  actions,
  choose,
  locked,
  scope,
  boundary,
}: {
  scope: string;
  boundary: string;
  game: UnoView;
  actions: Action[];
  choose(action: Action): void;
  locked: boolean;
}) {
  const [selection, setSelection] = useState<{
    id: string;
    boundary: string;
  } | null>(null);
  const selected = selection?.boundary === boundary ? selection.id : null;
  const setSelected = (id: string | null) =>
    setSelection(id ? { id, boundary } : null);
  const self = game.self;
  const plays = actions.filter(
    (action): action is Extract<Action, { type: 'play' }> =>
      action.type === 'play',
  );
  const legalIds = new Set(plays.map((action) => action.cardId));
  const {
    ids,
    mode,
    scroll,
    drag,
    sort,
    down,
    move,
    up,
    cancel,
    canClick,
    shift,
  } = useHandOrder(self?.hand ?? [], legalIds, scope, boundary, locked);
  const selectedCard = self?.hand.find(
    (card) => card.id === selected && legalIds.has(card.id),
  );
  const choice = useRef<HTMLDivElement>(null);
  const cursor = useRef<{ boundary: string; id: string } | null>(null);
  const selectedId = selectedCard?.id;
  useLayoutEffect(() => {
    if (!selectedId) return;
    // Never focus a colour on entry. A second key press cannot confirm a wild.
    choice.current
      ?.querySelector<HTMLButtonElement>('.uno-wild-heading button')
      ?.focus({ preventScroll: true });
    choice.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selectedId, locked]);
  if (!self) return null;
  const byId = new Map(self.hand.map((card) => [card.id, card]));
  const ordered = ids.map((id) => byId.get(id)!);
  const showCard = (id: string) => {
    const card =
      scroll.current?.querySelectorAll<HTMLButtonElement>('.uno-hand-card')[
        ids.indexOf(id)
      ];
    if (!card) return;
    cursor.current = { id, boundary };
    card.focus({ preventScroll: true });
    card.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: 'instant',
    });
  };
  const locatePlayable = () => {
    const playable = ids.filter((id) => legalIds.has(id));
    const last =
      cursor.current?.boundary === boundary
        ? playable.indexOf(cursor.current.id)
        : -1;
    const next = playable[(last + 1) % playable.length];
    if (next) showCard(next);
  };
  const cancelWild = () => {
    setSelected(null);
    if (selectedId) requestAnimationFrame(() => showCard(selectedId));
  };
  const draw = actions.find((action) => action.type === 'draw');
  const pass = actions.find((action) => action.type === 'pass');
  const play = (card: UnoCard) => {
    if (locked || !legalIds.has(card.id)) return;
    if (!card.color) {
      setSelected(card.id);
      return;
    }
    const action = plays.find((action) => action.cardId === card.id)!;
    choose({
      ...action,
    });
  };
  return (
    <section
      className="uno-hand-section"
      aria-label="我的手牌"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && selectedCard) {
          event.stopPropagation();
          event.preventDefault();
          cancelWild();
        }
      }}
    >
      <div className="uno-hand-heading" inert={!!selectedCard}>
        <div className="uno-hand-title">
          <h2>
            手牌 <span>{self.hand.length} 张</span>
          </h2>
          <button
            type="button"
            className="uno-icon-button"
            onClick={sort}
            aria-label={mode === 'color' ? '按数字排序' : '按颜色排序'}
            title={mode === 'color' ? '按数字排序' : '按颜色排序'}
          >
            <svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M5 4v16m-3-3 3 3 3-3M12 5h9M12 12h6M12 19h3" />
            </svg>
          </button>
          {legalIds.size > 0 && (
            <button
              type="button"
              className="uno-icon-button uno-locate-card"
              aria-label={`定位可出牌，共 ${legalIds.size} 张`}
              title="逐张定位可出牌"
              disabled={locked}
              onClick={locatePlayable}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <rect x="3" y="3" width="12" height="18" rx="2" />
                <path d="m6 12 2 2 4-5m6-1 4 4-4 4" />
              </svg>
            </button>
          )}
        </div>
        <div className="uno-hand-actions">
          {draw && (
            <button
              className="uno-primary"
              type="button"
              disabled={locked}
              onClick={() => choose(draw)}
            >
              摸一张
            </button>
          )}
          {pass && (
            <button
              className="uno-primary"
              type="button"
              disabled={locked}
              onClick={() => choose(pass)}
            >
              保留过牌
            </button>
          )}
        </div>
      </div>
      <div
        className="uno-hand-scroll"
        inert={!!selectedCard}
        ref={scroll}
        tabIndex={0}
        aria-label="横向浏览全部手牌"
      >
        <div
          className="uno-hand-cards"
          style={
            { '--uno-slots': Math.max(1, ordered.length - 1) } as CSSProperties
          }
          data-insert-end={drag && drag.before === null ? true : undefined}
        >
          {ordered.map((card, index) => (
            <button
              type="button"
              key={card.id}
              data-card-id={card.id}
              className={`uno-hand-card${legalIds.has(card.id) ? ' uno-hand-card--legal' : ''}${card.id === self.drawnCardId ? ' uno-hand-card--drawn' : ''}${drag?.id === card.id ? ' uno-hand-card--dragging' : ''}${drag?.before === card.id ? ' uno-hand-card--insert' : ''}`}
              aria-disabled={locked || !legalIds.has(card.id)}
              onPointerDown={(event) => down(event, card.id)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={cancel}
              onLostPointerCapture={cancel}
              onClick={() => {
                if (canClick()) play(card);
              }}
              onKeyDown={(event) => {
                if (
                  event.altKey &&
                  ['ArrowLeft', 'ArrowRight'].includes(event.key)
                ) {
                  event.preventDefault();
                  shift(card.id, event.key === 'ArrowLeft' ? -1 : 1);
                } else if (
                  !event.altKey &&
                  !event.ctrlKey &&
                  !event.metaKey &&
                  ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
                ) {
                  event.preventDefault();
                  const delta = event.key === 'ArrowLeft' ? -1 : 1;
                  const index =
                    event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? ids.length - 1
                        : ids.indexOf(card.id) + delta;
                  const target = ids[index];
                  if (target) showCard(target);
                }
              }}
              aria-label={`${cardName(card)}${card.id === self.drawnCardId ? '，刚摸到' : ''}${legalIds.has(card.id) ? '，可出牌' : ''}`}
              style={
                {
                  '--card-tilt':
                    ordered.length < 2 || ordered.length > 12
                      ? '0deg'
                      : (index / (ordered.length - 1) - 0.5) * 4 + 'deg',
                  '--card-rise':
                    ordered.length < 2 || ordered.length > 12
                      ? '0px'
                      : (index / (ordered.length - 1) - 0.5) ** 2 * 24 + 'px',
                } as CSSProperties
              }
            >
              <Card card={card} />
              {card.id === self.drawnCardId && (
                <span className="uno-new-card">刚摸到</span>
              )}
            </button>
          ))}
        </div>
      </div>
      {ordered.length >= 8 && !selectedCard && (
        <HandOverview scroll={scroll} cards={ordered} />
      )}
      {selectedCard && (
        <div
          className="uno-wild-selection"
          ref={choice}
          role="group"
          aria-label="万能牌颜色选择"
        >
          <div className="uno-wild-heading">
            <strong>{cardName(selectedCard)}，选择颜色</strong>
            <button type="button" onClick={cancelWild}>
              取消
            </button>
          </div>
          {selectedCard.kind === 'wild-draw-four' && (
            <p>
              无当前颜色才可出 +4，对方可质疑。
              {game.drawPenalty && (
                <strong>传递后累计补 {game.drawPenalty.count + 4} 张</strong>
              )}
            </p>
          )}
          <ColorChoice
            locked={locked}
            choose={(color) => {
              const action = plays.find(
                (action) =>
                  action.cardId === selectedCard.id && action.color === color,
              );
              if (action)
                choose({
                  ...action,
                });
            }}
          />
        </div>
      )}
    </section>
  );
}
