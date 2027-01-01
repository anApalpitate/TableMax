import { bindPress, TableValue } from '@tablemax/web-host';
import { useId, type ReactNode } from 'react';
import { LobbyButton, MenuIcon } from '@tablemax/web-host';
import {
  actualCost,
  cargo,
  initialDraft,
  legal,
  names,
  payoutHint,
  pilotLabel,
  postName,
  risk,
  sameSetup,
  signed,
  type Action,
} from './voyage';
import { BookMark, Die, Peso, Seat, useChart } from './signs';
import { BondCheck } from './tally';
import { nextGrade } from './accounts';

export function Mast({
  menu,
  art,
}: {
  menu: () => void;
  art: 'loading' | 'ready' | 'fallback' | 'plain';
}) {
  const { p, open } = useChart();
  const { g } = p;
  const auction = g.phase === 'auction' && !p.heading;
  const current = auction
    ? (p.me ?? g.auction.highBidder ?? g.harborMaster)
    : ((p.result ? (p.me ?? g.harborMaster) : g.turnSeat) ?? g.harborMaster);
  const title = auction
    ? p.me
      ? p.acting
        ? '可竞价'
        : current === g.auction.highBidder
          ? '领先'
          : '我的席位'
      : g.auction.highBidder
        ? '领先'
        : '港务长'
    : p.result
      ? p.me
        ? '我的席位'
        : '港务长'
      : p.acting
        ? '轮到我'
        : p.heading
          ? '上航次'
          : '行动席';
  return (
    <header className="mh-mast">
      <span
        className="mh-actor"
        data-table-hint={title + ' ' + p.label(current)}
        data-long={[...p.label(current)].length > 4}
      >
        {current && <Seat id={current} />}
        <span className="mh-actor-label">{title}</span>
        <strong>{p.label(current)}</strong>
        {(p.acting || (p.result && p.me)) && <em>我</em>}
      </span>
      <h2>{p.name}</h2>
      <span className="mh-journal">第 {g.voyage} 航次</span>
      {g.boats.length > 0 && (
        <span className="mh-journal">航行 {g.movement} / 3</span>
      )}
      {(art === 'loading' || art === 'fallback') && (
        <span className="mh-art-state" role="status">
          {art === 'loading' ? (
            <>
              <i className="mh-firing" />
              3D 加载中
            </>
          ) : (
            '平面模式'
          )}
        </span>
      )}
      <span className="mh-space" />
      {p.self && (
        <button
          className="mh-wallet"
          data-wallet-seat={p.me}
          aria-label={
            '我的股份 ' +
            p.self.shares.length +
            ' 股，现金 ' +
            p.self.cash +
            ' 比索'
          }
          type="button"
          onClick={() => open('shares')}
        >
          <Peso amount={p.self.cash} />
          <span>
            <TableValue kind="stock">{p.self.shares.length}</TableValue>
          </span>
        </button>
      )}
      <button
        type="button"
        aria-label="航次账册"
        data-journal
        className="mh-top-button"
        onClick={() =>
          open(
            p.ended
              ? 'wealth'
              : p.records
                ? 'receipts'
                : g.boats.length
                  ? 'fleet'
                  : 'table',
          )
        }
      >
        <BookMark kind="receipts" />
        <span>账册</span>
      </button>
      <button
        type="button"
        aria-label="设置"
        className="mh-top-button"
        onClick={menu}
      >
        <MenuIcon />
      </button>
      <LobbyButton />
    </header>
  );
}

