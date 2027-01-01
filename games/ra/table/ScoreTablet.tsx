import {
  type Table,
  type Tile,
  type Score,
  type Seat,
  face,
  plus,
} from './domain';
import { art } from './assets';

type Part = keyof Score['parts'];
const parts: Part[] = ['pharaoh', 'god', 'gold', 'river', 'civilization'];
const endParts: Part[] = [...parts, 'monument', 'disks'];
const names: Record<Part, string> = {
  pharaoh: '法老',
  god: '神明',
  gold: '黄金',
  river: '河流',
  civilization: '文明',
  monument: '纪念物',
  disks: '太阳盘',
};
const glyphs: Record<Part, string> = {
  pharaoh: 'pharaoh',
  god: 'god',
  gold: 'gold',
  river: 'flood',
  civilization: 'writing',
  monument: 'pyramid',
  disks: 'ra',
};

function evidence(items: Tile[], t: Table, seat: Seat | undefined) {
  const count = (kind: Tile['kind']) =>
    items.filter((a) => a.kind === kind).length;
  const gods = count('god'),
    gold = count('gold'),
    flood = count('flood'),
    nile = count('nile'),
    pharaoh = count('pharaoh');
  const civ = new Set(
    items.filter((a) => a.kind === 'civilization').map((a) => a.face),
  ).size;
  const ranks =
    t.settlement?.holdings.map(
      (h) => h.ids.filter((id) => face(id).kind === 'pharaoh').length,
    ) ??
    t.game.players.map(
      (p) => p.held.filter((item) => item.kind === 'pharaoh').length,
    );
  const best = Math.max(...ranks),
    worst = Math.min(...ranks);
  const rank =
    best === worst
      ? '全席相同'
      : pharaoh === best
        ? '最多'
        : pharaoh === worst
          ? '最少'
          : '居中';
  return {
    pharaoh: pharaoh + ' 枚，' + rank,
    god: gods + ' 枚未用',
    gold: gold + ' 枚',
    river: flood
      ? '洪水 ' + flood + '，尼罗河 ' + nile
      : '无洪水，尼罗河 ' + nile,
    civilization: civ + ' 种',
    monument:
      new Set(
        items
          .filter((item) => item.kind === 'monument')
          .map((item) => item.face),
      ).size +
      ' 种，' +
      count('monument') +
      ' 枚',
    disks: seat
      ? '盘值合计 ' +
        t.disks(seat).reduce<number>((sum, n) => sum + (n ?? 0), 0)
      : undefined,
  };
}

export function ScoreTablet({
  t,
  score,
  before,
  seat,
}: {
  t: Table;
  score: Score | null | undefined;
  before: Tile[] | undefined;
  seat?: Seat;
}) {
  const basis = before ? evidence(before, t, seat) : undefined;
  const capped =
    score &&
    Object.values(score.parts).reduce((a, b) => a + b, 0) !== score.delta;
  return (
    <>
      <div className="sun-lines">
        {((score?.epoch ?? t.game.epoch) === 3 ? endParts : parts).map((k) => (
          <div key={k}>
            <img src={art(glyphs[k])} alt="" />
            <strong>{names[k]}</strong>
            <span>{basis?.[k] ?? '—'}</span>
            {score && (
              <b
                className={
                  score.parts[k] > 0 ? 'gain' : score.parts[k] < 0 ? 'cost' : ''
                }
              >
                {plus(score.parts[k])}
              </b>
            )}
          </div>
        ))}
      </div>
      {capped && <p>累计分最低为 0，本次实际变化 {plus(score.delta)} 分。</p>}
      {!score && <p>本局隐藏计分，仅本人可见本席分数。</p>}
      {(score?.epoch ?? t.game.epoch) < 3 && (
        <p>纪念物和太阳盘在第三时代计分。</p>
      )}
    </>
  );
}
