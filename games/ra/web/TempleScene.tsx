import { TableScene } from '@tablemax/web-host';
import pack from '../../../assets/games/ra/table.pck?url';

export function TempleScene({
  epoch,
  player,
  compact,
}: {
  epoch: number;
  player: boolean;
  compact: boolean;
}) {
  return (
    <TableScene
      game="ra"
      pack={pack}
      compact={compact}
      describe={(root, viewport) => {
        const board = root.querySelector<HTMLElement>('.ra-board');
        if (!board) return null;
        const position = (node: Element) => {
          const box = node.getBoundingClientRect();
          return {
            x: box.left + box.width / 2 - viewport.left,
            y: box.top + box.height / 2 - viewport.top,
            w: box.width,
            h: box.height,
          };
        };
        const within = (el: Element, bounds: DOMRect) => {
          const b = el.getBoundingClientRect();
          return (
            b.width > 0 &&
            b.height > 0 &&
            b.left >= bounds.left - 1 &&
            b.right <= bounds.right + 1 &&
            b.top >= bounds.top - 1 &&
            b.bottom <= bounds.bottom + 1
          );
        };
        const rail = board.querySelector('.ra-lot')!;
        const wells = [...rail.children];
        const column = board.parentElement!.getBoundingClientRect();
        // The HTML row is horizontally scrollable on very short devices.
        // Use its painted wells when clipping would cut a model in half.
        const full =
          wells.length === 8 &&
          rail.scrollWidth <= rail.clientWidth + 1 &&
          (column.width === 0 || within(board, column));
        board.toggleAttribute('data-physical-board', full);
        const center = board.querySelector('.ra-central-disk .ra-sun');
        const shelf = position(board);
        const floor = Math.max(
          shelf.y + shelf.h / 2,
          ...[
            ...root.querySelectorAll(
              player ? '.ra-compact-auction' : '.ra-public-seats',
            ),
          ].map((el) => el.getBoundingClientRect().bottom - viewport.top),
        );
        return {
          epoch,
          floor,
          shelf,
          full,
          center: center && full ? position(center) : null,
          lots: full
            ? wells.map((el) => ({
                ...position(el),
                full: el.getAttribute('data-occupied') === 'true',
                target: !!el.querySelector('.ra-lot-target'),
              }))
            : [],
        };
      }}
    />
  );
}
