import pokemon from '../../../games/pokemon-encounters/table/guide';
import auction from '../../../games/modern-art/table/guide';
import { CardName } from '../../../games/pokemon-encounters/table/RuleCards';
import { animals } from '../../../games/pokemon-encounters/table/field';
import { Cash, AuctionBadge } from '../../../games/modern-art/ui/Notation';
import { auctionNames } from '../../../games/modern-art/ui/public/labels';
import book0, { terms as terms0 } from '../../../games/rummikub/table/chapters';
import book1, { terms as terms1 } from '../../../games/uno/table/chapters';
import book2, { terms as terms2 } from '../../../games/avalon/table/chapters';
import book3, { terms as terms3 } from '../../../games/manila/table/chapters';
import book4, { terms as terms4 } from '../../../games/ra/table/chapters';
import book5, {
  terms as terms5,
} from '../../../games/power-grid/table/chapters';

// Keep the first two positions compatible with offline drafts without game IDs.
const catalog = [
  ['pokemon-encounters', '宝可梦奇遇', 'meadow', '插入牌名', pokemon, 'card'],
  ['modern-art', '现代艺术', 'salon', '拍卖方式', auction, 'auction'],
  ['rummikub', '拉密', 'walnut', '插入牌组', book0, 'rummikub', terms0],
  ['uno', 'UNO', 'speed', '插入牌名', book1, 'uno', terms1],
  ['avalon', '阿瓦隆', 'parchment', '插入身份', book2, 'avalon', terms2],
  ['manila', '马尼拉', 'harbor', '插入岗位或货物', book3, 'manila', terms3],
  ['ra', '太阳神', 'papyrus', '插入石板或盘', book4, 'ra', terms4],
  [
    'power-grid',
    '电力公司',
    'atlas',
    '插入电厂或燃料',
    book5,
    'power-grid',
    terms5,
  ],
];
export const games = catalog.map(([id, name, theme, picker, , prefix]) => ({
  id,
  name,
  theme,
  picker,
  prefix,
}));
export const guides = catalog.map((row) => row[4]);
export const entities = [
  ...animals.map((a) => [
    'card:' + a.categoryId,
    a.name,
    <CardName id={a.categoryId} />,
  ]),
  ...Object.entries(auctionNames).map(([type, name]) => [
    'auction:' + type,
    name,
    <AuctionBadge kind={type} />,
  ]),
  ['money', '金额', <Cash>0</Cash>],
  ...catalog.flatMap(([, , , , , , terms]) =>
    Object.values(terms ?? {}).map((element) => [
      element.props['data-rule-object'],
      element.props.children,
      element,
    ]),
  ),
];
