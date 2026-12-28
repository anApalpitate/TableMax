import { useLayoutEffect, useRef, useState } from 'react';
import {
  LobbyButton,
  MenuIcon,
  useDecisionClock,
  type TableProps,
} from '@tablemax/web-host';
import type { Action, PowerGridLog } from '../types';
import {
  phaseInfo,
  projectTable,
  eventText,
  fuelName,
  type Page,
} from './model';
import { income } from '../data/economy';
import {
  Context,
  Cog,
  Icon,
  Person,
  useGrid,
  ink,
  FuelPiece,
  PlantArt,
} from './pieces';
import { Atlas } from './atlas';
import { Auction, FuelMarket, Market, Replace } from './market';
import { Dispatch, Settlement } from './dispatch';
import { League, Ledger, pages } from './ledger';
import { useResult } from './result';
import './table.css';
import './atlas.css';
import './trade.css';
import './books.css';

function Clock({ clock }: { clock: TableProps['view']['decisionClock'] }) {
  const ms = useDecisionClock(clock);
  return clock ? (
    <span className="kw-clock" title="思考提醒，不会自动行动">
      {Math.ceil(ms / 1000)} 秒
    </span>
  ) : null;
}
function Head() {
  const { grid, actor, me, owner, props, open, choices } = useGrid();
  const [stage, title] = phaseInfo[grid.phase];
  const move = !!(
    choices('transfer').length + choices('swap-resources').length
  );
  return (
    <header className="kw-head">
      <div className="kw-brand">
        <Cog />
        <strong>电力公司</strong>
      </div>
      <button
        className="kw-progress"
        onClick={() => open('income')}
        title={
          '第 ' +
          grid.round +
          ' 轮，第 ' +
          grid.step +
          ' 步。每城最多 ' +
          grid.step +
          ' 家公司。查看收益表'
        }
      >
        <span>第 {grid.round} 轮</span>
        <span>每城 {grid.step} 家</span>
      </button>
      <h1>
        {stage > 0 && <span>第 {stage} 阶段</span>}
        {title}
      </h1>
      {actor && (
        <button
          className="kw-actor"
          data-mine={owner}
          onClick={() => open('business')}
          style={ink(actor.color)}
          title={actor.name + ' 行动'}
        >
          <Person seat={actor} label={!owner} />
          {owner ? '轮到你' : <span>行动</span>}
        </button>
      )}
      <Clock clock={props.view.decisionClock} />
      <Brief />
      {me && (
        <div className="kw-purse" aria-label={'我的现金 ' + me.cash + ' 电币'}>
          <span>
            <Icon name="bolt" />
          </span>
          <b>{me.cash}</b>
          <span>电币</span>
        </div>
      )}
      <nav>
        {move && (
          <button
            className="kw-swap"
            aria-label="调仓"
            title="转存或交换燃料"
            onClick={() => open('depot')}
          >
            <Icon name="depot" />
            <span>调仓</span>
          </button>
        )}
        {(['atlas', 'plants', 'business', 'history'] as Page[]).map((page) => (
          <button
            key={page}
            className={'kw-open-' + page}
            aria-label={pages[page]}
            title={pages[page]}
            onClick={() => open(page)}
          >
            <Icon name={page} />
          </button>
        ))}
        <button aria-label="游戏菜单" title="游戏菜单" onClick={props.menu}>
          <MenuIcon />
        </button>
        <LobbyButton />
      </nav>
    </header>
  );
}
function brief(event: PowerGridLog) {
  const { verb, amount, plantId, resource } = event;
  switch (verb) {
    case 'offer':
    case 'bid':
      return amount + ' 币报价';
    case 'purchase-plant':
      return '购得 ' + plantId + ' 号';
    case 'buy-resource':
      return '买' + fuelName[resource!] + ' ' + amount + ' 币';
    case 'supply':
      return '收入 +' + income(amount!) + ' 币';
    case 'run':
      return '发电 ' + amount + ' 城';
    case 'build':
      return '建房 ' + amount + ' 币';
    case 'discard-plant':
      return '拆除 ' + plantId + ' 号';
    case 'pass':
      return '退出竞拍';
    case 'regions':
      return '区域选定';
    case 'end':
      return '对局结束';
    default:
      return '调度记录';
  }
}
function Brief() {
  const { result, open, seat } = useGrid();
  return (
    <div className="kw-brief" role="status">
      {result && (
        <button
          key={result.id}
          aria-label={
            (result.actor ? seat(result.actor).name + ' ' : '') +
            eventText(result) +
            '，查看记录'
          }
          onClick={() => open('history')}
          title={
            (result.actor ? seat(result.actor).name + ' ' : '') +
            eventText(result)
          }
        >
          {result.actor && (
            <b style={ink(seat(result.actor).color)}>{seat(result.actor).no}</b>
          )}
          <span>{brief(result)}</span>
          <Icon name="history" />
        </button>
      )}
    </div>
  );
}
function Latest({ item }: { item: PowerGridLog }) {
  const { seat, open } = useGrid();
  return (
    <button className="kw-latest" onClick={() => open('history')}>
      {item.actor && <Person seat={seat(item.actor)} />}
      {item.resource && <FuelPiece r={item.resource} />}
      <span>{eventText(item)}</span>
    </button>
  );
}
function Effects() {
  const { result, grid, open, seat, me, props } = useGrid();
  const event = result ?? grid.latest;
  const token = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = token.current,
      board = el?.parentElement;
    if (
      !el ||
      !board ||
      !result?.actor ||
      props.reducedMotion ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const mine = result.actor === me?.seatId;
    const recipient =
      mine && result.verb === 'buy-resource'
        ? '[data-storage="' + result.plantId + '"]'
        : mine && result.verb === 'supply'
          ? '.kw-purse'
          : result.verb === 'run'
            ? '.kw-meter'
            : '[data-company="' + seat(result.actor).no + '"]';
    const destination = board.querySelector(recipient);
    if (!destination?.clientWidth || !el.animate) return;
    const a = el.getBoundingClientRect(),
      b = destination.getBoundingClientRect();
    const zoom = a.width / el.offsetWidth;
    const x = (b.left + b.width / 2 - a.left - a.width / 2) / zoom;
    const y = (b.top + b.height / 2 - a.top - a.height / 2) / zoom;
    const fly = el.animate(
      [
        { opacity: 0, transform: 'scale(.65) rotate(-9deg)' },
        {
          opacity: 1,
          transform: 'translateY(-20px) scale(1) rotate(6deg)',
          offset: 0.28,
        },
        {
          opacity: 1,
          transform: 'translate(' + x + 'px,' + y + 'px) scale(.72)',
          offset: 0.87,
        },
        {
          opacity: 0,
          transform: 'translate(' + x + 'px,' + y + 'px) scale(.45)',
        },
      ],
      { duration: 760, easing: 'ease-in-out' },
    );
    return () => fly.cancel();
  }, [result, props.reducedMotion]);
  const reward =
    result &&
    ['purchase-plant', 'buy-resource', 'supply', 'run'].includes(result.verb);
  return (
    <>
      <footer className="kw-footer">
        {event ? (
          <Latest item={event} />
        ) : (
          <span>德国电网 每座城市可进驻 {grid.step} 家公司</span>
        )}
        <button onClick={() => open('income')}>
          <Icon name="income" />
          收益
        </button>
        <button onClick={() => open('fuel')}>
          <Icon name="fuel" />
          燃料
        </button>
      </footer>
      {result && reward && (
        <span
          key={result.id}
          ref={token}
          className="kw-delivery"
          aria-hidden="true"
        >
          {result.resource ? (
            <FuelPiece r={result.resource} />
          ) : result.verb === 'purchase-plant' ? (
            <span className="kw-stamp">
              <PlantArt id={result.plantId!} />
              <b>{result.plantId}</b>
            </span>
          ) : (
            <>
              <Icon name="bolt" />
              {result.verb === 'supply'
                ? '+' + income(result.amount!)
                : result.amount + ' 城'}
            </>
          )}
        </span>
      )}
    </>
  );
}
function Stage() {
  const { grid } = useGrid();
  switch (grid.phase) {
    case 'regions':
    case 'building':
      return <Atlas />;
    case 'offer':
      return <Market />;
    case 'auction':
      return <Auction />;
    case 'replace':
      return <Replace />;
    case 'resources':
      return <FuelMarket />;
    case 'powering':
      return <Dispatch />;
    case 'ended':
      return <Settlement />;
  }
}
function Frame(props: TableProps) {
  const model = projectTable(props);
  const { grid, owner, legal, decision, host } = model;
  const [page, read] = useState<Page | null>(null);
  const [selected, showCompany] = useState<string>();
  const open = (next: Page | null, company?: string) => {
    read(next);
    showCompany(company);
  };
  const [posting, post] = useState(false);
  const guard = useRef(false);
  const active = useRef(decision);
  const pending = props.locked || posting;
  const result = useResult(props, grid);
  useLayoutEffect(() => {
    if (active.current === decision) return;
    active.current = decision;
    guard.current = false;
    post(false);
    if (owner || props.finished || page === 'depot') open(null);
  }, [decision, owner, props.finished, page]);
  const send = (action: Action) => {
    if (
      !owner ||
      pending ||
      guard.current ||
      !legal.includes(action) ||
      decision !== active.current
    )
      return;
    guard.current = true;
    post(true);
    void props
      .act(action)
      .catch(() => false)
      .then((ok) => {
        if (!ok && decision === active.current) {
          guard.current = false;
          post(false);
        }
      });
  };
  const league = host && !props.finished;
  return (
    <Context.Provider value={{ ...model, props, pending, send, open, result }}>
      <div
        className="kw-table"
        data-stage={grid.phase}
        data-owner={owner}
        data-host={host}
        data-still={props.reducedMotion}
        data-busy={posting}
        data-outcome={result?.verb}
      >
        <div
          className="kw-board"
          aria-hidden={page ? true : undefined}
          inert={!!page}
        >
          <Head />
          <div className="kw-floor" data-league={league}>
            <main key={decision} className="kw-stage">
              <Stage />
            </main>
            {league && <League />}
          </div>
          <Effects />
        </div>
        {page && (
          <Ledger page={page} start={selected} close={() => open(null)} />
        )}
        {posting && (
          <span className="kw-saving" role="status">
            正在保存…
          </span>
        )}
      </div>
    </Context.Provider>
  );
}
export default function GridTable(props: TableProps) {
  const { instanceId, branch, self } = props.view;
  return (
    <Frame
      key={[instanceId, branch, self.role, self.seatId].join('/')}
      {...props}
    />
  );
}
