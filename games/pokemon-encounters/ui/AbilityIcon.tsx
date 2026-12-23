import mandatoryMark from '../../../assets/games/pokemon-encounters/icons/ability-mandatory.svg';
import optionalMark from '../../../assets/games/pokemon-encounters/icons/ability-optional.svg';
import type { AbilityMarkKind } from './ability-mark';

const icons = {
  mandatory: mandatoryMark,
  optional: optionalMark,
};

export function AbilityIcon({ kind }: { kind: AbilityMarkKind }) {
  return (
    <img
      className="ability-mark-icon"
      src={icons[kind]}
      alt=""
      draggable={false}
    />
  );
}
