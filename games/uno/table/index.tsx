import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { TableProps } from '@tablemax/web-host';
import type { Action } from '../types';
import {
  readOrder,
  reconcileOrder,
  sortedHand,
  type HandOrder,
} from '../ui/hand-order';
import { COLOR_LABELS } from '../data/catalog';
import { fitted, pileOrder, type Panel } from './layout';
import {
  Cockpit,
  Dial,
  PublicTrack,
  Hood,
  DriverFlag,
  Rider,
  ActionNotice,
  type Controls,
  type Page,
} from './Controls';
import {
  decisions,
  describe,
  scopeKey,
  useCatchWait,
  useCue,
} from './decisions';
import { Lacquer, type Surface } from './Lacquer';
import { paint, glyph } from './paint';
import type { Drag } from './circuit';
import { Journey } from './Journey';
import './circuit.css';
import './journey.css';

type Draft = { key: string; card: string };
type Rack = HandOrder & { key: string; offset: number };
const empty: Draft = { key: '', card: '' };
export default function Circuit(p: TableProps) {
  const { view } = p,
    t = decisions(p),
    { g, self, me } = t;
  const root = useRef<HTMLElement>(null);
  const [size, resize] = useState<[number, number]>([0, 0]);
  const [art, status] = useState<Surface>('loading');
  const [draft, pick] = useState(empty);
  const [dossier, show] = useState<{ tab: Page; key: string }>();
  const [focus, setFocus] = useState('');
  const [grab, drag] = useState<{ key: string; grab: Drag } | null>(null);
  const [rack, order] = useState<Rack>();
  const [failed, fail] = useState('');
  const busy = useRef(false);
  const [sent, changing] = useState(false);
  const key = scopeKey(p);
  const wait = useCatchWait(p);
  const seatKey = [view.instanceId, view.branch, g.roundNumber, me].join('/');
  const tab = dossier?.key === seatKey ? dossier.tab : null;
  const held = grab?.key === key && !p.locked && !tab ? grab.grab : null;
  const chosen =
    draft.key === key && t.plays.some((a) => a.cardId === draft.card)
      ? draft.card
      : '';
  const locked = p.locked || sent || view.paused;
  // Only this seat and round may restore a local arrangement. New cards
  // join a manually ordered hand at the end, independent of playability.
  const storage = 'uno-hand:' + seatKey;
  const legal = new Set(t.plays.map((a) => a.cardId));
  const current = rack?.key === seatKey ? rack : undefined;
  const arrangement = useMemo(
    () =>
      me
        ? readOrder(storage)
        : { ids: [], mode: 'color' as const, manual: false },
    [storage, me],
  );
  const sorted = reconcileOrder(
    current ?? arrangement,
    self?.hand ?? [],
    legal,
  );
  const original = current?.ids;
  const offset = current?.offset ?? 0;
  if (
    me &&
    (!original ||
      original.length !== sorted.ids.length ||
      original.some((id, i) => id !== sorted.ids[i]))
  )
    order({ ...sorted, key: seatKey, offset });
  const serialized = JSON.stringify({
    ids: sorted.ids,
    mode: sorted.mode,
    manual: sorted.manual,
  });
  useEffect(() => {
    if (!me) return;
    try {
      sessionStorage.setItem(storage, serialized);
    } catch {
      /* Still usable without storage. */
    }
  }, [storage, serialized, me]);
  const hand = pileOrder(self?.hand ?? [], sorted.ids);
  const must = !!t.find('choose-color');
  const panel: Panel =
    g.phase !== 'playing'
      ? 'finish'
      : !me
        ? 'track'
        : must || chosen
          ? 'dial'
          : 'pit';
  const [width, height] = size;
  const f = useMemo(
    () =>
      fitted(
        Math.max(1, width),
        Math.max(1, height),
        !me,
        g.seatOrder.length,
        hand.length,
        panel,
      ),
    [width, height, me, g.seatOrder.length, hand.length, panel],
  );
  const activeDrawn = self?.drawnCardId;
  const initial = activeDrawn ? hand.findIndex((c) => c.id === activeDrawn) : 0;
  const max = Math.max(0, hand.length - f.max);
  const forced = initial >= f.max ? max : 0;
  const start = Math.max(0, Math.min(max, current?.offset ?? forced));
  const visibleStart =
    activeDrawn && (initial < start || initial >= start + f.count)
      ? Math.min(max, Math.max(0, initial))
      : start;
  const cards = hand.slice(visibleStart, visibleStart + f.count);
  const cue = useCue(
    p,
    g,
    cards,
    panel === 'dial',
    root,
    !!tab || !!held || panel === 'dial' || panel === 'finish',
  );

  useLayoutEffect(() => {
    const n = root.current!;
    function measure() {
      const w = n.clientWidth,
        h = n.clientHeight;
      resize((old) => (old[0] === w && old[1] === h ? old : [w, h]));
      drag(null);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(n);
    measure();
    return () => observer.disconnect();
  }, []);
  const page = (offset: number, index?: number) => {
    order({
      ...sorted,
      key: seatKey,
      offset: Math.max(0, Math.min(max, offset)),
    });
    if (index !== undefined) {
      const card = hand[index];
      if (!card) return;
      setFocus(card.id);
      requestAnimationFrame(() =>
        root.current
          ?.querySelector<HTMLButtonElement>('[data-pos="' + index + '"]')
          ?.focus({ preventScroll: true }),
      );
    }
  };
  const clear = useCallback(() => show(undefined), []);
  const submit = async (a: Action | undefined) => {
    if (!a || busy.current || locked || tab) return;
    busy.current = true;
    changing(true);
    fail('');
    try {
      const accepted = await p.act(a);
      if (accepted) {
        pick(empty);
        setFocus('');
        drag(null);
      } else fail(key);
    } finally {
      busy.current = false;
      changing(false);
    }
  };
  const ctx: Controls = {
    d: {
      f,
      g,
      cards,
      total: hand.length,
      held,
      picked: chosen,
      legal,
      focused: focus,
      cue,
    },
    t,
    p,
    start: visibleStart,
    ordered: hand,
    key,
    wait,
    locked,
    page,
    choose(id) {
      if (locked) return;
      if (!id) {
        pick(empty);
        setFocus('');
        return;
      }
      const possible = t.plays.filter((a) => a.cardId === id);
      if (possible.length > 1) {
        pick({ key, card: id });
        setFocus('');
      } else if (possible[0]) void submit(possible[0]);
    },
    open(page) {
      show({ key: seatKey, tab: page });
    },
    submit(a) {
      void submit(a);
    },
    focus: setFocus,
    drag(d) {
      drag(d ? { grab: d, key } : null);
    },
    arrangeto(id, delta) {
      if (locked || tab) return;
      const ids = hand.map((c) => c.id),
        i = ids.indexOf(id);
      if (i < 0 || !delta) return;
      const pos = Math.max(0, Math.min(ids.length - 1, i + delta));
      ids.splice(i, 1);
      ids.splice(pos, 0, id);
      order({
        ...sorted,
        key: seatKey,
        manual: true,
        ids,
        offset: Math.max(0, Math.min(pos, Math.max(pos - f.count + 1, start))),
      });
      setFocus(id);
    },
    sort() {
      if (locked || tab) return;
      const mode = sorted.mode === 'color' ? 'number' : 'color';
      order({
        key: seatKey,
        ids: sortedHand(hand, legal, mode),
        offset: 0,
        manual: false,
        mode,
      });
    },
  };
  useEffect(() => {
    if (panel === 'dial') {
      root.current
        ?.querySelector<HTMLButtonElement>(
          '[data-u="cancel"],[data-u="color-red"]',
        )
        ?.focus({ preventScroll: true });
    }
  }, [panel]);
  return (
    <section
      ref={root}
      className="u8-table"
      data-art={p.light ? 'paper' : art}
      data-stage={panel}
      data-role={me ? 'player' : 'host'}
      data-quiet={p.reducedMotion}
      data-guide={!p.reducedMotion && !locked && !tab && !held}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && chosen && !tab) {
          e.preventDefault();
          e.stopPropagation();
          ctx.choose('');
        }
      }}
    >
      {width > 0 && height > 0 && (
        <>
          {!p.light && <Lacquer model={ctx.d} status={status} />}
          <Hood ctx={ctx} />
          {panel === 'track' ? (
            <PublicTrack ctx={ctx} />
          ) : panel === 'finish' ? (
            <Finish ctx={ctx} />
          ) : panel === 'dial' ? (
            <Dial ctx={ctx} />
          ) : (
            <Cockpit ctx={ctx} />
          )}
          {cue && g.phase === 'playing' && (
            <Journey
              key={view.revision}
              driver={ctx.d}
              cue={cue}
              paper={!!p.light || art === 'paper'}
            />
          )}
          {failed === key && (
            <button role="alert" className="u8-fault" onClick={() => fail('')}>
              未确认保存，请核对后再试
            </button>
          )}
          {tab && <Notes ctx={ctx} page={tab} close={clear} />}
        </>
      )}
    </section>
  );
}

