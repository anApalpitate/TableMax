import { cardArt } from '../../../assets/games/pokemon-encounters/catalog';
import { Specimen } from './Pieces';
import { animals, points } from './field';
import { abilityDescriptions, abilityTiming } from './ability-descriptions';
import { Fragment, type CSSProperties } from 'react';
import './rule-cards.css';

type Power = keyof typeof abilityDescriptions;
export function CardName({ id }: { id: string }) {
  const card = animals.find((a) => a.categoryId === id)!;
  return (
    <span
      data-rule-object={'card:' + id}
      className="pk-nameplate"
      style={{ '--card-hue': cardArt(id).frame } as CSSProperties}
    >
      {card.name}
    </span>
  );
}
export function AbilityEntry({ id }: { id: Power }) {
  const card = animals.find((a) => a.categoryId === id)!;
  const value = card.value === null ? '可变分值' : points(card.value) + ' 分';
  return (
    <div className="pk-ability-row" data-power-id={id}>
      <button
        type="button"
        className="pk-reference"
        data-guide-image={id}
        aria-label={'放大' + card.name + '卡牌'}
        aria-haspopup="dialog"
      >
        <Specimen card={card} />
      </button>
      <div>
        <p>
          <CardName id={id} /> <em>{value}</em>{' '}
          <strong>{abilityTiming(card)}</strong>
        </p>
        <p>
          {abilityDescriptions[id].split(card.name).map((part, index) => (
            <Fragment key={index}>
              {index > 0 && <CardName id={id} />}
              {part}
            </Fragment>
          ))}
        </p>
      </div>
    </div>
  );
}
export const powerPictures = Object.fromEntries(
  animals
    .filter((card) => card.ability)
    .map((card) => [
      card.categoryId,
      {
        title: card.name,
        content: (
          <span className="pk-reference">
            <Specimen card={card} />
          </span>
        ),
      },
    ]),
);
