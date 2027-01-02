import pokemon from '../../../games/pokemon-encounters/table/guide';
import auction from '../../../games/modern-art/table/guide';
import { CardName } from '../../../games/pokemon-encounters/table/RuleCards';
import { animals } from '../../../games/pokemon-encounters/table/field';
import { Cash, AuctionBadge } from '../../../games/modern-art/ui/Notation';
import { auctionNames } from '../../../games/modern-art/ui/public/labels';

// Only the two public guides and the public glossary enter the editor.
export const guides = [pokemon, auction];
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
];
