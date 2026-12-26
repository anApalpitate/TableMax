import { TableScene, tableGeometry } from '@tablemax/web-host';
import pack from '../../../assets/games/rummikub/table.pck?url';

export function RackScene({ compact }: { compact: boolean }) {
  return (
    <TableScene
      game="rummikub"
      pack={pack}
      compact={compact}
      still
      watch=".rk-table,.rk-rack-section,.rk-workspace-scroll,.rk-saved-workspace"
      describe={(root, viewport) => {
        const { face, collect, crop } = tableGeometry(root, viewport);
        const boards = collect('.rk-table', true).map(crop);
        const racks = collect('.rk-rack-section', true).map(crop);
        const groups = collect('.rk-table[data-physical] .rk-meld').map(
          (item) => ({
            ...face(item),
            fresh: item.hasAttribute('data-fresh'),
            incomplete: item.classList.contains('rk-meld--incomplete'),
          }),
        );
        const tiles = collect(
          '.rk-table[data-physical] .rk-meld[data-physical] .rk-tile, .rk-rack-section[data-physical] [data-own-rack] .rk-tile',
        ).map((tile) => ({
          ...face(tile),
          rack: !!tile.closest('[data-own-rack]'),
          selected: tile.getAttribute('aria-pressed') === 'true',
          moving: tile.classList.contains('rk-tile--dragging'),
        }));
        return { boards, racks, groups, tiles };
      }}
    />
  );
}
