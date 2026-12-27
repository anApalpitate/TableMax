import type { TableProps } from '@tablemax/web-host';
import type { Action } from '../rules';
import type { Face, PokemonView } from '../rules/project';
import { categories } from '../shared/cards';

export type { Action, Face, PokemonView };
export type Entry = PokemonView['events'][number];
type View = TableProps['view'];
export const slots = ['左上', '上中', '右上', '左下', '下中', '右下'];
export const animals = categories.map((d) => ({
  categoryId: d.categoryId,
  name: d.displayName.replace('外观', ''),
  value: d.value.number ?? null,
  ability: d.abilityDefinition?.adoptedText ?? null,
  quantity: d.quantity,
}));
export const species = (id?: string | null) =>
  animals.find((v) => v.categoryId === id);
export const points = (value: number | null) =>
  value === null ? '?' : String(value).replace('-', '−');
export const describe = (card?: Face | null) =>
  card ? card.name + ' ' + points(card.value) + ' 分' : '暗牌';
export const ability = (id: string) =>
  (
    ({
      'special-snorlax': '交换两张',
      'special-charizard': '查看暗牌',
      'special-mew': '换走一张',
      'special-team-rocket': '掷币突袭',
      'special-zapdos': '接力传牌',
      'special-ditto': '复制邻牌',
    }) as Record<string, string>
  )[id];
const labels: Record<PokemonView['phase'], string> = {
  'initial-flip': '先翻一张',
  draw: '选择牌堆',
  place: '选位换入',
  'mew-other': '梦幻换牌',
  'mew-self': '换回自己',
  'rocket-meowth': '喵喵面须换入',
  'rocket-pikachu': '全员换同格',
  'zapdos-self': '闪电鸟接力',
  'zapdos-receive': '接力换入',
  'snorlax-choice': '交换两张',
  'charizard-choice': '查看暗牌',
  'charizard-view': '私看暗牌',
  'round-result': '小局结算',
  'match-result': '全局冠军',
};
export type Choice = { first?: number; second?: number; target?: string };
export const identity = (v: View) =>
  [v.instanceId, v.branch, v.self.role, v.self.seatId].join('/');
