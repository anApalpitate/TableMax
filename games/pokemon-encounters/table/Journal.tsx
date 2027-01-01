import { TableValue } from '@tablemax/web-host';
import './journal.css';
import { ActionLine } from './ActionLine';
import { abilityDescriptions } from './ability-descriptions';
import { cardArt } from '../../../assets/games/pokemon-encounters/catalog';
import { AbilityIcon } from '../ui/AbilityIcon';
import { abilityMark } from '../ui/ability-mark';
import {
  useState,
  type CSSProperties,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from 'react';
import type { Page, CampProps } from './Camp';
import { animals, describe, points, slots } from './field';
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
    <>
      <div className="pk-field-summary">
        <strong>
          第 {t.game.roundNumber} 局 · {t.order.length} 人
        </strong>
        <button
          type="button"
          className="pk-action"
          onClick={() => c.show('piles')}
        >
          <JournalIcon page="piles" />
          牌堆
        </button>
      </div>
      <div
        className="pk-notebook"
        style={
          {
            '--seats': t.order.length,
            '--half-rows': Math.ceil(t.order.length / 2),
            '--third-rows': Math.ceil(t.order.length / 3),
          } as CSSProperties
        }
      >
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
                  aria-label={'选择' + t.number(id) + '号场地'}
                  disabled={c.blocked}
                  onClick={() => {
                    c.select({ target: id });
                    close();
                  }}
                >
                  <Badge t={t} id={id} picture={c.avatar(id)} /> 选择场地
                </button>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}