type Send = (action: Action) => void;
function Bid({ send }: { send: Send }) {
  const { p, d, edit, pending, commit } = useChart();
  const { bids } = p;
  const low = bids.at(0)?.amount ?? 0,
    high = bids.at(-1)?.amount ?? 0;
  const errorId = useId();
  const amount = /^\d+$/.test(d.bid) ? Number(d.bid) : NaN;
  const selected = bids.find((a) => a.amount === amount);
  function modify(amount: number) {
    edit({
      bid: String(
        Number.isFinite(amount)
          ? Math.min(high, Math.max(low, Math.trunc(amount)))
          : low,
      ),
    });
  }
  return (
    <>
      <button
        type="button"
        key={p.g.auction.bid}
        onPointerDown={bindPress}
        data-act="exit"
        disabled={pending}
        onClick={() => commit('pass')}
      >
        不加价
      </button>
      {!low ? (
        <span>额度不足，无法加价</span>
      ) : (
        <>
          {selected ? (
            <span className="mh-cap" data-table-hint="含可抵押股份的借款额度">
              最多出 ₱{high}
            </span>
          ) : (
            <span id={errorId} className="mh-price-limit" role="status">
              填 ₱{low}–₱{high} 的整数
            </span>
          )}
          <div className="mh-price">
            {[-5, -1, 1, 5].map((step) => (
              <span key={step}>
                {step === 1 && (
                  <input
                    type="number"
                    inputMode="numeric"
                    aria-label="出价金额"
                    min={low}
                    max={high}
                    value={d.bid}
                    aria-invalid={!selected}
                    aria-describedby={!selected ? errorId : undefined}
                    disabled={pending}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => edit({ bid: e.currentTarget.value })}
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Enter' &&
                        selected &&
                        !pending &&
                        !e.repeat &&
                        !e.nativeEvent.isComposing
                      )
                        send(selected);
                    }}
                  />
                )}
                <button
                  type="button"
                  disabled={
                    pending || (step > 0 ? amount >= high : amount <= low)
                  }
                  onClick={() => modify(amount + step)}
                >
                  {signed(step)}
                </button>
              </span>
            ))}
          </div>
          <button
            type="button"
            className="mh-main"
            // Discard a press that began on a different quote. The input
            // remains mounted so the player's explicit draft keeps focus.
            key={p.g.auction.bid}
            onPointerDown={bindPress}
            data-act="bid"
            disabled={pending || !selected}
            onClick={() => selected && send(selected)}
          >
            出价 ₱{selected?.amount ?? '—'}
          </button>
          {selected && amount > (p.self?.cash ?? 0) && (
            <span className="mh-on-credit">
              中标须抵押 {Math.ceil((amount - p.self!.cash) / 12)} 股
            </span>
          )}
        </>
      )}
    </>
  );
}

function Confirm({ name, text }: { name: string; text: ReactNode }) {
  const { d, commit, edit, pending } = useChart();
  return (
    <>
      <span className="mh-proposal" aria-live="polite">
        {text}
      </span>
      <button
        type="button"
        data-act="cancel"
        disabled={pending}
        onClick={() => edit({ selected: '' })}
      >
        取消
      </button>
      <button
        className="mh-main"
        type="button"
        data-act="confirm"
        disabled={pending}
        onClick={() => commit(d.selected)}
      >
        {name}
      </button>
    </>
  );
}

