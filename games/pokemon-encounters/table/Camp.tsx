import { Fragment, type PointerEventHandler } from 'react';
import { AbilityInfo } from './AbilityInfo';
import { LobbyButton, MenuIcon } from '@tablemax/web-host';
import { coinArt } from '../../../assets/games/pokemon-encounters/catalog';
import {
  type Field,
  type Entry,
  type Action,
  type Choice,
  ability,
  slots,
  describe,
  points,
} from './field';
import {
  mid,
  base,
  style,
  rocketPose,
  type Rect,
  standContact,
  type Layout,
  type Board,
} from './layout';
import { Flights } from './Flights';
import { pathsFor } from './routes';
import { SkillScene } from './SkillScene';
import { ActionLine } from './ActionLine';
import { Badge, Laurel, Portrait, Stars, Tile } from './Pieces';

export type Page = 'boards' | 'events' | 'cards' | 'piles';
export interface CampProps {
  t: Field;
  l: Layout;
  d: Choice;
  blocked: boolean;
  failed: boolean;
  posting: boolean;
  finished: boolean;
  guidance: boolean;
  moving: Entry | undefined;
  bumped: number | undefined;
  show(page: Page): void;
  select(choice: Choice): void;
  send(action: Action): void;
  avatar(id: string): string | undefined;
  menu(): void;
  replay: (() => void) | undefined;
  take: PointerEventHandler<HTMLElement>;
}