function PileList({ c }: { c: CampProps }) {
  const { t } = c;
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
        <span>
          牌库 <TableValue kind="cards">{g.deckCount} 张</TableValue>
        </span>{' '}
        <span>
          弃牌 <TableValue kind="cards">{g.discardCount} 张</TableValue>
        </span>
      </h3>
      {g.held && (
        <p className="pk-event-action">
          {t.actor && <Badge t={t} id={t.actor} picture={c.avatar(t.actor)} />}
          暂持
          <span className="pk-event-card">
            <Portrait id={g.held.categoryId} />
          </span>
          {describe(g.held)}
        </p>
      )}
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
  if (!entries.length)
    return (
      <div className="pk-empty-log">
        <JournalIcon page="events" />
        <div>
          <h3>第 {t.game.roundNumber} 局 · 等待首次翻牌</h3>
          <p>有人翻牌后，这里会按时间列出公开行动，最新一条在最上方。</p>
        </div>
      </div>
    );
  return (
    <ol className="pk-events" aria-label="探险记录">
      {entries.map((entry, i) => {
        return (
          <li
            key={entry.id}
            data-latest={i === 0}
            data-result={entry.kind === 'round-result'}
          >
            <div className="pk-log-entry">
              {i === 0 && <b className="pk-log-latest">最新</b>}
              <strong>
                <ActionLine t={t} entry={entry} avatar={c.avatar} />
              </strong>
              {entry.kind === 'round-result' && <span>小局结算</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const descriptions: Readonly<Record<string, string>> = abilityDescriptions;
const sections = [
  ['all', '全部'],
  ['basic', '数字牌'],
  ['power', '能力牌'],
] as const;
type Section = (typeof sections)[number][0];

function Album({ focus }: { focus: string | undefined }) {
  const [section, choose] = useState<Section>('all');
  const matching = animals.filter(
    (a) => section === 'all' || (section === 'power') === !!a.ability,
  );
  const cards = matching.reduce((sum, a) => sum + a.quantity, 0);
  return (
    <>
      <div className="pk-dex-head">
        <div role="group" aria-label="筛选图鉴">
          {sections.map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={value === section}
              onClick={() => choose(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <span>
          {matching.length} 种 ·{' '}
          <TableValue kind="cards">{cards} 张</TableValue>
        </span>
      </div>
      <div className="pk-dex">
        {matching.map((a) => {
          const mark = abilityMark(a);
          const detail = descriptions[a.categoryId] ?? a.ability;
          return (
            <article
              key={a.categoryId}
              data-current={a.categoryId === focus}
              data-power={!!mark}
              style={
                { '--pk-frame': cardArt(a.categoryId).frame } as CSSProperties
              }
            >
              <div className="pk-specimen">
                <Portrait id={a.categoryId} />
                <b className="pk-value" aria-label={points(a.value) + ' 分'}>
                  {points(a.value)}
                </b>
              </div>
              <div className="pk-entry-text">
                <h3>{a.name}</h3>
                <span
                  className="pk-quantity"
                  aria-label={'共 ' + a.quantity + ' 张'}
                >
                  <svg
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="#fff4c8"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="1.7"
                    aria-hidden="true"
                  >
                    <rect
                      x="4"
                      y="4"
                      width="12"
                      height="16"
                      rx="2"
                      transform="rotate(-12 10 12)"
                    />
                    <rect
                      x="9"
                      y="3"
                      width="12"
                      height="16"
                      rx="2"
                      transform="rotate(8 15 11)"
                      fill="#ffca6a"
                    />
                  </svg>
                  <TableValue kind="cards">{a.quantity} 张</TableValue>
                </span>
                {mark && (
                  <span className="pk-kind">
                    <AbilityIcon kind={mark.kind} />
                    {a.categoryId === 'special-ditto'
                      ? '被动复制'
                      : mark.kind === 'optional'
                        ? '可选发动'
                        : '必须发动'}
                  </span>
                )}
                {!mark && (
                  <span className="pk-numeral">{points(a.value)} 分</span>
                )}
              </div>
              {detail && <p>{detail}</p>}
            </article>
          );
        })}
      </div>
    </>
  );
}

function JournalIcon({ page }: { page: Page }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      fill="none"
      stroke="#253e46"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.65"
      aria-hidden="true"
    >
      {page === 'boards' &&
        [3, 13].flatMap((x) =>
          [3, 13].map((y) => (
            <rect
              key={x + '-' + y}
              x={x}
              y={y}
              width="8"
              height="8"
              rx="2"
              fill={x === y ? '#5fceb9' : '#ffce65'}
            />
          )),
        )}
      {page === 'events' && (
        <>
          <rect x="4" y="3" width="17" height="19" rx="2" fill="#ffefc3" />
          <path d="M2 7h4m-4 5h4m-4 5h4m4-10h7m-7 5h7m-7 5h4" />
        </>
      )}
      {page === 'cards' && (
        <>
          <rect x="4" y="2" width="16" height="20" rx="3" fill="#f47350" />
          <rect x="7" y="5" width="10" height="9" rx="2" fill="#c4f5ee" />
          <path d="M8 18h5m3 0h.5" />
        </>
      )}
      {page === 'piles' && (
        <>
          <path d="m2 16 10 5 10-5M2 12l10 5 10-5" stroke="#ffd672" />
          <path fill="#8ec8ed" d="M2 8 12 3l10 5-10 5Z" />
        </>
      )}
    </svg>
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
  const focus = t.peek ? undefined : t.focus?.categoryId;
  const pages = useRef<HTMLDivElement>(null);
  const lastHeight = useRef(0);
  useLayoutEffect(() => {
    const root = panel.current;
    if (!root) return;
    active.current?.focus({ preventScroll: true });
    const body = root.querySelector('.pk-pages');
    if (body) body.scrollTop = 0;
  }, [page]);
  useLayoutEffect(() => {
    if (page === 'cards')
      panel.current
        ?.querySelector('[data-current="true"]')
        ?.scrollIntoView({ block: 'nearest' });
  }, [page]);
  useLayoutEffect(() => {
    const box = pages.current;
    if (!box) return;
    // Logs are newest first. A reader at the top follows live updates,
    // while a reader further down keeps the same item in sight.
    if (page === 'events' && box.scrollTop > 1 && lastHeight.current > 0)
      box.scrollTop += box.scrollHeight - lastHeight.current;
    lastHeight.current = page === 'events' ? box.scrollHeight : 0;
  }, [page, t.game.events.at(-1)?.id]);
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
          {(Object.keys(tabs) as Page[])
            .filter((p) => p !== 'piles')
            .map((p) => (
              <button
                type="button"
                key={p}
                ref={
                  page === p || (page === 'piles' && p === 'boards')
                    ? active
                    : undefined
                }
                aria-pressed={page === p}
                onClick={() => c.show(p)}
              >
                <JournalIcon page={p} />
                {tabs[p]}
              </button>
            ))}
          <button type="button" aria-label="关闭手册" onClick={close}>
            ×
          </button>
        </div>
        <div className="pk-pages" tabIndex={0} ref={pages} data-reading={page}>
          {page === 'boards' ? (
            <Notebook c={c} close={close} />
          ) : page === 'piles' ? (
            <>
              <h3 className="pk-pile-title">
                <JournalIcon page="piles" />
                牌堆
              </h3>
              <PileList c={c} />
            </>
          ) : page === 'events' ? (
            <ExpeditionLog c={c} />
          ) : (
            <Album focus={focus} />
          )}
        </div>
      </div>
    </div>
  );
}
