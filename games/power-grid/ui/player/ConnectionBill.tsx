import { useState, useSyncExternalStore } from 'react';
import { OverlayPanel } from '@tablemax/web-host';
import { getCity } from '../../data/germany';
import type { CityOption } from '../../types';
import { GridDiagram } from '../GridOverview';
import { connectionBreakdown } from './connection-breakdown';

const chartMedia = '(min-width: 1800px) and (min-height: 1200px)';
function watchChartSpace(refresh: () => void) {
  const query = window.matchMedia(chartMedia);
  query.addEventListener('change', refresh);
  return () => query.removeEventListener('change', refresh);
}

export function ConnectionBill({
  option,
  city,
  locked,
}: {
  option?: CityOption | undefined;
  city: string;
  locked: boolean;
}) {
  const chartSpace = useSyncExternalStore(
    watchChartSpace,
    () => window.matchMedia(chartMedia).matches,
    () => false,
  );
  const [show, setShow] = useState(false);
  const [emphasis, setEmphasis] = useState<number>();
  const destination = getCity(city).name;
  if (!option || option.path.length < 2)
    return (
      <>
        <span>{option ? '首座城市' : '查看城市'}</span>
        <strong>{destination}</strong>
      </>
    );
  const segments = connectionBreakdown(option);
  const start = getCity(option.path[0]!).name;
  return (
    <>
      <button
        type="button"
        className="pg-route-open"
        aria-haspopup="dialog"
        aria-label={`查看${destination}的连接费明细，${option.path.length - 1} 段，${option.connectionCost} 电币`}
        onClick={() => {
          setEmphasis(undefined);
          setShow(true);
        }}
        disabled={locked}
      >
        {chartSpace && segments && (
          <GridDiagram destination={city} route={option.path} />
        )}
        <strong>
          <bdi>{start}</bdi>
          {option.path.length > 2 ? (
            <>
              {' '}
              · <bdi>{option.path.length - 1} 段</bdi>
            </>
          ) : null}
          {' → '}
          <bdi>{destination}</bdi>
        </strong>
        <svg className="pg-route-icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M4 6h10M4 12h7M4 18h7m5-10 4 4-4 4" />
        </svg>
      </button>
      {show && (
        <OverlayPanel
          className="pg-connection-bill"
          title={`${destination} · 建设报价`}
          close={() => setShow(false)}
        >
          <div className="pg-bill-body" data-map-selection-preserve>
            <div className="pg-bill-context">
              {segments && (
                <GridDiagram
                  destination={city}
                  route={option.path}
                  segment={emphasis}
                />
              )}
              <div className="pg-bill-at">
                <span>起点</span>
                <bdi>{start}</bdi>
                <span>建房</span>
                <bdi>{destination}</bdi>
                <p>沿途不占城位，线路仍可共用。</p>
              </div>
            </div>
            {segments ? (
              <ol className="pg-bill-segments" aria-label="分段连接费">
                {segments.map(({ from, to, cost }, index) => (
                  <li key={from + ':' + to} data-segment-cost={cost}>
                    <button
                      type="button"
                      aria-pressed={emphasis === index}
                      onClick={() =>
                        setEmphasis((current) =>
                          current === index ? undefined : index,
                        )
                      }
                      aria-label={`在图上标出${getCity(from).name}到${getCity(to).name}，${cost}电币`}
                    >
                      <span>
                        <bdi>{getCity(from).name}</bdi>{' '}
                        <i aria-hidden="true">→</i>{' '}
                        <bdi>{getCity(to).name}</bdi>
                      </span>
                      <b>{cost} 电币</b>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p>暂时无法核对各段费用，以本次报价为准。</p>
            )}
          </div>
          <dl className="pg-bill-total" data-map-selection-preserve>
            <div>
              <dt>连接费</dt>
              <dd>{option.connectionCost} 电币</dd>
            </div>
            <div>
              <dt>城位费</dt>
              <dd>{option.buildingCost} 电币</dd>
            </div>
            <div>
              <dt>建设总价</dt>
              <dd>{option.cost} 电币</dd>
            </div>
          </dl>
        </OverlayPanel>
      )}
    </>
  );
}