function PlayerActions({ send, near }: { send: Send; near: string }) {
  const { p, d, edit, pending, commit } = useChart();
  const { g } = p;
  const selected = legal(p, d.selected);
  const funds = p.self!.cash;
  const credit = (n: number) =>
    n > funds ? '，须押 ' + Math.ceil((n - funds) / 12) + ' 股' : '';
  switch (g.phase) {
    case 'auction':
      return <Bid send={send} />;
    case 'share': {
      if (selected?.type === 'buy-share') {
        const n = Math.max(5, g.market[selected.cargo]);
        return (
          <Confirm
            name={'买' + names[selected.cargo] + '股'}
            text={'支付 ₱' + n + credit(n)}
          />
        );
      }
      return (
        <>
          <span>每航次可购一股，最低 ₱5</span>
          <button
            type="button"
            data-act="skip-share"
            disabled={pending}
            onClick={() => commit('skip-share')}
          >
            不购股
          </button>
        </>
      );
    }
    case 'setup': {
      const amount = d.setup.positions.reduce((n, x) => n + x, 0);
      const valid = p.actions.find(
        (a) => a.type === 'setup' && sameSetup(a, d.setup),
      );
      return (
        <>
          <span className="mh-proposal">{'起点合计 ' + amount + ' / 9'}</span>
          <button
            type="button"
            data-act="reset"
            disabled={pending}
            onClick={() => edit({ setup: initialDraft(g).setup })}
          >
            重置
          </button>
          <button
            type="button"
            className="mh-main"
            data-act="sail"
            disabled={pending || !valid}
            onClick={() => valid && send(valid)}
          >
            确认装船
          </button>
        </>
      );
    }
    case 'place': {
      const target = near || d.selected;
      const place = p.spaces.find((s) => (s.cargo ?? s.id) === target);
      if (place) {
        const nominal = actualCost(g, place);
        const caption = (
          <span className="mh-placement">
            <span className="mh-cost">
              {place.kind === 'insurance' ? (
                '免费'
              ) : (
                <>
                  {nominal < place.cost ? '盲乘' : '付'}
                  <Peso amount={nominal} />
                  {credit(nominal)}
                </>
              )}
            </span>
            <span>{risk(g, place)}</span>
          </span>
        );
        return near ? (
          <span>
            {postName(place)} {caption}
          </span>
        ) : (
          <Confirm name={'派去' + postName(place)} text={caption} />
        );
      }
      return (
        <>
          <span>待派 {g.players[p.me!]!.availableWorkers} 人</span>
          <span className="mh-guide">
            {p.spaces.length ? '点选岗位' : '没有可派岗位'}
          </span>
          <button
            type="button"
            data-act="pass"
            disabled={pending}
            onClick={() => commit('pass')}
          >
            本次不派人
          </button>
        </>
      );
    }
    case 'board': {
      if (selected?.type === 'board' && selected.cargo) {
        const b = g.boats.find((b) => b.cargo === selected.cargo)!;
        return (
          <Confirm
            name={'确认登' + names[b.cargo] + '船'}
            text={'免费  ' + payoutHint(g, b)}
          />
        );
      }
      if (near && near !== 'stay') {
        const b = g.boats.find((b) => b.cargo === near);
        if (b)
          return (
            <span>
              {names[b.cargo]}船 免费 {payoutHint(g, b)}
            </span>
          );
      }
      return (
        <>
          <span>登船分红，留守要等末掷恰在 13 才能掠夺</span>
        </>
      );
    }
    case 'pilot-small':
    case 'pilot-large': {
      const limit = g.phase === 'pilot-small' ? 1 : 2;
      const spent = d.moves.reduce((n, m) => n + Math.abs(m.delta), 0);
      const cmd = p.actions.find(
        (a) =>
          a.type === 'pilot' &&
          a.moves.length === d.moves.length &&
          a.moves.every((m) =>
            d.moves.some((c) => m.cargo === c.cargo && m.delta === c.delta),
          ),
      );
      return (
        <>
          <span className="mh-proposal">
            {spent
              ? pilotLabel(g, d.moves)
              : '可调 ' + limit + ' 格，越过 13 即入港'}
          </span>
          {!!spent && (
            <button
              type="button"
              data-act="cancel"
              disabled={pending}
              onClick={() => edit({ moves: [] })}
            >
              取消
            </button>
          )}
          <button
            type="button"
            className={spent ? 'mh-main' : ''}
            data-act="pilot"
            disabled={pending || !cmd}
            onClick={() => cmd && send(cmd)}
          >
            {spent ? '确认调位' : '不调位'}
          </button>
        </>
      );
    }
    case 'plunder': {
      if (selected?.type === 'plunder') {
        const id = selected.cargo;
        const port = selected.destination === 'port';
        return (
          <Confirm
            name={names[id] + (port ? '送港口' : '送修船坞')}
            text={
              port
                ? '进港，股价涨至 ₱' + nextGrade(g.market[id])
                : '股价不涨，计入修理费'
            }
          />
        );
      }
      if (!p.raid) return <Observers />;
      const id = p.raid.cargo;
      return (
        <span>
          {names[id]}被掠，海盗均分 <Peso amount={cargo(g, id).payout} />
        </span>
      );
    }
    case 'financing':
      return d.title ? (
        <BondCheck />
      ) : (
        <span>点股份抵押，每股借 ₱12，凑够即付款</span>
      );
    default:
      return null;
  }
}

