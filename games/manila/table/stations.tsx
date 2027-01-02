import { Fragment } from 'react';
import { insuranceTerms } from '../ui/presentation';
import { nextGrade } from './accounts';
import { Vessel } from './Vessel';
import { Die, Peso, Post, Seat, Seal, useChart } from './signs';
import {
  actualCost,
  adjust,
  atPosition,
  berths,
  boardingSlot,
  cargo,
  destination,
  names,
  nextRepair,
  occupier,
  palette,
  postName,
  reasons,
  spare,
  type BoatView,
  type SpaceView,
} from './voyage';
import { Ledger, Tickets } from './tally';

function Exchange() {
  const { p, anchors } = useChart();
  const { g } = p;
  const bid = g.phase === 'auction' && !p.heading;
  const lead = g.auction.highBidder;
  return (
    <>
      {g.cargos.map((c) => {
        const price = g.market[c.id],
          stock = g.stock[c.id],
          cost = Math.max(5, price);
        const buy = g.phase === 'share';
        const tip = '购买' + c.name + '股，' + cost + ' 比索';
        if (bid)
          return (
            <Post key={c.id} id={'offer-' + c.id} className="mh-offer">
              <b>{c.name}</b>
              <span>
                市价 <Peso amount={price} />
              </span>
              <span>
                分红 <Peso amount={c.payout} />
              </span>
            </Post>
          );
        return (
          <Fragment key={c.id}>
            <Post
              id={'name-' + c.id}
              className="mh-item"
              style={anchors ? {} : { background: palette[c.id] }}
            >
              <Seal id={c.id} tip={tip}>
                <b>{c.name}</b>
              </Seal>
            </Post>
            <Post id={'stock-' + c.id} className="mh-stock">
              <Seal id={c.id} tip={tip + '，余 ' + stock + ' 股'}>
                <span>
                  市价 <Peso amount={price} />
                </span>
                <span>余 {stock} 股</span>
                <b>
                  {buy ? (
                    stock ? (
                      <>
                        买 <Peso amount={cost} />
                      </>
                    ) : (
                      '售罄'
                    )
                  ) : (
                    <>
                      分红 <Peso amount={c.payout} />
                    </>
                  )}
                </b>
              </Seal>
            </Post>
          </Fragment>
        );
      })}
      <Post id="lead" className={'mh-lead' + (bid ? ' mh-bidding' : '')}>
        {bid ? (
          <>
            <span>{lead ? '最高出价' : '等候开价'}</span>
            <strong>₱{g.auction.bid}</strong>
            <b>
              {lead ? (
                <>
                  <Seat id={lead} />
                  <bdi data-player-name>{p.label(lead)}</bdi>
                </>
              ) : (
                '无人出价'
              )}
            </b>
          </>
        ) : (
          <>
            <span>港务长</span>
            <strong>
              <Seat id={g.harborMaster} full />
            </strong>
            <b>
              {p.heading
                ? '上航次'
                : g.phase === 'setup'
                  ? '备货中'
                  : '限购一股'}
            </b>
          </>
        )}
      </Post>
    </>
  );
}

