import './journal.css';
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import type { Page, CampProps } from './Camp';
import { animals, describe, points, slots, type Field } from './field';
import { Badge, Portrait, Stars, Tile } from './Pieces';

const tabs: Record<Page, string> = {
  boards: '场地',
  piles: '牌堆',
  cards: '图鉴',
  events: '记录',
};
function Notebook({ c, close }: { c: CampProps; close: () => void }) {
  const { t } = c;
  return (
    <div className="pk-notebook">
      {t.order.map((id) => {
        const score = t.result?.scores[id];
        const seat = t.member(id);
        return (
          <article
            key={id}
            className="pk-sheet"
            data-on={t.active(id) || t.winners.includes(id)}
          >
            <div className="pk-line">
              <Badge t={t} id={id} picture={c.avatar(id)} />
              <h3>
                {t.name(id)}
                {t.me === id ? '（你）' : ''}
              </h3>
              <Stars count={t.game.winsBySeat[id]!} />
            </div>
            <div className="pk-person">
              {seat?.controller === 'bot'
                ? '电脑'
                : seat?.online
                  ? '在线'
                  : '离线'}
              {t.winners.includes(id)
                ? ' · 胜出'
                : t.dealt
                  ? t.active(id)
                    ? ' · 待翻牌'
                    : ' · 已翻牌'
                  : t.active(id)
                    ? ' · 行动中'
                    : ''}
              {score && <strong>总分 {score.total}</strong>}
            </div>
            <div className="pk-overview">
              {t.game.boards[id]!.map(({ card }, i) => (
                <span
                  key={i}
                  title={slots[i] + ' ' + describe(card)}
                  aria-label={slots[i] + ' ' + describe(card)}
                  role="img"
                >
                  <Tile
                    face={card}
                    copy={score?.copies.find((a) => a.slot === i)?.value}
                  />
                  <span>{card?.name ?? '暗牌'}</span>
                </span>
              ))}
              {score?.columns.map((n, i) => (
                <strong key={i}>
                  {score.values[i] === score.values[i + 3]
                    ? '配对 0'
                    : n + ' 分'}
                </strong>
              ))}
            </div>
            {score?.copies.map((copy) => (
              <p key={copy.slot}>
                {copy.path.map((n) => slots[n]).join(' → ')} 复制{' '}
                {points(copy.value)} 分
              </p>
            ))}
            {t.targets.includes(id) && (
              <button
                type="button"
                className="pk-action pk-primary"
                disabled={c.blocked}
                onClick={() => {
                  c.select({ target: id });
                  close();
                }}
              >
                选择{t.number(id)}号场地
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
function PileList({ t }: { t: Field }) {
  const { game: g } = t;
  const list =
    t.publicTable && g.discard
      ? g.discard.slice().reverse()
      : g.discardTop
        ? [g.discardTop]
        : [];
  return (
    <>
      <h3>
        <span>牌库 {g.deckCount} 张</span> <span>弃牌 {g.discardCount} 张</span>
      </h3>
      {g.held && <p>当前暂持 {describe(g.held)}</p>}
      {list.length === 0 ? (
        <p>弃牌堆为空</p>
      ) : (
        <div className="pk-album">
          {list.map((card, i) => (
            <div key={i}>
              <Portrait id={card.categoryId} />
              <strong>{i === 0 ? '顶牌' : '第 ' + (i + 1) + ' 张'}</strong>
              {describe(card)}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
function ExpeditionLog({ c }: { c: CampProps }) {
  const { t } = c;
  const entries = t.game.events.slice().reverse();
  if (!entries.length) return <p>还没有人翻牌。</p>;
  return (
    <ol className="pk-events" aria-label="探险记录">
      {entries.map((entry) => {
        const action = entry.action;
        const creature = action?.cardCategory;
        return (
          <li key={entry.id} data-result={entry.kind === 'round-result'}>
            <span className="pk-log-mark" aria-hidden="true">
              {action?.actor ? (
                <Badge
                  t={t}
                  id={action.actor}
                  picture={c.avatar(action.actor)}
                />
              ) : (
                <span className="pk-emblem" />
              )}
            </span>
            <div className="pk-log-entry">
              <strong>{t.recount(entry)}</strong>
              {entry.kind === 'round-result' && <span>小局结算</span>}
            </div>
            {creature && <Portrait id={creature} />}
          </li>
        );
      })}
    </ol>
  );
}

export function Journal({
  page,
  close,
  c,
}: {
  page: Page;
  close: () => void;
  c: CampProps;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const { t } = c;
  const focus = t.focus?.categoryId;
  useLayoutEffect(() => {
    const root = panel.current;
    if (!root) return;
    active.current?.focus({ preventScroll: true });
    const body = root.querySelector('.pk-pages');
    if (body) body.scrollTop = 0;
  }, [page]);
  useLayoutEffect(() => {
    if (page === 'cards' && focus)
      panel.current
        ?.querySelector('[data-current="true"]')
        ?.scrollIntoView({ block: 'nearest' });
  }, [page, focus]);
  function keys(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
    if (e.key !== 'Tab') return;
    const buttons = panel.current?.querySelectorAll<HTMLButtonElement>(
      'button:not(:disabled)',
    );
    const first = buttons?.[0],
      last = buttons?.[buttons.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  return (
    <div
      className="pk-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={panel}
        className="pk-journal"
        role="dialog"
        aria-modal="true"
        aria-label="野外手册"
        onKeyDown={keys}
      >
        <div className="pk-tabs">
          {(Object.keys(tabs) as Page[]).map((p) => (
            <button
              type="button"
              key={p}
              ref={page === p ? active : undefined}
              aria-pressed={page === p}
              onClick={() => c.show(p)}
            >
              {tabs[p]}
            </button>
          ))}
          <button type="button" aria-label="关闭手册" onClick={close}>
            ×
          </button>
        </div>
        <div className="pk-pages" tabIndex={0}>
          {page === 'boards' ? (
            <Notebook c={c} close={close} />
          ) : page === 'piles' ? (
            <PileList t={t} />
          ) : page === 'events' ? (
            <ExpeditionLog c={c} />
          ) : (
            <div className="pk-dex">
              {animals.map((a) => (
                <article
                  key={a.categoryId}
                  data-current={a.categoryId === focus && !t.peek}
                >
                  <Portrait id={a.categoryId} />
                  <div>
                    <h3>
                      {a.name} {points(a.value)} 分
                    </h3>
                    <b>共 {a.quantity} 张</b>
                    {a.ability && <p>{a.ability}</p>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