function Observers() {
  const { p } = useChart();
  const { g } = p;
  const lead = g.auction.highBidder;
  const headline = () => {
    switch (g.phase) {
      case 'auction':
        if (p.me && g.auction.passed.includes(p.me))
          return '已确认不加价，报价提高后可再次竞价';
        return lead
          ? '还有 ' +
              (g.seatOrder.length - g.auction.passed.length - 1) +
              ' 席可加价'
          : '港务长可购股、选货并安排起点';
      case 'share':
        return g.auction.bid ? (
          <>
            以 <Peso amount={g.auction.bid} /> 赢得港务长
          </>
        ) : (
          '无人出价，港务长留任'
        );
      case 'setup':
        return '三船起点均在 0 到 5，合计 9 格';
      case 'place':
        return '第 ' + g.placementRound + ' 轮派遣';
      case 'board':
        return '停在 13 格，可免费登空舱或留守';
      case 'pilot-small':
        return '可移动一船一格';
      case 'pilot-large':
        return '可调整两格，可分两船';
      case 'plunder':
        return '船长逐船决定送港或送修';
      case 'financing':
        return (
          <>
            待付 <Peso amount={g.payment!.amount} />
            ，筹款后自动继续
          </>
        );
      default:
        return '';
    }
  };
  const die = g.dice.at(-1);
  return (
    <>
      <span>{headline()}</span>
      {die && (
        <span className="mh-roll">
          第 {die.movement} 掷{' '}
          {g.boats.map((b) => (
            <span key={b.cargo}>
              {names[b.cargo]} <Die cargo={b.cargo} n={die.values[b.cargo]} />
            </span>
          ))}
        </span>
      )}
    </>
  );
}

export function Rail({
  send,
  near,
  saving,
  error,
  replay,
}: {
  send: Send;
  near: string;
  saving: boolean;
  error: boolean;
  replay: (() => void) | undefined;
}) {
  const { p, open, pending } = useChart();
  const { g } = p;
  const next = p.next;
  return (
    <footer className="mh-rail">
      {(saving || error) && (
        <div
          className={'mh-notice' + (error ? ' mh-fail' : '')}
          role={error ? 'alert' : 'status'}
        >
          {saving ? '等待保存' : '未保存，可重试'}
        </div>
      )}
      <div className="mh-controls" data-rail={p.acting ? g.phase : 'observe'}>
        {p.result || p.heading ? (
          <>
            <span className="mh-proposal mh-handover">
              {p.ended ? (
                <>
                  {g.winners.map((id) => (
                    <Seat key={id} id={id} />
                  ))}
                  {g.winners.length > 1 ? ' 并列获胜' : ' 获胜'}
                </>
              ) : (
                <>
                  本航次港务长 <Seat id={g.harborMaster} />
                </>
              )}
            </span>
            <button
              type="button"
              data-act="ledger"
              onClick={() => open(p.ended ? 'wealth' : 'receipts')}
            >
              {p.ended ? '终局账目' : '核对收支'}
            </button>
            {p.result && next && (
              <button
                type="button"
                data-act="next"
                className="mh-main"
                disabled={pending}
                onClick={() => send(next)}
              >
                {g.pilot ? '看下航次' : '开始下一航次'}
              </button>
            )}
            {replay ? (
              <button
                type="button"
                data-act="replay"
                disabled={pending}
                onClick={replay}
              >
                {g.pilot ? '回准备页' : '再开一局'}
              </button>
            ) : (
              p.ended && <span className="mh-cap">等房主再开</span>
            )}
          </>
        ) : p.acting ? (
          <PlayerActions send={send} near={near} />
        ) : (
          <Observers />
        )}
      </div>
    </footer>
  );
}