function Course({ b }: { b: BoatView }) {
  const { p, anchors } = useChart();
  const { g } = p;
  const id = b.cargo;
  const s = p.spaces.find((x) => x.cargo === id);
  const place = g.phase === 'place';
  const vacant = cargo(g, id).costs.length - b.crew.length;
  const open = g.spaces.find((x) => x.cargo === id && !x.occupant);
  const fee = s ? actualCost(g, s) : open?.cost;
  const pay = cargo(g, id).payout;
  const sailing = b.destination === 'sea';
  const aboard = !!p.me && b.crew.includes(p.me);
  const loc = sailing
    ? b.position + ' 格，距入港还差 ' + (14 - b.position) + ' 格'
    : destination(b);
  const slot = boardingSlot(g, b);
  const line =
    b.destination !== 'sea'
      ? destination(b)
      : slot >= 0
        ? '可登 ' + (slot + 1) + ' 号舱'
        : !vacant
          ? '舱满'
          : place
            ? '付₱' + fee + ' 均分₱' + pay
            : '余 ' + vacant + ' 舱';
  const ruler = anchors?.tags['ruler-' + id];
  const wide = ruler && ruler[2] > 0.281;
  return (
    <>
      <Post
        id={'lane-' + id}
        className={'mh-lane' + (aboard ? ' mh-aboard' : '')}
      >
        <Seal
          id={id}
          tip={
            names[id] +
            '船，' +
            loc +
            (s ? '，派遣费用 ' + fee + ' 比索，进港均分 ' + pay : '')
          }
        >
          <b>
            {names[id]}{' '}
            {b.destination === 'sea' && (
              <i className="mh-distance">{b.position}</i>
            )}
          </b>
          {place &&
          b.destination === 'sea' &&
          vacant > 0 &&
          fee !== undefined ? (
            <span className="mh-fare" aria-label={line}>
              <Peso amount={fee} />
              <span>均分₱{pay}</span>
            </span>
          ) : (
            <span>
              {p.page === 'pilot' && <Die cargo={id} n="?" />} {line}
            </span>
          )}
        </Seal>
        {sailing && (
          <span
            className="mh-wake-line"
            role="img"
            aria-label={loc}
            data-table-hint={loc}
          >
            <i style={{ width: (b.position / 14) * 100 + '%' }} />
          </span>
        )}
        <Vessel id={id} />
      </Post>
      {ruler && (
        <Post id={'ruler-' + id} className="mh-ruler">
          {Array.from({ length: 14 }, (_, i) => (
            <span
              key={i}
              data-passed={sailing && i < b.position}
              data-current={sailing && i === b.position}
              data-critical={i === 13}
            >
              {wide || i === b.position || i === 0 || i === 13 || i % 2 === 0
                ? i
                : ''}
            </span>
          ))}
        </Post>
      )}
    </>
  );
}

function Place({ s }: { s: SpaceView }) {
  const { p } = useChart();
  const { g } = p;
  const name = postName(s);
  const fee = p.spaces.includes(s) ? actualCost(g, s) : s.cost;
  const owner = s.occupant ? p.label(s.occupant) : null;
  const blind = p.spaces.includes(s) && fee < s.cost;
  const rate =
    owner ??
    (s.kind === 'insurance' ? '先收₱10' : (blind ? '盲乘₱' : '付₱') + fee);
  const gain =
    s.kind === 'port' || s.kind === 'shipyard' ? '收₱' + s.payout : '';
  return (
    <Post
      id={s.id}
      className={'mh-post' + (s.kind === 'shipyard' ? ' mh-yard' : '')}
    >
      <Seal
        id={s.id}
        tip={
          name +
          '，' +
          rate +
          (gain ? '，' + gain : '') +
          (s.kind === 'insurance' ? '。' + insuranceTerms : '')
        }
      >
        <b>{name}</b>
        <span
          className="mh-fare"
          data-blind={blind}
          aria-label={rate + (gain ? ' ' + gain : '')}
        >
          {s.occupant ? (
            <>
              <Seat id={s.occupant} />
            </>
          ) : s.kind === 'insurance' ? (
            <>
              先收
              <Peso amount={10} />
            </>
          ) : (
            <>
              {blind && '盲乘'}
              <Peso amount={fee} />
            </>
          )}
          {gain && <span>{gain}</span>}
        </span>
      </Seal>
    </Post>
  );
}

