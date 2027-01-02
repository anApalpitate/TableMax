import {
  Fragment,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Vessel } from './Vessel';
import { account, insurers, priceChange, route } from './accounts';
import {
  BookMark,
  Die,
  Peso,
  Post,
  Seat,
  useChart,
  type WindowTab,
} from './signs';
import {
  cargo,
  destination,
  legal,
  names,
  palette,
  postName,
  type VoyageResult,
} from './voyage';

function cashChange(n: number) {
  return (n > 0 ? '+' : n < 0 ? '-' : '') + '₱' + Math.abs(n);
}
export function Tickets() {
  const { p, d, edit, pending } = useChart();
  const person = p.self;
  if (!person) return null;
  return (
    <div className="mh-tickets">
      {person.shares.map((s, i) => {
        const action = legal(p, s.id);
        const verb = s.mortgaged ? '赎回 ₱15' : '质押 +₱12';
        return (
          <button
            key={s.id}
            type="button"
            className="mh-bond"
            data-ticket={i + 1}
            disabled={!action || pending}
            aria-pressed={d.title === s.id}
            onClick={() => edit({ title: s.id })}
          >
            <b style={{ background: palette[s.cargo] }}>
              {names[s.cargo]} #{i + 1}
            </b>
            <span>
              {s.mortgaged ? '已质押' : s.revealed ? '已公开' : '未公开'}
            </span>
            <strong>{action ? verb : '市价 ₱' + p.g.market[s.cargo]}</strong>
          </button>
        );
      })}
    </div>
  );
}

function Sources({ record, id }: { record: VoyageResult; id: string }) {
  const { p } = useChart();
  const a = account(record, id);
  if (!a)
    return (
      <div className="mh-list">
        <b>结算时变动 {cashChange(record.income[id]!)}</b>
        <span>缺少航次完整流水</span>
      </div>
    );
  return (
    <>
      <div className="mh-cash-head">
        <strong>
          <Seat id={id} />
          {id === p.me ? '我的收支' : <bdi data-player-name>{p.label(id)}</bdi>}
        </strong>
        <b>
          结余 <Peso amount={a.entry.closingCash} />
        </b>
      </div>
      <div className="mh-change">
        <span>
          出航 <Peso amount={a.entry.openingCash} />
        </span>
        <b className={a.net < 0 ? 'mh-negative' : 'mh-positive'}>
          变化 {cashChange(a.net)}
        </b>
      </div>
      <div className="mh-lines">
        {a.items.map((l) => (
          <div key={l.label}>
            <span>{l.label}</span>
            <b className={l.amount > 0 ? 'mh-positive' : 'mh-negative'}>
              {cashChange(l.amount)}
            </b>
          </div>
        ))}
        {!a.items.length && <span>本航次无收支</span>}
      </div>
      <div className="mh-subtotals">
        <span>收入 ₱{a.income}</span>
        <span>支出 ₱{a.expense}</span>
        {a.entry.redeemed || a.entry.borrowed ? (
          <span>借还 {cashChange(a.loan)}</span>
        ) : null}
      </div>
    </>
  );
}

function Totals({ record }: { record: VoyageResult }) {
  const { p, open } = useChart();
  if (!record.finance)
    return (
      <div className="mh-list">
        <b>结算时变动</b>
        {p.g.seatOrder.map((id) => (
          <div key={id}>
            <Seat id={id} full />
            {cashChange(record.income[id]!)}
          </div>
        ))}
        <span>缺少航次完整流水</span>
      </div>
    );
  return (
    <div className="mh-totals">
      <div className="mh-total-row">
        <span>席位</span>
        <span>收入</span>
        <span>支出</span>
        <span>借还</span>
        <span>净变</span>
        <span>期末</span>
      </div>
      {p.g.seatOrder.map((id) => {
        const a = account(record, id)!;
        return (
          <button
            key={id}
            className="mh-total-row"
            type="button"
            aria-label={'查看' + p.label(id) + '的收支'}
            onClick={() => open('receipts', id)}
          >
            <Seat id={id} full />
            <span>₱{a.income}</span>
            <span>₱{a.expense}</span>
            <span>{cashChange(a.loan)}</span>
            <b className={a.net >= 0 ? 'mh-positive' : 'mh-negative'}>
              {cashChange(a.net)}
            </b>
            <strong>₱{a.entry.closingCash}</strong>
          </button>
        );
      })}
    </div>
  );
}