export function field(view: View) {
  const game = view.gameView as PokemonView;
  const {
    phase,
    seatOrder: order,
    actorSeat: actor,
    turnSeat,
    roundNumber,
    held,
  } = game;
  const me = view.self.role === 'player' ? view.self.seatId : null;
  const publicTable = me === null;
  const dealt = phase === 'initial-flip';
  const number = (id: string) => order.indexOf(id) + 1;
  const member = (id: string) => view.seats.find((s) => s.id === id);
  const name = (id: string) => member(id)?.name || number(id) + ' 号';
  const who = (id: string) => (id === me ? '你' : name(id));
  const short = (id: string) => (id === me ? '你' : number(id) + ' 号');
  const next = (id: string) => order[number(id) % order.length]!;
  const result = game.roundResult;
  const winners =
    phase === 'match-result' ? game.matchWinners : (result?.winners ?? []);
  const active = (id: string) =>
    dealt ? !game.initialDone.includes(id) : actor === id;
  const actions =
    me && active(me) && view.status === 'playing'
      ? (view.actions as Action[])
      : [];
  const playing = actions.length > 0;
  const find = (kind: Action['type']) => actions.find((a) => a.type === kind);
  const lifecycle =
    phase === 'round-result' && view.capabilities.control
      ? (view.lifecycleActions as Action[]).find((a) => a.type === 'next-round')
      : undefined;
  const peek =
    me && me === actor && phase === 'charizard-view' ? game.peek : null;
  const targets = order.filter((id) =>
    actions.some((a) => a.type === 'mew-target' && a.seat === id),
  );
  const swap = phase === 'snorlax-choice';
  const looking = phase === 'charizard-choice';
  const passing = phase === 'zapdos-receive' || phase === 'zapdos-self';
  const lastPass = passing && actor && next(actor) === turnSeat;
  const focus =
    peek?.card ??
    held ??
    (swap
      ? species('special-snorlax')
      : looking || phase === 'charizard-view'
        ? species('special-charizard')
        : undefined);
  const title = dealt && me && !playing ? '已翻牌' : labels[phase];
  const stamp = [
    identity(view),
    roundNumber,
    phase,
    view.decisionId,
    view.selectionToken,
  ].join('/');
  function legal(seat: string, index: number) {
    return actions.some((a) => {
      if (a.type === 'mew-target') return a.slot === index && seat === a.seat;
      if (a.type === 'swap')
        return seat === me && (a.a === index || a.b === index);
      return 'slot' in a && seat === me && index === a.slot;
    });
  }
  const marked = (choice: Choice) =>
    choice.target && targets.includes(choice.target)
      ? choice.target
      : (targets[0] ?? me);
  function action(choice: Choice) {
    const { first, second } = choice;
    if (first === undefined) return;
    return actions.find((a) => {
      if (a.type === 'swap')
        return (
          second !== undefined &&
          a.a === Math.min(first, second) &&
          a.b === Math.max(first, second)
        );
      if (a.type === 'mew-target')
        return a.seat === marked(choice) && a.slot === first;
      return 'slot' in a && a.slot === first;
    });
  }
  function picked(d: Choice, index: number): Choice {
    const target = marked(d);
    if (!target || !legal(target, index)) return d;
    if (swap && d.first !== undefined && d.first !== index)
      return d.second === index
        ? { target, first: d.first }
        : { target, first: d.first, second: index };
    return d.first === index ? { target } : { target, first: index };
  }
  function outcome(d: Choice) {
    const seat = marked(d),
      i = d.first;
    if (!seat || i === undefined) return '';
    const old = game.boards[seat]![i]!.card;
    const brief = old ? old.name : '暗牌';
    if (swap)
      return d.second === undefined
        ? '已选' + slots[i] + '，再选一张'
        : '正反面保持不变';
    if (looking) return '仅你可见，暗牌仍朝下';
    if (dealt) return '翻开后全桌可见';
    if (targets.length) return brief + ' 将交给你';
    if (phase === 'rocket-pikachu') return '每人弃掉这格的牌，补一张明牌';
    if (passing && actor)
      return brief + ' → ' + (lastPass ? '弃牌堆底' : short(next(actor)));
    return brief + ' → 弃牌堆顶';
  }
  function confirm(d: Choice) {
    const i = d.first;
    if (i === undefined) return '';
    const pos = slots[i]!;
    if (swap) return pos + ' ⇄ ' + slots[d.second!];
    if (looking) return '私看' + pos;
    if (dealt) return '翻开' + pos;
    if (targets.length) return '换' + number(marked(d)!) + '号' + pos;
    if (phase === 'rocket-pikachu') return '全换' + pos;
    return '换入' + pos;
  }
  function recount(e: Entry) {
    const a = e.action;
    if (!a) return e.text;
    const person = a.actor ? who(a.actor) : '';
    const target = a.targets[0];
    const pos = target?.slots.map((i) => slots[i]).join('、') ?? '';
    const face = species(a.cardCategory)?.name ?? '';
    const base = person + ' ';
    switch (a.verb) {
      case 'initial-flip':
        return base + '翻开' + pos + '的' + face;
      case 'draw':
        return (
          base +
          '从' +
          (a.source === 'deck' ? '牌库' : '弃牌顶') +
          '摸到' +
          face +
          (e.text.includes('硬币为')
            ? ' · ' + e.text.split('硬币为')[1]!.replace('。', '') + '面'
            : '')
        );
      case 'mew-target':
        return (
          base +
          '用梦幻换走' +
          (target ? who(target.seat) : '朋友') +
          '的' +
          pos +
          '牌'
        );
      case 'replace':
        return base + '把' + face + '换入' + pos;
      case 'zapdos-pass':
        return base + '把' + face + '换入' + pos + '，接力传牌';
      case 'rocket-refill':
        return base + '选定' + pos + '，全员同位补牌';
      case 'swap':
        return base + '交换了' + pos + '的牌';
      case 'discard':
        return base + '弃掉' + face;
      case 'peek':
        return base + '正在私看暗牌';
      case 'close-peek':
        return base + '收起暗牌';
      case 'decline':
        return base + '放弃发动' + face + '的能力';
      default:
        return e.text;
    }
  }
  return {
    game,
    phase,
    order,
    me,
    actor,
    turnSeat,
    publicTable,
    active,
    member,
    number,
    name,
    short,
    who,
    next,
    targets,
    swap,
    looking,
    dealt,
    passing,
    lastPass,
    actions,
    playing,
    find,
    lifecycle,
    focus,
    title,
    stamp,
    peek,
    legal,
    marked,
    picked,
    action,
    outcome,
    confirm,
    recount,
    winners,
    result,
  };
}
export type Field = ReturnType<typeof field>;
