import type { BotStrategy } from '@tablemax/game-sdk';
import type { UnoView } from '../types';
import { bot as heuristic } from './index';
import calibration from './qualified-search.json';
import { createUnoSearchStrategy } from './search-strategy';

if (calibration.samples !== 32)
  throw new Error('UNO qualified search requires the reviewed 32 hypotheses');
const qualified = createUnoSearchStrategy(
  calibration.calibration,
  calibration.calibrationDigest,
  calibration.samples,
);

export const bot: BotStrategy = {
  ...heuristic,
  version: '1.2.0',
  decide(input) {
    const view = input.view as UnoView;
    if (
      input.difficulty === 'juewu' &&
      input.model === undefined &&
      heuristic.model?.supportsMatch?.(view.seatOrder.length, view.setup)
    ) {
      return qualified.decide(input);
    }
    return heuristic.decide(input);
  },
};