function Harbor() {
  const { p } = useChart();
  return (
    <>
      {p.g.boats.map((b) => (
        <Course key={b.cargo} b={b} />
      ))}
      {p.g.spaces
        .filter((s) => s.kind === 'port' || s.kind === 'shipyard')
        .map((s) => (
          <Place key={s.id} s={s} />
        ))}
      <div className="mh-services">
        {p.g.spaces
          .filter(
            (s) =>
              s.kind !== 'cargo' && s.kind !== 'port' && s.kind !== 'shipyard',
          )
          .map((s) => (
            <Place key={s.id} s={s} />
          ))}
      </div>
    </>
  );
}

function Loading() {
  const { p, d, edit, pending } = useChart();
  const after = spare(p.g, d.setup);
  return (
    <>
      <Post id="reserve" className="mh-reserve">
        <span>留仓</span>
        <b>{names[after]}</b>
      </Post>
      {d.setup.cargos.map((id, i) => (
        <Fragment key={i}>
          <Post id={'lane-' + id} className="mh-load">
            <Seal id={id} tip={names[id] + '船，换装' + names[after]}>
              <b>{names[id]}</b>
              <span>⇄ 换货</span>
            </Seal>
            <Vessel id={id} />
          </Post>
          <Post id={'steps-' + i} className="mh-steps">
            {Array.from({ length: 6 }, (_, n) => (
              <button
                key={n}
                type="button"
                disabled={pending}
                data-start={i + '-' + n}
                aria-pressed={d.setup.positions[i] === n}
                aria-label={names[id] + '起点 ' + n}
                onClick={() => edit({ setup: atPosition(d.setup, i, n) })}
              >
                {n}
              </button>
            ))}
          </Post>
        </Fragment>
      ))}
    </>
  );
}

function Crossing() {
  const { p, model } = useChart();
  const { g } = p;
  return (
    <>
      {g.boats.map((b) => {
        const id = b.cargo;
        const board = model.live.includes(id);
        const slot = boardingSlot(g, b);
        const free = cargo(g, id).costs.length - b.crew.length;
        const landed = b.destination !== 'sea';
        const state = landed ? (
          destination(b)
        ) : free ? (
          slot >= 0 ? (
            <>
              {' '}
              <i className="mh-berth">{slot + 1}</i> 号舱免费
            </>
          ) : (
            '空 ' + free + ' 舱'
          )
        ) : (
          '舱满'
        );
        return (
          <Post
            key={id}
            id={'board-' + id}
            className={'mh-boarding' + (board ? ' mh-can-board' : '')}
          >
            <Seal
              id={id}
              tip={
                '登' +
                names[id] +
                '船，第 ' +
                b.position +
                ' 格，' +
                (slot + 1) +
                ' 号舱免费'
              }
            >
              <b>
                {names[id]}
                {!landed && (
                  <>
                    {' '}
                    <i className="mh-distance">{b.position}</i> 格
                  </>
                )}
              </b>
              <Vessel id={id} />
              <span>{state}</span>
            </Seal>
          </Post>
        );
      })}
      <Post id="captain" className="mh-captain">
        <span>
          {p.captain === g.turnSeat
            ? occupier(g, 'pirate-1') === g.turnSeat
              ? '海盗同伙'
              : '海盗船长'
            : '第二海盗'}
        </span>
        <b>
          <Seat id={g.turnSeat} full />
        </b>
      </Post>
      <Post id="stay" className="mh-stay">
        <Seal id="stay" tip="留守海盗船，等第三掷掠夺">
          <b>留守</b>
          <span>末掷 13 才劫</span>
        </Seal>
      </Post>
    </>
  );
}

