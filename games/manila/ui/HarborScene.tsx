import { TableScene } from '@tablemax/web-host';
import pack from '../../../assets/games/manila/table.pck?url';
import type { Action, ManilaView } from '../rules/view';
import { cargoNames, seatColors } from './labels';
import { CargoArt } from './pieces';
import './scene.css';

type HarborProps = {
  game: ManilaView;
  actions: Action[];
  draft: Action | null;
};
export function CargoExchange({
  game,
  actions,
  draft,
  select,
  locked,
}: HarborProps & { select(action: Action): void; locked: boolean }) {
  return (
    <div className="mn-exchange" aria-label="港口货栈">
      {game.cargos.map(({ id, payout }) => {
        const offer = actions.find(
          (a) => a.type === 'buy-share' && a.cargo === id,
        );
        const selected = draft?.type === 'buy-share' && draft.cargo === id;
        const content = (
          <>
            <strong>{cargoNames[id]}</strong>
            <span className="mn-exchange-model" data-commodity={id}>
              <CargoArt cargo={id} />
            </span>
            <span className="mn-exchange-prices">
              <b>
                {offer ? '买入' : '股价'}{' '}
                {offer ? Math.max(5, game.market[id]) : game.market[id]} ₱
              </b>
              <span>整船 {payout} ₱</span>
            </span>
          </>
        );
        return offer ? (
          <button
            type="button"
            key={id}
            className="mn-stand"
            disabled={locked}
            onClick={() => select(offer)}
            aria-pressed={selected}
            data-mn-stand={id}
            data-mn-primary-control
          >
            {content}
          </button>
        ) : (
          <div key={id} className="mn-stand" data-mn-stand={id}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

export function HarborScene({
  game,
  actions,
  draft,
  compact,
}: HarborProps & { compact: boolean }) {
  return (
    <TableScene
      game="manila"
      pack={pack}
      compact={compact}
      tracking={(root) => Boolean(root.querySelector('[data-voyaging="true"]'))}
      describe={(root, rect) => {
        const exchange = root.querySelector('.mn-exchange');
        if (exchange) {
          const goods = [
            ...exchange.querySelectorAll<HTMLElement>('[data-commodity]'),
          ];
          const top =
            (exchange.getBoundingClientRect().top - rect.top) / rect.height;
          return {
            top,
            fleet: [],
            goods: goods.map((el) => {
              const r = el.getBoundingClientRect();
              return {
                cargo: el.dataset.commodity,
                x: (r.x + r.width / 2 - rect.x) / rect.width,
                y: (r.y + r.height / 2 - rect.y) / rect.height,
                width: r.width / rect.width,
                height: r.height / rect.height,
                selected: el.closest('[aria-pressed=true]') !== null,
              };
            }),
          };
        }
        const lanes = [...root.querySelectorAll<HTMLElement>('.mn-lane')];
        if (lanes.length !== 3) return null;
        const top = Math.max(
          0,
          (lanes[0]!.getBoundingClientRect().top - rect.top) / rect.height,
        );
        return {
          top,
          fleet: lanes.flatMap((lane, i) => {
            const boat = lane.querySelector<HTMLElement>('.mn-boat');
            if (!boat) return [];
            const model = [
              ...boat.querySelectorAll<HTMLElement>('.mn-model'),
            ].find((el) => el.getClientRects().length);
            const area = (model ?? boat).getBoundingClientRect();
            const cargo = lane.dataset.mnCargo ?? '';
            const goods = game.cargos.find((item) => item.id === cargo);
            const posts = game.spaces.filter(
              (space) => space.kind === 'cargo' && space.cargo === cargo,
            );
            const selected =
              draft?.type === 'place' &&
              posts.some((post) => post.id === draft.space);
            return [
              {
                lane: i,
                cargo,
                x: (area.x + area.width / 2 - rect.x) / rect.width,
                y: (area.y + area.height / 2 - rect.y) / rect.height,
                length: area.width / rect.width,
                lost:
                  game.boats[i]?.plundered ||
                  game.boats[i]?.destination === 'shipyard',
                capacity: goods?.costs.length ?? 0,
                crew: (game.boats[i]?.crew ?? []).map((seat) =>
                  seatColors[game.seatOrder.indexOf(seat)]!.slice(1),
                ),
                selected,
                free: posts.some((post) =>
                  actions.some(
                    (a) => a.type === 'place' && a.space === post.id,
                  ),
                ),
              },
            ];
          }),
        };
      }}
    />
  );
}
