import { families, tileNames, type Tile } from '../rules/data';
import './guide.css';

// Keep the editor's original object keys, including "quake".
function stone(face: string, key = face) {
  return (
    <span data-rule-object={'ra:' + key} data-symbol="" data-ra-face={face}>
      {tileNames[face]}
    </span>
  );
}

export const terms = {
  ra: stone('ra'),
  sun: (
    <span data-rule-object="ra:sun" data-symbol="◉">
      太阳盘
    </span>
  ),
  god: stone('god'),
  war: stone('war'),
  quake: stone('earthquake', 'quake'),
  funeral: stone('funeral'),
  drought: stone('drought'),
  flood: stone('flood'),
  nile: stone('nile'),
  pharaoh: stone('pharaoh'),
  gold: stone('gold'),
  monument: (
    <span data-rule-object="ra:monument" data-symbol="▲">
      {families.monument}
    </span>
  ),
  civilization: (
    <span data-rule-object="ra:civilization" data-symbol="✧">
      {families.civilization}
    </span>
  ),
  art: stone('art'),
  religion: stone('religion'),
  writing: stone('writing'),
  agriculture: stone('agriculture'),
  astronomy: stone('astronomy'),
  sphinx: stone('sphinx'),
  pyramid: stone('pyramid'),
  obelisk: stone('obelisk'),
  statue: stone('statue'),
  mortuary: stone('mortuary'),
  shrine: stone('shrine'),
  temple: stone('temple'),
  step: stone('step-pyramid'),
};

export function Scoring({ kind }: { kind: Tile['kind'] }) {
  switch (kind) {
    case 'monument':
      return (
        <>
          <p>
            <b>种类分</b> 1 至 6 种，每种 <em>1 分</em>。7 种共 <em>10 分</em>
            ，8 种共 <em>15 分</em>。
          </p>
          <p>
            <b>同种加分</b> 每种单独计算。1 至 2 块不加分，3、4、5 块分别加{' '}
            <em>5、10、15 分</em>。
          </p>
          <p>
            <mark>两项相加</mark>。同一块可计入两项。
          </p>
        </>
      );
    case 'civilization':
      return (
        <p>
          只数<b>不同种类</b>，同种只算一次。一块也没有<mark>扣 5 分</mark>。1
          或 2 种得 <em>0 分</em>，3、4、5 种分别得 <em>5、10、15 分</em>。
        </p>
      );
    case 'pharaoh':
      return (
        <p>
          比较全桌持有的数量。最多者得 <em>5 分</em>，最少者扣 <em>2 分</em>
          ，其余得 <em>0 分</em>。并列者各自计分。
          <mark>全桌相同时均得 0 分</mark>。
        </p>
      );
    case 'nile':
    case 'flood':
      return (
        <p>
          {terms.flood}每块得 <em>1 分</em>。你有
          <mark>至少一块{terms.flood}</mark>时，每块{terms.nile}也得{' '}
          <em>1 分</em>。否则{terms.nile}得 <em>0 分</em>。
        </p>
      );
    case 'god':
      return (
        <p>
          每用一块{terms.god}，可取走拍卖行中一块<mark>非{terms.god}</mark>
          石板，不用出盘。结算时，每块<b>未使用</b>的{terms.god}得 <em>2 分</em>
          。
        </p>
      );
    case 'gold':
      return (
        <p>
          按<b>持有数量</b>计分，每块得 <em>3 分</em>。
        </p>
      );
    case 'ra':
      return (
        <p>
          抽到后移出游戏，拉轨前进一格，立即拍卖。若拉轨到达终点，
          <mark>直接结算，不开拍</mark>。
        </p>
      );
    case 'disaster':
      return null;
  }
}

const losses = {
  war: terms.civilization,
  earthquake: terms.monument,
  funeral: terms.pharaoh,
};

export function TileExplanation({ item }: { item: Tile }) {
  if (item.kind === 'disaster')
    return (
      <>
        <p>
          {item.face === 'drought' ? (
            <>
              弃掉 <em>2 块</em>河流石板。<b>先弃{terms.flood}</b>，不足时再弃
              {terms.nile}。
            </>
          ) : (
            <>
              弃掉 <em>2 块</em>
              {losses[item.face as keyof typeof losses]}石板。
            </>
          )}
        </p>
        <p>
          <b>刚取得的也算</b>。对应石板不足两块时，<mark>有几块就弃几块</mark>
          。随后弃掉这块灾难石板。
        </p>
      </>
    );
  const example = {
    monument: (
      <>
        3 块相同，另 1 块不同。共 2 种，得 <em>2 ＋ 5 ＝ 7 分</em>。
      </>
    ),
    civilization: '4 块中有 2 块相同，其余各不相同。共 3 种，得 5 分。',
    pharaoh: '三人各有 3、3、1 块。前两人各得 5 分，第三人扣 2 分。',
    god: '持有 3 块，用掉 1 块，剩余 2 块得 4 分。',
    gold: '持有 3 块，得 3 × 3 ＝ 9 分。',
    flood: (
      <>
        2 块{terms.flood}和 3 块{terms.nile}共得 <em>5 分</em>。
      </>
    ),
    nile: (
      <>
        3 块{terms.nile}和 1 块{terms.flood}共得 <em>4 分</em>。
      </>
    ),
    ra: '',
  }[item.kind];
  return (
    <>
      <Scoring kind={item.kind} />
      {example && (
        <aside>
          <strong>示例</strong>
          {example}
        </aside>
      )}
    </>
  );
}