function Header({ c }: { c: CampProps }) {
  const { t, l, menu, show } = c;
  const { actor, game, publicTable, me, playing } = t;
  const title = c.finished && !t.result ? '对局已结束' : t.title;
  const owner = t.targets.length ? t.marked(c.d) : actor;
  const progress = game.passProgress;
  return (
    <header className="pk-heading" style={{ height: l.top }}>
      <div className="pk-start">
        <LobbyButton />
        <button
          type="button"
          aria-label="设置"
          className="pk-menu"
          onClick={menu}
        >
          <MenuIcon />
        </button>
        <span className="pk-round">第 {game.roundNumber} 局</span>
        {me && !l.tiny && (
          <div className="pk-you">
            <Badge t={t} id={me} picture={c.avatar(me)} />
            <span title={t.name(me)}>你</span>
            <Stars count={game.winsBySeat[me]!} />
          </div>
        )}
      </div>
      <div className="pk-title" data-playing={playing}>
        {owner && !c.finished && (
          <span title={t.name(owner)} className="pk-owner">
            <Badge t={t} id={owner} picture={c.avatar(owner)} />
            <span data-player-name>{t.who(owner)}</span>
          </span>
        )}
        <strong>{title}</strong>
        {t.dealt && !c.finished && (
          <span>
            {game.initialDone.length}/{t.order.length}
          </span>
        )}
        {progress && (
          <span>
            {progress.completed + 1}/{progress.total}
          </span>
        )}
      </div>
      <div className="pk-end">
        {l.w >= 552 && (
          <button
            type="button"
            aria-label="图鉴"
            title="图鉴"
            onClick={() => show('cards')}
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="pk-tool-mark"
            >
              <rect x="5" y="2" width="14" height="20" rx="3" />
              <circle cx="12" cy="11" r="4" />
              <path d="M8 11h8m-4 6h2" />
            </svg>
          </button>
        )}
        {l.w >= 552 && (
          <button
            type="button"
            aria-label="记录"
            title="记录"
            onClick={() => show('events')}
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="pk-tool-mark"
            >
              <rect x="6" y="3" width="14" height="18" rx="2" />
              <path d="M4 7h4m-4 5h4m-4 5h4m3-9h6m-6 4h6m-6 4h4" />
            </svg>
          </button>
        )}
        <button
          type="button"
          onClick={() => show('boards')}
          aria-label="全桌场地"
          className="pk-all-fields"
          title="全桌场地"
        >
          {publicTable ? '场地' : '全桌'}
        </button>
      </div>
    </header>
  );
}
function Caption({ c, seat, b }: { c: CampProps; seat: string; b: Board }) {
  const { t } = c;
  const score = t.result?.scores[seat];
  return (
    <>
      {t.publicTable && (
        <div
          role="group"
          className="pk-seat"
          style={{
            ...style(b.caption),
            height: Math.max(44, b.caption.h),
            top: base(b.caption) - Math.max(44, b.caption.h),
          }}
          aria-label={
            t.name(seat) +
            '的场地，' +
            t.game.winsBySeat[seat] +
            '星' +
            (score ? '，' + score.total + '分' : '')
          }
        >
          <span
            className="pk-sign"
            data-table-hint={t.name(seat)}
            data-on={t.active(seat) || t.winners.includes(seat)}
          >
            <Badge t={t} id={seat} picture={c.avatar(seat)} />
            <b data-player-name>{t.name(seat)}</b>
            <span className="pk-tally">
              {score && <strong>{score.total} 分</strong>}
              {t.dealt && t.game.initialDone.includes(seat) && (
                <span className="pk-done">已翻</span>
              )}
              <Stars count={t.game.winsBySeat[seat]!} />
            </span>
          </span>
        </div>
      )}
      {score && !t.publicTable && (
        <div
          className="pk-columns"
          style={{
            ...style(b.caption),
            paddingInline: b.slots[0]!.x - b.frame.x - 1,
            columnGap: b.slots[1]!.x - b.slots[0]!.x - b.slots[0]!.w - 2,
          }}
        >
          {score.columns.map((total, i) => (
            <span
              key={i}
              className="pk-column"
              data-table-hint={
                score.values[i] === score.values[i + 3]
                  ? '上下同分，配对计 0 分'
                  : '第 ' + (i + 1) + ' 列共 ' + total + ' 分'
              }
              data-match={score.values[i] === score.values[i + 3]}
            >
              {score.values[i] === score.values[i + 3]
                ? '配对 0'
                : total + ' 分'}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
function Grid({
  c,
  b,
  seat,
  routes,
}: {
  c: CampProps;
  b: Board;
  seat: string;
  routes: ReturnType<typeof pathsFor>;
}) {
  const { t, d, l, blocked, moving } = c;
  const score = t.result?.scores[seat];
  // Only projected public changes may outlive the flight. A draw does
  // not alter the six cells, so keep their landmarks through that draw.
  const events = t.game.events;
  const last = events.at(-1)?.action;
  const change = last?.verb === 'draw' ? events.at(-2)?.action : last;
  const changedCells =
    !score &&
    change &&
    ['replace', 'swap', 'mew-target', 'rocket-refill', 'zapdos-pass'].includes(
      change.verb,
    )
      ? change.targets.find((a) => a.seat === seat)?.slots
      : undefined;
  const effects = moving?.action?.targets.find((a) => a.seat === seat);
  const pair = (i: number) => {
    const top = t.game.boards[seat]![i % 3]!.card,
      bottom = t.game.boards[seat]![3 + (i % 3)]!.card;
    return (
      t.game.publicMatchedColumns[seat]?.includes(i % 3) ??
      (top && bottom && top.value !== null && top.value === bottom.value)
    );
  };
  return (
    <section
      className="pk-field"
      aria-label={t.who(seat) + '的场地'}
      data-active={t.active(seat) || t.winners.includes(seat)}
    >
      <div className="pk-tray" style={style(b.frame)} />
      {t.game.boards[seat]!.map((slot, i) => {
        const face = slot.card;
        const copy = score?.copies.find((a) => a.slot === i);
        const movable = t.legal(seat, i);
        const chosen = movable && (d.first === i || d.second === i);
        const name =
          slots[i] +
          ' ' +
          describe(face) +
          (copy ? '，复制 ' + copy.value + ' 分' : '') +
          (pair(i) ? '，同列配对' : '') +
          (changedCells?.includes(i) ? '，最近换牌' : '');
        const rect = b.slots[i]!;
        const appearance = (
          <>
            <Tile
              face={face}
              large={rect.h >= 128 && rect.w >= 98}
              copy={copy?.value}
            />
            {chosen && (
              <i className="pk-picked" aria-hidden="true">
                {t.swap ? (
                  d.first === i ? (
                    '1'
                  ) : (
                    '2'
                  )
                ) : (
                  <svg
                    width="100%"
                    height="100%"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <path
                      d="m5 12 4.5 4.5L19 7"
                      stroke="currentColor"
                      strokeWidth="3.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </i>
            )}
            {pair(i) && <i className="pk-pair" aria-hidden="true" />}
          </>
        );
        const arrived =
          effects?.slots.includes(i) ||
          moving?.kind === 'round-result' ||
          moving?.action?.verb === 'deal';
        const flight = routes.find((f) => f.to === rect);
        const attrs = {
          className: 'pk-slot',
          'data-transit': !!flight,
          style: {
            ...style(rect),
            '--land': flight ? flight.delay + flight.span + 'ms' : undefined,
          },
          title: name,
          'aria-label': name,
          'data-pick': chosen,
          'data-move': movable,
          'data-over': c.bumped === i,
          'data-saved': !!arrived,
          'data-changed': changedCells?.includes(i) || undefined,
        };
        return (
          <Fragment key={slot.slotId}>
            {movable ? (
              <button
                type="button"
                {...attrs}
                data-spot={i}
                aria-pressed={chosen}
                disabled={blocked}
                onKeyDown={(event) => {
                  if (event.altKey || event.ctrlKey || event.metaKey) return;
                  const delta = {
                    ArrowUp: -3,
                    ArrowDown: 3,
                    ArrowLeft: -1,
                    ArrowRight: 1,
                  }[event.key];
                  if (delta === undefined) return;
                  event.preventDefault();
                  const next = i + delta;
                  if (
                    Math.abs(delta) === 1 &&
                    Math.floor(next / 3) !== Math.floor(i / 3)
                  )
                    return;
                  // Only rendered, authorized choices can take focus. Navigation
                  // never selects a face or crosses into another player's field.
                  event.currentTarget
                    .closest('.pk-field')
                    ?.querySelector<HTMLButtonElement>(
                      'button[data-spot="' + next + '"]:enabled',
                    )
                    ?.focus({ preventScroll: true });
                }}
                onPointerDown={t.swap ? c.take : undefined}
                onClick={() => c.select(t.picked(d, i))}
              >
                {appearance}
              </button>
            ) : (
              <span {...attrs} role="img">
                {appearance}
              </span>
            )}
            {!flight && (
              <AbilityInfo key={face?.categoryId} face={face} rect={rect} />
            )}
          </Fragment>
        );
      })}
      {(l.publicTable || score) && <Caption c={c} b={b} seat={seat} />}
    </section>
  );
}

function Piles({ c }: { c: CampProps }) {
  const { t, l } = c;
  return (
    <>
      {l.sources.map((r, i) => {
        const from = i ? 'discard' : 'deck';
        const action = t.actions.find(
          (a) => a.type === 'draw' && a.source === from,
        );
        const card = i ? t.game.discardTop : null;
        const count = i ? t.game.discardCount : t.game.deckCount;
        const name = i ? '弃牌' : '牌库';
        const label =
          (action ? '从' : '查看') +
          name +
          (action ? '取牌' : '') +
          '，' +
          count +
          ' 张' +
          (card ? '，' + describe(card) : '');
        const empty = i && !card;
        const deck = (
          <span className="pk-deck">
            {empty ? (
              <span>空</span>
            ) : (
              <Tile face={card} large={r.w >= 118 && r.h >= 157} />
            )}
          </span>
        );
        return (
          <Fragment key={name}>
            {!action ? (
              <div
                className="pk-source"
                data-legal={false}
                data-empty={!!empty}
                style={style(r)}
              >
                {deck}
                <button
                  className="pk-tag"
                  type="button"
                  aria-label={label}
                  onClick={() => c.show('piles')}
                >
                  {name} {count}
                </button>
              </div>
            ) : (
              <button
                aria-label={label}
                type="button"
                className="pk-source"
                data-legal
                data-empty={!!empty}
                style={style(r)}
                disabled={c.blocked}
                onClick={() => c.send(action)}
              >
                {deck}
                <span className="pk-tag">
                  {name} {count}
                </span>
              </button>
            )}
            <AbilityInfo key={card?.categoryId} face={card} rect={r} />
          </Fragment>
        );
      })}
    </>
  );
}
function Coin({ side, area }: { side: 'meowth' | 'pikachu'; area: Rect }) {
  const label = side === 'meowth' ? '喵喵' : '皮卡丘';
  return (
    <span className="pk-coin" style={style(area)}>
      <img alt={label + '面'} src={coinArt[side]} draggable={false} />
    </span>
  );
}
function Refill({ c }: { c: CampProps }) {
  const { d, t } = c;
  if (t.phase !== 'rocket-pikachu' || d.first === undefined) return null;
  return (
    <div className="pk-replace" role="group" aria-label="同位换出">
      {t.order.map((id) => {
        const slot = t.game.boards[id]![d.first!]!;
        const card = slot.faceUp ? slot.card : null;
        return (
          <span
            key={id}
            role="img"
            title={t.name(id) + ' ' + describe(card)}
            aria-label={t.name(id) + ' ' + describe(card)}
          >
            <Badge t={t} id={id} picture={c.avatar(id)} />
            <strong data-covered={!card}>
              {card ? (
                <>
                  <Portrait id={card.categoryId} />
                  <i>{points(card.value)}</i>
                </>
              ) : (
                <Tile face={null} />
              )}
            </strong>
          </span>
        );
      })}
    </div>
  );
}
function Hero({ c }: { c: CampProps }) {
  const { t, l, d } = c;
  const role = t.actor ?? t.turnSeat,
    portrait = c.avatar(role);
  const hero = t.focus;
  const rocket = t.phase === 'rocket-pikachu' || t.phase === 'rocket-meowth';
  const selected = t.phase === 'rocket-pikachu' && d.first !== undefined;
  const held = t.playing && !!t.game.held;
  const owner = hero
    ? hero.name + ' ' + points(hero.value)
    : t.dealt
      ? '先手 ' + t.name(role)
      : t.name(role);
  const label = t.peek ? '仅你可见 ' + slots[t.peek.slot] : owner;
  const photo = t.member(role)?.avatarId.startsWith('custom-');
  const size = Math.min(
    l.stage.h * (photo ? 0.54 : 0.7),
    l.stage.w * (photo ? 0.55 : 0.81),
  );
  const contact = standContact(l);
  const pose = rocket ? rocketPose(l, selected) : null;
  const art = hero ? (
    <Portrait id={hero.categoryId} />
  ) : portrait ? (
    <img src={portrait} draggable={false} alt="" />
  ) : (
    <Badge t={t} id={role} />
  );
  return (
    <div
      className="pk-hero"
      style={style(l.stage)}
      data-pawn={hero ? undefined : photo ? 'photo' : 'figure'}
      data-inspecting={!!t.peek}
      data-rocket={rocket}
      data-comparing={selected}
      data-flame={!!t.peek && c.moving?.action?.verb === 'peek'}
    >
      <div
        className="pk-shadow"
        style={
          pose
            ? {
                top: pose.group.y + pose.group.h * 0.94,
                left: pose.group.x + pose.group.w * 0.09,
                width: pose.group.w * 0.82,
                height: pose.group.h * 0.1,
              }
            : !hero
              ? {
                  top: contact,
                  width: size * (photo ? 0.88 : 0.71),
                  height: size * 0.13,
                }
              : undefined
        }
      />
      <div
        role="img"
        className="pk-standee"
        style={
          pose
            ? style(pose.group)
            : !hero
              ? {
                  width: size,
                  height: size,
                  top: contact - size * (photo ? 1 : 0.977),
                  left: (l.stage.w - size) / 2,
                }
              : undefined
        }
        aria-label={
          t.peek
            ? '本人私看 ' + describe(hero)
            : hero
              ? describe(hero)
              : owner + '的场地'
        }
        onPointerDown={held ? c.take : undefined}
        data-held={held}
      >
        {art}
      </div>
      {pose && t.game.coin && <Coin area={pose.coin} side={t.game.coin} />}
      <AbilityInfo key={hero?.categoryId} face={hero ?? null} />
      {selected ? (
        <Refill c={c} />
      ) : (
        <span className="pk-hero-name">
          {t.peek || hero ? (
            label
          ) : (
            <>
              {t.dealt && '先手 '}
              <bdi data-player-name>{t.name(role)}</bdi>
            </>
          )}
          {pose && t.game.coin && (
            <b>{t.game.coin === 'pikachu' ? '皮卡丘面' : '喵喵面'}</b>
          )}
        </span>
      )}
    </div>
  );
}
function Prize({ c }: { c: CampProps }) {
  const { l, t } = c;
  const scores = t.result!.scores;
  const low = scores[t.result!.winners[0]!]!.total;
  return (
    <div className="pk-result" style={style(l.stage)}>
      <Laurel />
      <div className="pk-finalist">
        <strong>{c.finished ? '三胜冠军' : '最低 ' + low + ' 分'}</strong>
        <div>
          {t.winners.map((id) => (
            <span key={id} data-table-hint={t.name(id)}>
              <Badge t={t} id={id} picture={c.avatar(id)} />
              {t.winners.length <= 2 && <b data-player-name>{t.who(id)}</b>}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
function Friends({ c }: { c: CampProps }) {
  const { t, d } = c,
    target = t.marked(d);
  return (
    <span className="pk-friends" aria-label="梦幻目标">
      {t.targets.map((id) => (
        <button
          type="button"
          key={id}
          disabled={c.blocked}
          aria-label={'选择' + t.name(id) + '的场地'}
          aria-pressed={target === id}
          onClick={() => c.select({ target: id })}
        >
          <Badge t={t} id={id} picture={c.avatar(id)} />
        </button>
      ))}
    </span>
  );
}

function SeatMark({ c, id }: { c: CampProps; id: string }) {
  return (
    <span
      className="pk-event-seat"
      role="img"
      aria-label={c.t.who(id)}
      data-table-hint={c.t.who(id)}
    >
      <Badge t={c.t} id={id} picture={c.avatar(id)} />
    </span>
  );
}
function hint(c: CampProps) {
  const { t } = c,
    { phase, actor, game } = t;
  if (c.finished && !t.result) return '对局已结束';
  if (t.dealt)
    return t.playing ? (
      c.guidance && !c.l.tiny ? (
        <>
          选自己的任意一格。首翻<bdi data-table-cue="limit">不会发动能力</bdi>
        </>
      ) : (
        '选一张翻开'
      )
    ) : (
      '等待其他人翻牌'
    );
  if (t.passing && actor)
    return (
      <span className="pk-event-action" data-verb="relay">
        {!t.playing && <SeatMark c={c} id={actor} />}
        {t.recipient ? (
          <>
            {t.playing ? '选一格，把旧牌传给' : '换牌后传给'}
            <SeatMark c={c} id={t.recipient} />
          </>
        ) : t.playing ? (
          '最后一棒，换出的牌放到弃牌堆底'
        ) : (
          '接最后一棒'
        )}
      </span>
    );
  if (!t.playing) {
    const recent = game.events.at(-1);
    return recent ? <ActionLine t={t} entry={recent} avatar={c.avatar} /> : '';
  }
  switch (phase) {
    case 'mew-other':
      return c.d.target ? '点选对手场上的一张牌' : '先选对手，再选一张牌';
    case 'mew-self':
      return (
        <>
          选自己的一格换入，<bdi data-table-cue="limit">不发动能力</bdi>
        </>
      );
    case 'charizard-choice':
      return '选一张自己的暗牌';
    case 'charizard-view':
      return describe(t.peek?.card);
    case 'snorlax-choice':
      return '选两格，保持牌面朝向';
    case 'rocket-pikachu':
      return (
        <>
          选一格，<bdi data-table-cue="limit">每人</bdi>都要换掉这格的牌
        </>
      );
    case 'rocket-meowth':
      return (
        <>
          选一格换入火箭队，<bdi data-table-cue="limit">不能弃掉</bdi>
        </>
      );
    case 'place': {
      const incoming = game.held?.categoryId ?? '';
      const skill = ability(incoming);
      if (skill)
        return incoming === 'special-ditto'
          ? '结算时复制邻牌'
          : '换入后可' + skill;
      return t.find('discard-held') ? (
        '选一格替换，或直接弃掉'
      ) : (
        <>
          从弃牌顶取牌，<bdi data-table-cue="limit">必须换入</bdi>
        </>
      );
    }
    case 'draw':
      return game.deckCount
        ? '从牌库摸牌，或拿弃牌换入'
        : '从牌库取牌将重洗弃牌堆';
  }
  return '';
}
function Controls({ c }: { c: CampProps }) {
  const { t, l, d, blocked, select } = c;
  const chosen = t.action(d);
  const direct =
    t.find('close-peek') ?? t.find('decline-ability') ?? t.find('discard-held');
  const action = (a: Action, label: string, style = 'primary') => (
    <button
      type="button"
      aria-label={label}
      className={'pk-action pk-' + style}
      disabled={blocked}
      onClick={() => c.send(a)}
    >
      {a.type === 'mew-target' ? (
        <span className="pk-event-action">
          换<SeatMark c={c} id={a.seat} />
          {slots[a.slot]}
        </span>
      ) : (
        label
      )}
    </button>
  );
  let group;
  if (t.result || c.finished) {
    group = (
      <>
        {t.me && t.result && (
          <span className="pk-message">
            你 {t.result.scores[t.me]!.total} 分{' '}
            <Stars count={t.game.winsBySeat[t.me]!} />
          </span>
        )}
        {t.lifecycle ? (
          action(t.lifecycle, '下一小局')
        ) : c.replay ? (
          <button
            type="button"
            className="pk-action pk-primary"
            disabled={blocked}
            onClick={c.replay}
          >
            再来一局
          </button>
        ) : (
          !c.finished && <span className="pk-message">等待房主开局</span>
        )}
        <button
          type="button"
          className="pk-action pk-paper"
          onClick={() => c.show('boards')}
        >
          明细
        </button>
      </>
    );
  } else if (d.first !== undefined && t.playing) {
    group = (
      <>
        <span className="pk-message">
          {t.recipient ? (
            <span className="pk-event-action">
              {t.outcome(d)}
              <SeatMark c={c} id={t.recipient} />
            </span>
          ) : (
            t.outcome(d)
          )}
        </span>
        {chosen && action(chosen, t.confirm(d))}
        <button
          type="button"
          className="pk-action pk-cancel"
          disabled={blocked}
          onClick={() => select(d.target ? { target: d.target } : {})}
        >
          取消
        </button>
      </>
    );
  } else {
    group = (
      <>
        <span className="pk-message">{hint(c)}</span>
        {!!t.targets.length && <Friends c={c} />}
        {direct &&
          action(
            direct,
            direct.type === 'close-peek'
              ? '看完收起'
              : direct.type === 'discard-held'
                ? '弃掉'
                : '不发动',
            direct.type === 'close-peek'
              ? 'primary'
              : direct.type === 'discard-held'
                ? 'discard'
                : 'paper',
          )}
      </>
    );
  }
  const width = t.publicTable ? Math.max(l.stage.w + 24, 284) : l.w * 0.978;
  return (
    <footer
      className="pk-controls"
      style={{
        height: l.foot,
        left: t.publicTable
          ? Math.max(0, Math.min(l.w - width, mid(l.stage) - width / 2))
          : (l.w - width) / 2,
        width,
      }}
    >
      <div className="pk-ribbon">{group}</div>
    </footer>
  );
}
export function Camp({ c }: { c: CampProps }) {
  const { l, t } = c;
  const draw = t.phase === 'draw' || t.dealt;
  const routes = c.moving ? pathsFor(t, l, c.moving) : [];
  return (
    <>
      <Header c={c} />
      {c.moving && !t.result && (
        <SkillScene key={'skill-' + c.moving.id} entry={c.moving} layout={l} />
      )}
      {l.boards.map((b, i) => (
        <Grid
          key={i}
          c={c}
          b={b}
          routes={routes}
          seat={t.publicTable ? t.order[i]! : t.marked(c.d)!}
        />
      ))}
      {(draw || t.publicTable) && !t.result && <Piles c={c} />}
      {t.result ? <Prize c={c} /> : (!draw || t.publicTable) && <Hero c={c} />}
      <Controls c={c} />
      {c.moving && (
        <Flights key={c.moving.id} entry={c.moving} routes={routes} l={l} />
      )}
      {(c.posting || c.failed) && (
        <div className="pk-alert" data-sending={c.posting} role="status">
          {c.posting ? '正在保存' : '未能提交，请重试'}
        </div>
      )}
    </>
  );
}