/** Explain where the saved income came from; the same owner can have
 * several paying crew on a single boat. These are details, not extra credits. */
function PaidRoutes({ id }: { id: string }) {
  const {
    p: { g },
  } = useChart();
  const lines = g.boats.flatMap((boat) => {
    const { credits, unit, job, ownDamage } = route(g, boat);
    const own = credits.find((c) => c.id === id);
    const source = names[boat.cargo];
    const why: string[] = [];
    if (own && unit > 0) {
      const total = cargo(g, boat.cargo).payout;
      const pieces = total / unit,
        mine = own.amount / unit;
      const count = boat.plundered ? '名海盗' : '个舱位';
      why.push(
        source +
          ' ₱' +
          total +
          '，' +
          (pieces === 1 ? '独得' : pieces + ' ' + count + '平分，') +
          (mine > 1 ? '我占 ' + mine + ' 份，' : '') +
          (pieces === 1 ? '' : '我得 ') +
          '₱' +
          own.amount,
      );
    }
    if (job?.occupant === id && job.payout && !ownDamage)
      why.push(
        source + '抵达' + destination(boat) + '，岗位收入 ₱' + job.payout,
      );
    return why;
  });
  return lines.length ? (
    <div className="mh-earned">
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  ) : null;
}

export function Ledger() {
  const { p } = useChart();
  const { g, records: record } = p;
  if (!record) return null;
  return (
    <>
      {g.boats.map((b) => (
        <Post
          id={'route-' + b.cargo}
          key={b.cargo}
          className={
            'mh-route' + (b.destination === 'port' ? ' mh-arrived' : '')
          }
        >
          <Vessel id={b.cargo} />
          <span className="mh-route-label">
            <b>
              {names[b.cargo]} <span>{destination(b)}</span>
            </b>
            <span>
              {b.plundered ? '掠后股价 ' : '股价 '}
              <strong>{priceChange(g, record, b.cargo)}</strong>
            </span>
          </span>
        </Post>
      ))}
      <Post id="ledger" className="mh-ledger">
        {p.ended ? (
          <FinalWealth compact />
        ) : p.me ? (
          <div className="mh-voyage-note">
            <Sources record={record} id={p.me} />
            <PaidRoutes id={p.me} />
          </div>
        ) : (
          <Totals record={record} />
        )}
      </Post>
    </>
  );
}