function Finish({ ctx }: { ctx: Controls }) {
  const {
    d: { f, g },
    t,
    p,
    locked,
    submit,
  } = ctx;
  const result = g.results.at(-1);
  if (!result) return null;
  const order = [...g.seatOrder].sort(
    (a, b) => g.players[b]!.score - g.players[a]!.score,
  );
  return (
    <div className="u8-finish" style={{ top: f.bar }}>
      <section className="u8-winner">
        <span>
          {p.finished ? '达到 500 分' : '第 ' + result.roundNumber + ' 局'}
        </span>
        <b>
          <Rider t={t} id={result.winner} />{' '}
          <bdi data-player-name>{t.name(result.winner)}</bdi>
          {p.finished ? '赢得整场' : '先清空手牌'}
        </b>
        <strong>+{result.points} 分</strong>
      </section>
      <section className="u8-bill" aria-label="剩牌计分">
        <h2>剩牌计分</h2>
        <div className="u8-receipts">
          <div>
            <span>席位</span>
            <span>余牌分</span>
            <span>
              本局<span className="u8-earn">得分</span>
            </span>
            <span>累计</span>
          </div>
          {order.map((id) => (
            <div key={id} className={result.winner === id ? 'u8-leading' : ''}>
              <span>
                <DriverFlag t={t} id={id} />
                <bdi data-player-name>{t.name(id)}</bdi>
              </span>
              <b>{result.handValues[id] ?? 0}</b>
              <b>{result.winner === id ? '+' + result.points : '—'}</b>
              <strong>{g.players[id]!.score}</strong>
            </div>
          ))}
        </div>
        <div className="u8-actions">
          {t.self?.challengeEvidence && (
            <button className="u8-plain" onClick={() => ctx.open('proof')}>
              质疑证据
            </button>
          )}
          {t.nextRound ? (
            <button
              className="u8-orange"
              data-u="next"
              disabled={locked}
              onClick={() => submit(t.nextRound)}
            >
              下一局
            </button>
          ) : p.replay ? (
            <button
              className="u8-orange"
              data-u="replay"
              disabled={locked}
              onClick={p.replay}
            >
              回准备页
            </button>
          ) : (
            <span>等房主{p.finished ? '再开' : '开始下一局'}</span>
          )}
        </div>
      </section>
    </div>
  );
}

