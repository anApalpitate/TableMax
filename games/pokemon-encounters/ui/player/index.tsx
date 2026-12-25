import { useState, useContext, useRef, type ReactNode } from 'react';
import { SavedMotion } from '../motion';
import type { JsonValue } from '@tablemax/game-sdk';
import type { Action } from '../../rules';
import type { PokemonView } from '../../rules/project';
import { Board, CardFace } from '../cards';
import { decisionGuidance } from '../decision-guidance';
import { DecisionHint } from '../DecisionHint';

import { DecisionFrame } from '../PlayerDecisionLayout';
import { original } from '../../variants/original';

// A location-only inset, deliberately independent of the cards, art and
// private peek. It shows the proposed pair even when the board is scrolled.
function PairMap({ slots }: { slots: number[] }) {
  const { columns, rows } = original.layout;
  const point = (n: number) => ({
    x: 8 + (n % columns) * 16,
    y: 8 + Math.floor(n / columns) * 16,
  });
  const a = point(slots[0]!),
    b = point(slots[1]!);
  return (
    <svg
      className="garden-pair-map"
      viewBox={`0 0 ${columns * 16} ${rows * 16}`}
      aria-hidden="true"
      focusable="false"
    >
      {Array.from({ length: columns * rows }, (_, i) => {
        const { x, y } = point(i);
        return (
          <rect
            key={i}
            x={x - 6}
            y={y - 6}
            width="12"
            height="12"
            rx="3"
            fill={
              slots[0] === i
                ? '#05665c'
                : slots[1] === i
                  ? '#ffcf52'
                  : '#f9e6bb'
            }
            stroke={slots.includes(i) ? '#513b20' : '#af9566'}
          />
        );
      })}
      <path
        d={`M${a.x} ${a.y} L${b.x} ${b.y}`}
        stroke="#503815"
        strokeWidth="2"
        strokeDasharray="2 2"
      />
      <circle cx={a.x} cy={a.y} r="2.5" fill="#ffffff" />
      <circle cx={b.x} cy={b.y} r="2.5" fill="#70421b" />
    </svg>
  );
}