function FinalWealth({ compact = false }: { compact?: boolean }) {
  const { p } = useChart();
  const { g } = p;
  if (!p.ended || !g.scores) return null;
  const scores = g.scores;
  const order = [...g.seatOrder].sort((a, b) => scores[b]! - scores[a]!);
  return (
    <section className="mh-final" aria-label="终局财富">
      {!compact && <p>现金 + 股份市值 − 每张未赎回抵押股份 ₱15</p>}
      <div className="mh-final-ranks">
        {order.map((id) => {
          const player = g.players[id]!;
          const winner = g.winners.includes(id);
          return (
            <article key={id} data-winner={winner}>
              <div className="mh-rank">
                <span className="mh-rank-place" title="名次">
                  第{order.findIndex((seat) => scores[seat] === scores[id]) + 1}
                  名
                </span>
                <Seat id={id} full />
                {winner && (
                  <span className="mh-rank-mark">
                    <BookMark kind="wealth" />
                    胜出
                  </span>
                )}
                <Peso amount={scores[id]!} />
              </div>
              {!compact && (
                <div className="mh-holdings">
                  <span>
                    现金 <Peso amount={player.cash} />
                  </span>
                  {player.revealedShares.map((share, i) => (
                    <span
                      key={i}
                      style={
                        { '--cargo': palette[share.cargo] } as CSSProperties
                      }
                    >
                      {names[share.cargo]} ₱{g.market[share.cargo]}
                      {share.mortgaged && '（押 −₱15）'}
                    </span>
                  ))}
                  {!player.revealedShares.length && <span>无股份</span>}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

// The public engine message starts with a fixed seat number, never a nickname.
function Latest({ text, order }: { text: string; order: readonly string[] }) {
  const prefix = /^第(\d+)座/.exec(text);
  const seat = prefix && order[Number(prefix[1]) - 1];
  if (!seat || !prefix) return <>{text}</>;
  return (
    <>
      <Seat id={seat} full />
      {text.slice(prefix[0].length)}
    </>
  );
}

function Table() {
  const { p } = useChart();
  const { g } = p;
  return (
    <>
      {g.latest && (
        <p className="mh-log-stamp">
          <Latest text={g.latest} order={g.seatOrder} />
        </p>
      )}
      <table className="mh-list mh-roster" aria-label="同桌">
        <thead>
          <tr>
            {['席位', '现金', '股份', '质押', '待派', '状态'].map((name) => (
              <th scope="col" key={name}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {g.seatOrder.map((id) => {
            const player = g.players[id]!;
            const bidding = g.phase === 'auction';
            const status = bidding
              ? g.auction.passed.includes(id)
                ? '不加价'
                : id === g.auction.highBidder
                  ? '领先'
                  : '竞价中'
              : player.passed
                ? '已收手'
                : g.turnSeat === id
                  ? '行动中'
                  : '';
            const chief = g.harborMaster === id && g.phase !== 'auction';
            const exposed = player.revealedShares;
            return (
              <Fragment key={id}>
                <tr
                  data-current={
                    bidding ? id === g.auction.highBidder : g.turnSeat === id
                  }
                >
                  <th scope="row">
                    <Seat id={id} full />
                  </th>
                  <td>
                    <Peso amount={player.cash} />
                  </td>
                  <td>{player.shareCount}</td>
                  <td>{player.mortgageCount}</td>
                  <td>{player.availableWorkers}</td>
                  <td>
                    {chief && <span data-table-cue="value">港务长</span>}
                    {status && (
                      <b
                        data-table-cue={
                          status === '领先' || status === '行动中'
                            ? 'turn'
                            : undefined
                        }
                      >
                        {status}
                      </b>
                    )}
                  </td>
                </tr>
                {(exposed.length > 0 || g.scores) && (
                  <tr className="mh-roster-detail">
                    <td colSpan={6}>
                      {exposed.length > 0 && (
                        <span>
                          公开{' '}
                          {exposed
                            .map(
                              (s) =>
                                names[s.cargo] + (s.mortgaged ? '（押）' : ''),
                            )
                            .join('、')}
                        </span>
                      )}
                      {g.scores && (
                        <b>
                          {g.winners.includes(id) ? '胜出 ' : ''}财富 ₱
                          {g.scores[id]}
                        </b>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <h3>四货行情</h3>
      <div className="mh-list">
        {g.cargos.map((c) => (
          <div className="mh-line" key={c.id}>
            <b style={{ color: palette[c.id] }}>{c.name}</b>
            <span>市价 ₱{g.market[c.id]}</span>
            <span>余 {g.stock[c.id]} 股</span>
            <span>
              分红 <Peso amount={c.payout} />
            </span>
            <span>舱费 ₱{c.costs.join(' / ₱')}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Fleet() {
  const { p } = useChart();
  const { g } = p;
  return (
    <>
      {!!g.boats.length && (
        <div className="mh-list">
          {g.boats.map((b) => (
            <section
              key={b.cargo}
              className="mh-line mh-fleet"
              style={{ '--mh-cargo': palette[b.cargo] } as CSSProperties}
            >
              <b>{names[b.cargo]}船</b>
              <span>{destination(b)}</span>
              <span className="mh-crew-list" aria-label="同伙">
                {b.plundered
                  ? '已被掠夺'
                  : b.crew.length
                    ? b.crew.map((id, i) => <Seat key={i} id={id} />)
                    : '空船'}
              </span>
              {!!g.dice.length && (
                <span className="mh-history">
                  已掷
                  {g.dice.map((die) => (
                    <Die
                      key={die.movement}
                      n={die.values[b.cargo]}
                      cargo={b.cargo}
                    />
                  ))}
                </span>
              )}
              {b.destination === 'sea' && (
                <div className="mh-run">
                  <b>
                    {p.me && b.crew.includes(p.me) ? '你在船上 · ' : ''}还差{' '}
                    {14 - b.position} 格入港
                  </b>
                  <span aria-hidden="true">
                    {Array.from({ length: 14 }, (_, i) => (
                      <i key={i} data-sailed={i < b.position} />
                    ))}
                  </span>
                </div>
              )}
            </section>
          ))}
        </div>
      )}
      <h3>岗位</h3>
      <div className="mh-jobs">
        {g.spaces
          .filter((s) => s.kind !== 'cargo')
          .map((s) => (
            <div key={s.id} data-taken={!!s.occupant}>
              <b>{postName(s)}</b>
              <span>{s.occupant ? <Seat id={s.occupant} /> : '空位'}</span>
              <span>
                {s.kind === 'insurance' ? (
                  <span>
                    先收 <Peso amount={s.payout!} />
                    。送修 1 艘赔 ₱6，2 艘共赔 ₱14，3 艘共赔 ₱29。
                    <bdi data-table-cue="limit">空岗照赔</bdi>，自有坞位免赔。
                  </span>
                ) : (
                  <>
                    派人付 <Peso amount={s.cost} />
                    {!!s.payout && (
                      <>
                        {' '}
                        有船停靠收 <Peso amount={s.payout} />
                      </>
                    )}
                  </>
                )}
              </span>
            </div>
          ))}
      </div>
    </>
  );
}

function Receipts({ id }: { id: string }) {
  const { p, open } = useChart();
  const { g, records: record } = p;
  if (!record) return null;
  const bill = insurers(g);
  const now = record.voyage === g.voyage;
  return (
    <>
      <div className="mh-person-tabs">
        {g.seatOrder.map((who) => (
          <button
            key={who}
            type="button"
            aria-pressed={who === id}
            onClick={() => open('receipts', who)}
          >
            <Seat id={who} full />
          </button>
        ))}
      </div>
      <section className="mh-receipt">
        <Sources record={record} id={id} />
      </section>
      <h3>第 {record.voyage} 航次去向与行情</h3>
      <div className="mh-list">
        {g.cargos.map((c) => {
          const b = now ? g.boats.find((b) => b.cargo === c.id) : null;
          const atPort = record.port.includes(c.id),
            atYard = record.shipyard.includes(c.id);
          const result = atPort ? '入港' : atYard ? '送修' : '留仓';
          const received = b ? route(g, b) : null;
          const credits = received?.credits.map((c, i) => (
            <span key={i}>
              <Seat id={c.id} /> 得 <Peso amount={c.amount} />
            </span>
          ));
          return (
            <section className="mh-line" key={c.id}>
              <b style={{ color: palette[c.id] }}>
                {received?.name ??
                  c.name +
                    (record.plundered.includes(c.id) ? '被掠' : '') +
                    result}
              </b>
              <span>股价 {priceChange(g, record, c.id)}</span>
              {credits?.length ? (
                <span>
                  {b?.plundered ? '掠夺' : '分红'} {credits}
                </span>
              ) : null}
              {b && !b.plundered && b.destination === 'shipyard' && (
                <span>船员无分红</span>
              )}
              {received?.job?.occupant ? (
                <span>
                  {destination(b!)} <Seat id={received.job.occupant} />{' '}
                  {received.ownDamage ? (
                    '免自付'
                  ) : received.job.payout === null ? (
                    '无收入'
                  ) : (
                    <>
                      收 <Peso amount={received.job.payout} />
                    </>
                  )}
                </span>
              ) : null}
            </section>
          );
        })}
      </div>
      {now && bill.invoice.length > 0 && (
        <>
          <h3>
            {bill.by ? (
              <>
                {' '}
                <Seat id={bill.by} full /> 承保
              </>
            ) : (
              '银行承保'
            )}
          </h3>
          <div className="mh-list">
            {bill.invoice.map((row) => (
              <div className="mh-line" key={row.name}>
                <b>{row.name}</b>
                <span>
                  {row.self ? (
                    '免自付'
                  ) : row.job.occupant ? (
                    <>
                      收款 <Seat id={row.job.occupant} />
                    </>
                  ) : row.by ? (
                    '空岗，付给银行'
                  ) : (
                    '空岗'
                  )}
                </span>
                <span>
                  {!row.by && !row.job.occupant ? (
                    '无赔付'
                  ) : (
                    <Peso amount={row.amount} />
                  )}
                </span>
              </div>
            ))}
          </div>
          {bill.by && (
            <div className="mh-line">
              <b>
                应赔 <Peso amount={bill.cost} />
              </b>
              {bill.actual !== undefined && (
                <span>
                  实赔 <Peso amount={bill.actual} />
                </span>
              )}
              {!!bill.covered && (
                <span>
                  银行补足 <Peso amount={bill.covered} />
                </span>
              )}
            </div>
          )}
        </>
      )}
      {!!record.dice.length && (
        <>
          <h3>航行骰点</h3>
          {record.dice.map((die) => (
            <div key={die.movement} className="mh-line">
              <b>第 {die.movement} 掷</b>
              {g.cargos
                .filter((c) => die.values[c.id] !== undefined)
                .map((c) => (
                  <span key={c.id}>
                    {c.name} <Die n={die.values[c.id]} cargo={c.id} />
                  </span>
                ))}
            </div>
          ))}
        </>
      )}
      {!p.ended && (
        <div className="mh-line">
          <b>
            本航次港务长 <Seat id={g.harborMaster} full />
          </b>
        </div>
      )}
    </>
  );
}

export function BondCheck() {
  const { p, d, commit, edit, pending } = useChart();
  const share = p.self?.shares.find((s) => s.id === d.title);
  const cmd = legal(p, d.title);
  if (!share || !cmd || !p.self) return null;
  return (
    <>
      <span className="mh-proposal">
        {names[share.cargo]} #{p.self.shares.indexOf(share) + 1}{' '}
        {share.mortgaged ? '赎回后公开' : '借 ₱12 还 ₱15'}
      </span>
      <button
        type="button"
        data-act="cancel-share"
        disabled={pending}
        onClick={() => edit({ title: '' })}
      >
        取消
      </button>
      <button
        type="button"
        className="mh-main"
        data-act="commit-share"
        disabled={pending}
        onClick={() => commit(d.title)}
      >
        {share.mortgaged ? '赎回 ₱15' : '质押 +₱12'}
      </button>
    </>
  );
}

function Popover({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const prior = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (prior instanceof HTMLElement && prior.isConnected)
        prior.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className="mh-dialog"
      ref={ref}
      aria-label="航次账册"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {children}
    </dialog>
  );
}

export function Logbook({
  tab,
  id,
  close,
}: {
  tab: WindowTab;
  id: string;
  close: () => void;
}) {
  const { p, d, open } = useChart();
  const tabs: Record<WindowTab, string> = {
    table: '同桌与行情',
    fleet: '船队与岗位',
    shares: '我的股份',
    receipts: '收支明细',
    wealth: '终局财富',
  };
  const order: WindowTab[] = ['table', 'fleet', 'shares', 'receipts', 'wealth'];
  return (
    <Popover close={close}>
      <div className="mh-paper">
        <div className="mh-tabs">
          {order
            .filter(
              (k) =>
                (k !== 'shares' || p.me) &&
                (k !== 'receipts' || p.records) &&
                (k !== 'wealth' || p.ended),
            )
            .map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                onClick={() => open(k)}
              >
                <BookMark kind={k} />
                <span>{tabs[k]}</span>
              </button>
            ))}
          <button
            className="mh-x"
            type="button"
            aria-label="合上账册"
            onClick={close}
          >
            ×
          </button>
        </div>
        <div className="mh-paper-body" key={tab + id}>
          {tab === 'table' ? (
            <Table />
          ) : tab === 'fleet' ? (
            <Fleet />
          ) : tab === 'shares' ? (
            <>
              <div className="mh-line">
                <b>现金 {p.self?.cash}</b>
                <span>可借 ₱{p.self?.availableCredit}</span>
                <span>每股借 ₱12 还 ₱15</span>
              </div>
              <Tickets />
            </>
          ) : tab === 'wealth' ? (
            <FinalWealth />
          ) : (
            <Receipts id={id} />
          )}
        </div>
        {tab === 'shares' && d.title && (
          <div className="mh-controls">
            <BondCheck />
          </div>
        )}
      </div>
    </Popover>
  );
}