function Notes({
  ctx,
  page,
  close,
}: {
  ctx: Controls;
  page: Page;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    { t } = ctx,
    { g } = t;
  useLayoutEffect(() => {
    const dlg = ref.current!;
    dlg.showModal();
    return () => dlg.close();
  }, []);
  const proof = t.self?.challengeEvidence;
  return (
    <dialog
      ref={ref}
      className="u8-files"
      aria-label="赛况"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <header>
        {(
          [
            ['seats', '座次'],
            ['history', '记录'],
            ...(proof ? [['proof', '质疑证据']] : []),
          ] as [Page, string][]
        ).map(([tab, label]) => (
          <button
            key={tab}
            aria-pressed={page === tab}
            onClick={() => ctx.open(tab)}
          >
            {label}
          </button>
        ))}
        <button aria-label="关闭赛况" onClick={close}>
          关闭 ×
        </button>
      </header>
      <article key={page}>
        {page === 'seats' ? (
          <>
            <h2>
              第 {g.roundNumber} 局 {g.direction === 1 ? '顺时针' : '逆时针'}
            </h2>
            <div className="u8-roster">
              {g.seatOrder.map((id) => {
                const s = g.players[id]!;
                return (
                  <div key={id} data-active={id === g.turnSeat}>
                    <DriverFlag t={t} id={id} />
                    <b data-player-name>{t.labels[g.seatOrder.indexOf(id)]}</b>
                    <span>{s.handCount} 张</span>
                    <span>{s.score} 分</span>
                    <span>
                      {id === g.turnSeat ? (
                        <bdi data-table-cue="turn">行动中</bdi>
                      ) : s.uno ? (
                        '已喊 UNO'
                      ) : id === g.dealer ? (
                        '发牌'
                      ) : (
                        '等待'
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
            <p>
              补牌传递 {g.setup?.drawPenaltyStacking ? '开' : '关'} 抓漏延迟{' '}
              {(g.setup?.catchUnoDelayMs ?? 0) / 1000} 秒
            </p>
          </>
        ) : page === 'proof' && proof ? (
          <>
            <h2>质疑{proof.guilty ? '成功' : '失败'}</h2>
            <p>
              <Rider t={t} id={proof.offender} />{' '}
              <bdi data-player-name>{t.name(proof.offender)}</bdi> 打出
              <bdi data-table-cue="limit">+4</bdi> 时
              {proof.guilty ? '仍有' : '没有'}
              {COLOR_LABELS[proof.previousColor]}
              色牌。这里只向提出质疑的你展示。
            </p>
            <div className="u8-proof-cards">
              {proof.cards.map((c) => (
                <b
                  key={c.id}
                  title={describe(c)}
                  aria-label={describe(c)}
                  style={
                    {
                      '--face': c.color ? paint[c.color] : '#292e46',
                    } as CSSProperties
                  }
                >
                  {glyph(c)}
                </b>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="u8-latest">
              <div>
                <h2 className="u8-log-title">
                  第 {g.roundNumber} 局 · 最新赛况
                </h2>
                <p>{t.latest ? <ActionNotice t={t} /> : '等第一位玩家出牌'}</p>
                {g.drawFour && (
                  <p>
                    质疑时，检查出 +4 的人当时有没有
                    {COLOR_LABELS[g.drawFour.previousColor]}色牌。
                  </p>
                )}
              </div>
              <dl aria-label="牌堆张数">
                <div>
                  <dt>牌库</dt>
                  <dd>{g.drawCount}</dd>
                </div>
                <div>
                  <dt>弃牌堆</dt>
                  <dd>{g.discardCount}</dd>
                </div>
              </dl>
            </div>
            <h2>已完成的牌局</h2>
            {[...g.results].reverse().map((r) => (
              <div className="u8-lap" key={r.roundNumber}>
                <span>第 {r.roundNumber} 局</span>
                <strong>
                  <Rider t={t} id={r.winner} />{' '}
                  <bdi data-player-name>{t.name(r.winner)}</bdi>
                </strong>
                <b>+{r.points}</b>
                <span>累计 {r.scores[r.winner]} 分</span>
              </div>
            ))}
            {!g.results.length && (
              <p className="u8-unfinished">
                本局结束后，这里会列出赢家、本局得分和累计分数。
              </p>
            )}
          </>
        )}
      </article>
    </dialog>
  );
}