/** Only slot numbers cross into the study, never cards or peek results. */
function PositionStudy({
  available,
  selected,
  locked,
  select,
}: {
  locked: boolean;
  select(slot: number): void;
  available: readonly number[];
  selected: readonly number[];
}) {
  const { columns, rows } = original.layout;
  return (
    <div
      role="group"
      aria-label="按位置选择卡位"
      className="garden-study"
      style={{ gridTemplateColumns: 'repeat(' + columns + ',1fr)' }}
    >
      {Array.from({ length: columns * rows }, (_, i) => (
        <button
          type="button"
          key={i}
          data-study-slot={i}
          disabled={locked || !available.includes(i)}
          aria-label={'选择位置 ' + (i + 1)}
          aria-pressed={selected.includes(i)}
          onClick={() => select(i)}
          data-open={available.includes(i) || undefined}
          data-order={selected.indexOf(i) + 1 || undefined}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}

export function PlayerControls({
  view,
  seatId,
  names,
  actions: input,
  locked,
  choose,
  showRules,
  guidanceEnabled = false,
  landscape = false,
  status,
  waiting,
}: {
  landscape?: boolean;
  status?: ReactNode;
  waiting?: string | undefined;
  view: PokemonView;
  seatId: string;
  names: Record<string, string>;
  actions: readonly JsonValue[];
  locked: boolean;
  choose(action: JsonValue): void;
  showRules?: ((chapter: string) => void) | undefined;
  guidanceEnabled?: boolean;
}) {
  const actions = input as readonly Action[];
  const motion = useContext(SavedMotion);
  const [selection, setSelection] = useState<Action | null>(null);
  const [first, setFirst] = useState<number | null>(null);
  const targets = view.seatOrder.filter((seat) =>
    actions.some(
      (action) => action.type === 'mew-target' && action.seat === seat,
    ),
  );
  const [target, setTarget] = useState(targets[0] ?? '');
  const otherSlots = actions.flatMap((a) =>
    a.type === 'mew-target' && a.seat === target ? [a.slot] : [],
  );
  const chooseOther = (slot: number) =>
    setSelection(
      selection?.type === 'mew-target' &&
        selection.seat === target &&
        selection.slot === slot
        ? null
        : (actions.find(
            (a) =>
              a.type === 'mew-target' && a.seat === target && a.slot === slot,
          ) ?? null),
    );
  const chooseOwn = (slot: number) => {
    if (view.phase === 'snorlax-choice') {
      if (first === null || first === slot) {
        setFirst(first === slot ? null : slot);
        setSelection(null);
      } else if (
        selection?.type === 'swap' &&
        (slot === selection.a || slot === selection.b)
      ) {
        setSelection(null);
      } else {
        setSelection(
          actions.find(
            (a) =>
              a.type === 'swap' &&
              a.a === Math.min(first, slot) &&
              a.b === Math.max(first, slot),
          ) ?? null,
        );
      }
    } else {
      const next =
        actions.find(
          (a) => 'slot' in a && a.type !== 'mew-target' && a.slot === slot,
        ) ?? null;
      setSelection(
        JSON.stringify(next) === JSON.stringify(selection) ? null : next,
      );
    }
  };
  const ownSlots =
    view.phase === 'snorlax-choice'
      ? [
          ...new Set(
            actions.flatMap((a) =>
              a.type === 'swap' &&
              (first === null || first === a.a || first === a.b)
                ? [a.a, a.b]
                : [],
            ),
          ),
        ]
      : actions.flatMap((a) =>
          'slot' in a && a.type !== 'mew-target' ? [a.slot] : [],
        );
  const selectedSlots =
    selection && 'slot' in selection && selection.type !== 'mew-target'
      ? [selection.slot]
      : selection?.type === 'swap'
        ? first === selection.b
          ? [selection.b, selection.a]
          : [selection.a, selection.b]
        : first === null
          ? []
          : [first];
  const short = (a: Action) =>
    a.type === 'draw'
      ? `从${a.source === 'deck' ? '牌库' : '弃牌顶'}取牌`
      : a.type === 'discard-held'
        ? '弃掉这张牌'
        : a.type === 'decline-ability'
          ? '跳过能力'
          : a.type === 'close-peek'
            ? '查看完成，关闭暗牌查看'
            : a.type === 'swap'
              ? `交换位置 ${a.a + 1} 和 ${a.b + 1}`
              : a.type === 'mew-target'
                ? `选择 ${names[a.seat]} 的位置 ${a.slot + 1}`
                : 'slot' in a
                  ? `${a.type === 'initial-flip' ? '翻开' : a.type === 'peek' ? '查看' : '换入'}位置 ${a.slot + 1}`
                  : '下一局';
  const intentActions = actions.filter(
    (a) =>
      !('slot' in a) &&
      a.type !== 'swap' &&
      a.type !== 'draw' &&
      a.type !== 'close-peek',
  );
  const intentButtons = intentActions.map((a) => (
    <button
      className={
        a.type === 'discard-held'
          ? 'intent-action discard-held-action'
          : a.type === 'decline-ability'
            ? 'intent-action secondary decline-ability'
            : 'intent-action secondary'
      }
      key={a.type}
      aria-label={short(a)}
      disabled={locked}
      onClick={() => choose(a)}
    >
      {a.type === 'discard-held'
        ? '弃掉'
        : a.type === 'decline-ability'
          ? '不发动'
          : short(a)}
    </button>
  ));
  const closePeek = (
    <button
      type="button"
      className="close-peek-action"
      aria-label="查看完成，关闭暗牌查看"
      disabled={locked || !actions.some((a) => a.type === 'close-peek')}
      onClick={() => {
        const close = actions.find((a) => a.type === 'close-peek');
        if (close) choose(close);
      }}
    >
      查看完成
    </button>
  );
  const privatePeek = view.peek && (
    <div className="private-peek charizard-peek" role="status">
      <p className="peek-caption">
        <strong>仅你可见</strong>
        <span>位置 {view.peek.slot + 1}</span>
        <span>牌仍朝下</span>
      </p>
      {!landscape && closePeek}
      <span className="private-peek-card">
        <CardFace card={view.peek.card} />
        <span
          className={`peek-flame ${motion.includes('@saved') ? 'peek-just-saved' : 'peek-static'}`}
          aria-hidden="true"
        >
          {['top', 'right', 'bottom', 'left'].map((edge) => (
            <svg
              key={edge}
              className={`flame-edge flame-${edge}`}
              viewBox="0 0 120 65"
              preserveAspectRatio="none"
            >
              <path
                fill="#ff732d"
                d="M2 62C-4 44 15 41 10 20c20 11 9 29 20 29 4-15 23-19 20-46 30 20 11 41 26 47 6-16 23-21 25-37 25 23 7 34 17 49Z"
              />
              <path
                fill="#ffd05a"
                d="M15 63c-6-11 7-14 7-25 10 7 6 19 17 20 9-15 14-15 18-31 13 15 4 25 21 31 10-5 12-17 17-21 0 13 15 19 13 26Z"
              />
            </svg>
          ))}
        </span>
      </span>
    </div>
  );
  const decisionRoot = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  return (
    <div
      ref={decisionRoot}
      onFocusCapture={(event) => {
        lastFocus.current = event.target;
      }}
      onBlurCapture={(event) => {
        // A media query may hide the focused shortcut one frame before the
        // parent switches layouts. Preserve that position, not a normal blur.
        if (event.relatedTarget || event.target.getClientRects().length)
          lastFocus.current = null;
      }}
      className="pokemon-player"
      data-phase={view.phase}
      data-draft={selection ? 'ready' : first !== null ? 'partial' : undefined}
      onKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          event.key !== 'Escape' ||
          locked ||
          (!selection && first === null)
        )
          return;
        event.preventDefault();
        setSelection(null);
        setFirst(null);
      }}
    >
      <DecisionFrame
        landscape={landscape}
        root={decisionRoot}
        lastFocus={lastFocus}
        context={
          <>
            {status}
            {landscape && !waiting && privatePeek}
            {(view.phase === 'draw' || view.phase === 'charizard-view') && (
              <DecisionHint
                guidance={decisionGuidance(view, actions, selection, first)}
                pending={locked}
                showRules={showRules}
                expanded={guidanceEnabled}
              />
            )}
          </>
        }
        field={
          waiting ? (
            <Board view={view} seatId={seatId} />
          ) : (
            <>
              {(landscape || view.phase !== 'charizard-view') &&
                view.phase !== 'mew-other' && (
                  <Board
                    view={view}
                    seatId={seatId}
                    slots={ownSlots}
                    selected={selectedSlots}
                    locked={locked}
                    select={chooseOwn}
                  />
                )}
              {!landscape && privatePeek}
              {view.phase === 'mew-other' && (
                <>
                  <div className="target-tabs" aria-label="选择朋友的场地">
                    {targets.map((seat) => (
                      <button
                        key={seat}
                        className="secondary"
                        aria-pressed={target === seat}
                        title={names[seat]}
                        aria-label={`选择 ${view.seatOrder.indexOf(seat) + 1} 号 ${names[seat]} 的场地`}
                        onClick={(event) => {
                          event.currentTarget.scrollIntoView({
                            block: 'nearest',
                            inline: 'nearest',
                          });
                          if (target === seat) return;
                          setTarget(seat);
                          setSelection(null);
                        }}
                        disabled={locked}
                      >
                        <span className="target-seat-number" aria-hidden="true">
                          {view.seatOrder.indexOf(seat) + 1}
                        </span>
                        <span className="target-seat-name">{names[seat]}</span>
                      </button>
                    ))}
                  </div>
                  {targets
                    .filter((seat) => seat === target)
                    .map((seat) => (
                      <section
                        key={seat}
                        className="target-board"
                        aria-label={names[seat]}
                      >
                        <Board
                          view={view}
                          seatId={seat}
                          slots={otherSlots}
                          selected={
                            selection?.type === 'mew-target' &&
                            selection.seat === seat
                              ? [selection.slot]
                              : []
                          }
                          locked={locked}
                          select={chooseOther}
                        />
                      </section>
                    ))}
                </>
              )}
            </>
          )
        }
        actions={
          <>
            {landscape &&
              !waiting &&
              !view.peek &&
              (ownSlots.length > 0 || view.phase === 'mew-other') && (
                <PositionStudy
                  selected={
                    selection?.type === 'mew-target'
                      ? [selection.slot]
                      : selectedSlots
                  }
                  available={view.phase === 'mew-other' ? otherSlots : ownSlots}
                  locked={locked}
                  select={view.phase === 'mew-other' ? chooseOther : chooseOwn}
                />
              )}
            {landscape && view.peek && !waiting && closePeek}
            {waiting ? (
              <p className="waiting-turn">{waiting}</p>
            ) : (
              <>
                <div className="player-action-bar">
                  {view.phase !== 'draw' && view.phase !== 'charizard-view' && (
                    <DecisionHint
                      guidance={decisionGuidance(
                        view,
                        actions,
                        selection,
                        first,
                      )}
                      pending={locked}
                      showRules={showRules}
                      expanded={guidanceEnabled}
                      hideAbilitySummary={
                        landscape && view.phase === 'charizard-choice'
                      }
                    />
                  )}
                  {ownSlots.length > 0 || view.phase === 'mew-other' ? (
                    <div className="submit-choice">
                      <p aria-live="polite">
                        {selection ? (
                          selection.type === 'mew-target' ? (
                            `${names[selection.seat]} 位置 ${selection.slot + 1}`
                          ) : 'slot' in selection ? (
                            selection.type === 'peek' ? (
                              `私看 ${selection.slot + 1} 号暗牌`
                            ) : selection.type === 'initial-flip' ? (
                              `翻开 ${selection.slot + 1} 号牌`
                            ) : view.phase === 'rocket-pikachu' ? (
                              `所有人换 ${selection.slot + 1} 号位`
                            ) : (
                              `换入 ${selection.slot + 1} 号位`
                            )
                          ) : selection.type === 'swap' ? (
                            <span className="swap-preview">
                              {!landscape && <PairMap slots={selectedSlots} />}
                              <b>{selectedSlots[0]! + 1}</b>
                              <span aria-hidden="true">⇄</span>
                              <b>{selectedSlots[1]! + 1}</b>交换位置
                            </span>
                          ) : (
                            '两张牌已选中'
                          )
                        ) : first !== null ? (
                          `已选 ${first + 1} 号位，再选一张`
                        ) : view.phase === 'snorlax-choice' ? (
                          '选择两张牌交换位置'
                        ) : view.phase === 'charizard-choice' ? (
                          '选择要查看的暗牌'
                        ) : view.phase === 'mew-other' ? (
                          '选择朋友的一张牌'
                        ) : view.phase === 'initial-flip' ? (
                          '选择要翻开的卡位'
                        ) : (
                          '选择换入位置'
                        )}
                      </p>
                      <div
                        className="choice-actions"
                        data-has-intent={intentActions.length > 0}
                      >
                        <button
                          className="confirm-action"
                          aria-label={selection ? short(selection) : undefined}
                          disabled={locked || !selection}
                          onClick={() => {
                            if (selection) choose(selection);
                          }}
                        >
                          {view.phase === 'initial-flip'
                            ? '翻开这张'
                            : view.phase === 'snorlax-choice'
                              ? '交换两张'
                              : view.phase === 'charizard-choice'
                                ? '查看这张'
                                : view.phase === 'mew-other'
                                  ? '选这张牌'
                                  : '换入这里'}
                        </button>
                        {intentButtons}
                        <button
                          className="secondary cancel-selection"
                          aria-keyshortcuts="Escape"
                          aria-label="取消卡片选择"
                          disabled={locked || (!selection && first === null)}
                          onClick={() => {
                            setSelection(null);
                            setFirst(null);
                          }}
                        >
                          取消
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="intent-actions">{intentButtons}</div>
                  )}
                </div>
              </>
            )}
          </>
        }
      />
    </div>
  );
}
