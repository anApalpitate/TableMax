import { Miniature } from '@tablemax/web-host';
import { engrave } from '../assets';
export class Kiln extends Miniature.Kiln {
  constructor(canvas: HTMLCanvasElement) {
    super(canvas, engrave());
  }
}
export class Diorama extends Miniature.Diorama {
  constructor(lens: Miniature.Lens, surface: number) {
    super(lens, surface, true);
  }
}
