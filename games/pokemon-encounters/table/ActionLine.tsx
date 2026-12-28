import { type Entry, type Field, slots, species } from './field';
import { Badge, Portrait } from './Pieces';

/** Only the event visible to this seat supplies the creature. Never look up
 * a board cell or a private peek to fill in a missing face. */
export function ActionLine({
  t,
  entry,
  avatar,
}: {
  t: Field;
  entry: Entry;
  avatar: (id: string) => string | undefined;
}) {
  const a = entry.action;
  const text = t.recount(entry);
  if (!a?.actor || !t.member(a.actor)) return <>{text}</>;
  const target = a.targets[0];
  const seat = (id: string) => (
    <span className="pk-event-seat" data-table-hint={t.who(id)}>
      <Badge t={t} id={id} picture={avatar(id)} />
    </span>
  );
  const privateLook = a.verb === 'peek' || a.verb === 'close-peek';
  const cell = !privateLook && target?.slots.map((n) => slots[n]).join('、');
  const position = cell ? <b className="pk-address">{cell}</b> : null;
  // Only the public ability emblem may accompany a peek. No slot, face or
  // other information can come from the viewer's private peek projection.
  const icon = (category?: string | null) => {
    const face = species(category);
    return face ? (
      <span className="pk-event-card" data-table-hint={face.name}>
        <Portrait id={face.categoryId} />
      </span>
    ) : null;
  };
  const card = privateLook
    ? icon('special-charizard')
    : icon(a.cardCategory ?? a.ability);
  const skill =
    a.ability && a.ability !== a.cardCategory ? icon(a.ability) : null;
  const coin = entry.text.includes('硬币为')
    ? entry.text.split('硬币为')[1]?.replace('。', '')
    : undefined;
  const detail = () => {
    switch (a.verb) {
      case 'initial-flip':
        return (
          <>
            翻开{position}
            {card}
          </>
        );
      case 'draw':
        return (
          <>
            {a.source === 'deck' ? '从牌库摸到' : '拿起弃牌'}
            {card}
            {coin && <b className="pk-address">{coin}面</b>}
          </>
        );
      case 'replace':
        return (
          <>
            {skill}
            {card}换到{position}
          </>
        );
      case 'zapdos-pass':
        return (
          <>
            {skill}
            {card}换到{position}，接力
          </>
        );
      case 'mew-target':
        return (
          <>
            {card}换走{target && seat(target.seat)}
            {position}
          </>
        );
      case 'rocket-refill':
        return (
          <>
            {card}全桌换{position}
          </>
        );
      case 'swap':
        return (
          <>
            {card}交换{position}
          </>
        );
      case 'discard':
        return <>弃掉{card}</>;
      case 'peek':
        return <>{card}正在私看暗牌</>;
      case 'close-peek':
        return <>{card}收起暗牌</>;
      case 'decline':
        return <>不发动{card}的能力</>;
      default:
        return null;
    }
  };
  const action = detail();
  if (!action) return <>{text}</>;
  return (
    <span
      role="img"
      className="pk-event-action"
      aria-label={text}
      data-verb={a.verb}
    >
      {seat(a.actor)}
      {action}
    </span>
  );
}