function Helm() {
  const { p, d, edit, pending } = useChart();
  return (
    <>
      {p.g.boats.map((b) => {
        const id = b.cargo;
        const delta = d.moves.find((m) => m.cargo === id)?.delta ?? 0;
        const pos = b.position + delta;
        return (
          <Fragment key={id}>
            <Course b={b} />
            <Post id={'turn-' + id} className="mh-turn">
              {b.destination === 'sea' && p.acting ? (
                <>
                  {[-1, 1].map((n) => {
                    const cmd = adjust(p.actions, d.moves, id, n);
                    return (
                      <Fragment key={n}>
                        {n === 1 && <b>{pos > 13 ? '入港' : pos}</b>}
                        <button
                          type="button"
                          aria-label={
                            names[id] + (n === 1 ? '前进' : '后退') + '一格'
                          }
                          disabled={!cmd || pending}
                          onClick={() => cmd && edit({ moves: cmd.moves })}
                        >
                          {n === 1 ? '+' : '−'}
                        </button>
                      </Fragment>
                    );
                  })}
                </>
              ) : (
                <b>{destination(b)}</b>
              )}
            </Post>
          </Fragment>
        );
      })}
    </>
  );
}

function Plunder() {
  const { p, model } = useChart();
  const { g } = p;
  const pirates = g.spaces.filter(
    (s) => s.kind === 'pirate' && s.occupant,
  ).length;
  return (
    <>
      {model.pending.map((id) => (
        <Post
          key={id}
          id={'loot-' + id}
          className={'mh-loot' + (p.raid?.cargo === id ? ' mh-now' : '')}
        >
          <b>
            {names[id]}{' '}
            {model.pending.length === 1 && pirates
              ? '每人 ₱' + cargo(g, id).payout / pirates
              : ''}
          </b>
        </Post>
      ))}
      {(['port', 'shipyard'] as const).map((dest) => {
        const i = g.boats.filter((b) => b.destination === dest).length;
        const name = (dest === 'port' ? '港口' : '修船坞') + berths[i];
        const effect =
          dest === 'port'
            ? p.raid
              ? '股价升至 ₱' + nextGrade(g.market[p.raid.cargo])
              : '行情涨一档'
            : nextRepair(g);
        return (
          <Post key={dest} id={dest} className="mh-dock">
            <Seal
              id={dest}
              tip={
                p.raid
                  ? '送' + names[p.raid.cargo] + '到' + name + '，' + effect
                  : name
              }
            >
              <b>{name}</b>
              <span>{effect}</span>
            </Seal>
          </Post>
        );
      })}
    </>
  );
}

function Bank() {
  const { p } = useChart();
  const pay = p.g.payment!;
  const player = p.g.players[pay.seatId]!;
  return (
    <>
      <Post id="debt" className="mh-debt">
        <b>
          {reasons[pay.reason]} ₱{pay.amount}
        </b>
        <span>
          还差 <bdi data-table-cue="limit">₱{pay.amount - player.cash}</bdi>
        </span>
      </Post>
      <Post id="cashier" className="mh-cashier">
        {p.acting ? (
          <Tickets />
        ) : (
          <>
            <b>
              <Seat id={pay.seatId} full /> 正在筹款
            </b>
            <span>现金 ₱{player.cash}</span>
            <span>已质押 {player.mortgageCount} 股</span>
          </>
        )}
      </Post>
    </>
  );
}

export function Stations() {
  const { p } = useChart();
  switch (p.page) {
    case 'auction':
    case 'market':
      return <Exchange />;
    case 'board':
      return p.host ? <Harbor /> : <Crossing />;
    case 'wharf':
      return (
        <>
          {p.g.cargos.map((c) => (
            <Post id={'dock-' + c.id} key={c.id} className="mh-cargo-label">
              <b>{c.name}</b>
              <span>
                分红 <Peso amount={c.payout} />
              </span>
            </Post>
          ))}
          <Post id="loading" className="mh-unloaded">
            <b>
              <bdi data-player-name>{p.label(p.g.harborMaster)}</bdi> 正在装货
            </b>
            <span>三船各选一种货</span>
          </Post>
        </>
      );
    case 'coast':
      return <Harbor />;
    case 'setup':
      return <Loading />;
    case 'bank':
      return <Bank />;
    case 'pilot':
      return <Helm />;
    case 'raid':
      return <Plunder />;
    case 'result':
      return <Ledger />;
  }
}
