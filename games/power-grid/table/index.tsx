import { TableValue } from '@tablemax/web-host';
import { useLayoutEffect, useRef, useState } from 'react';
import { LobbyButton, MenuIcon, type TableProps } from '@tablemax/web-host';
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
  DispatchLine,
  PlantNumber,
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
import './current.css';
import './books.css';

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
      <span className="kw-cycle">
        <b>第 {grid.round} 轮</b>
        <span>每城 {grid.step} 家</span>
      </span>
      <button
        aria-label="查看收益表"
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
        <Icon name="income" />
      </button>
      <h1>
        {stage > 0 && <span>第 {stage} 阶段</span>}
        {title}
      </h1>
      {actor && (
        <div
          className="kw-actor"
          data-mine={owner}
          style={ink(actor.color)}
          title={actor.name + ' 行动'}
        >
          <Person seat={actor} label={!owner} />
          {owner ? '轮到你' : <span>行动</span>}
        </div>
      )}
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
        <button aria-label="设置" title="设置" onClick={props.menu}>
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
      return (
        <>
          报价 <TableValue kind="energy">{amount}</TableValue>
        </>
      );
    case 'purchase-plant':
      return (
        <>
          购得 <PlantNumber n={plantId!} />
        </>
      );
    case 'buy-resource':
      return (
        <>
          买{fuelName[resource!]}{' '}
          <TableValue kind="energy">{amount}</TableValue>
        </>
      );
    case 'supply':
      return (
        <>
          收入 <TableValue kind="energy">+{income(amount!)}</TableValue>
        </>
      );
    case 'run':
      return '发电 ' + amount + ' 城';
    case 'build':
      return (
        <>
          建房 <TableValue kind="energy">{amount}</TableValue>
        </>
      );
    case 'discard-plant':
      return (
        <>
          拆除 <PlantNumber n={plantId!} />
        </>
      );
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
  const { result, seat } = useGrid();
  return (
    <div className="kw-brief" role="status">
      {result && (
        <span
          key={result.id}
          title={
            (result.actor ? seat(result.actor).name + ' ' : '') +
            eventText(result)
          }
        >
          {result.actor && <Person seat={seat(result.actor)} label={false} />}
          <span>{brief(result)}</span>
        </span>
      )}
    </div>
  );
}
function Latest({ item }: { item: PowerGridLog }) {
  const { seat } = useGrid();
  return (
    <div className="kw-latest" role="status">
      {item.actor && <Person seat={seat(item.actor)} />}
      {item.resource && <FuelPiece r={item.resource} />}
      <span>
        <DispatchLine entry={item} />
      </span>
    </div>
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
    if (!result.live) return;
    const mine = result.actor === me?.seatId;
    const company = '[data-company="' + seat(result.actor).no + '"]';
    const recipient =
      result.verb === 'buy-resource'
        ? '[data-storage="' + result.plantId + '"] .kw-gauge'
        : result.verb === 'supply' && mine
          ? '.kw-purse'
          : result.verb === 'run'
            ? '.kw-meter .kw-city-meter'
            : company;
    const source =
      result.verb === 'buy-resource'
        ? '[data-fuel="' + result.resource + '"] .kw-bins'
        : result.verb === 'run'
          ? '[data-engine="' + result.plantId + '"] .kw-art'
          : result.verb === 'supply'
            ? '.kw-latest'
            : '.kw-stage';
    const start = board.querySelector(source);
    const end =
      board.querySelector(recipient) ?? board.querySelector('.kw-latest');
    if (!start?.clientWidth || !end?.clientWidth) return;
    const a = el.getBoundingClientRect(),
      zoom = a.width / el.offsetWidth;
    if (!zoom) return;
    const offset = (target: Element) => {
      const b = target.getBoundingClientRect();
      return [
        (b.left + b.width * 0.5 - a.left - a.width * 0.5) / zoom,
        (b.top + b.height * 0.5 - a.top - a.height * 0.5) / zoom,
      ] as const;
    };
    const [sx, sy] = offset(start),
      [x, y] = offset(end);
    const rising =
      result.verb === 'buy-resource'
        ? Math.min(82, board.clientHeight * 0.139)
        : 24;
    const fly = el.animate(
      [
        {
          opacity: 0,
          transform: `translate(${sx}px,${sy}px) scale(.58) rotate(-8deg)`,
        },
        { opacity: 1, offset: 0.15 },
        {
          opacity: 1,
          transform: `translate(${(sx + x) * 0.5}px,${(sy + y) * 0.5 - rising}px) scale(1.04) rotate(4deg)`,
          offset: 0.46,
        },
        {
          opacity: 1,
          transform: `translate(${x}px,${y}px) scale(.78)`,
          offset: 0.9,
        },
        { opacity: 0, transform: `translate(${x}px,${y}px) scale(.45)` },
      ],
      { duration: 800, easing: 'ease-in-out' },
    );
    fly.id = 'kw-deliver';
    // Reflow, scrolling and a new pointer decision invalidate both ends.
    const stop = () => fly.cancel();
    window.addEventListener('resize', stop);
    board.addEventListener('scroll', stop, true);
    board.addEventListener('pointerdown', stop, true);
    return () => {
      stop();
      window.removeEventListener('resize', stop);
      board.removeEventListener('scroll', stop, true);
      board.removeEventListener('pointerdown', stop, true);
    };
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
          data-shipment={result.verb}
          aria-hidden="true"
        >
          {result.resource ? (
            <>
              <FuelPiece r={result.resource} />
              {result.units > 0 && <b>×{result.units}</b>}
            </>
          ) : result.verb === 'purchase-plant' ? (
            <span className="kw-stamp">
              <PlantArt id={result.plantId!} />
              <b>{result.plantId}</b>
            </span>
          ) : (
            <>
              {result.verb === 'supply' && result.actor && (
                <Person seat={seat(result.actor)} label={false} />
              )}
              <Icon name={result.verb === 'supply' ? 'income' : 'bolt'} />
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
  const result = useResult(props, grid, !!page);
  useLayoutEffect(() => {
    if (active.current === decision) return;
    active.current = decision;
    guard.current = false;
    post(false);
    if (props.finished || page === 'depot') open(null);
  }, [decision, props.finished, page]);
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
