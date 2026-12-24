import { useState } from 'react';
import { OverlayPanel } from '@tablemax/web-host';
import { getCity } from '../../data/germany';
import type { CityOption } from '../../types';
import { connectionBreakdown } from './connection-breakdown';

export function ConnectionBill({
  option,
  city,
  locked,
}: {
  option?: CityOption | undefined;
  city: string;
  locked: boolean;
}) {
  const [show, setShow] = useState(false);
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
        onClick={() => setShow(true)}
        disabled={locked}
      >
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
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M4 6h10M4 12h7M4 18h7m5-10 4 4-4 4" />
        </svg>
      </button>
      {show && (
        <OverlayPanel
          className="pg-connection-bill"
          title={`${destination} · 建设报价`}
          close={() => setShow(false)}
        >
          <p>
            只在{destination}
            建房。线路用于计算连接费，沿途城市不占位，线路仍可共用。
          </p>
          {segments ? (
            <ol className="pg-bill-segments" aria-label="分段连接费">
              {segments.map(({ from, to, cost }) => (
                <li key={from + ':' + to} data-segment-cost={cost}>
                  <span>
                    <bdi>{getCity(from).name}</bdi> <i aria-hidden="true">→</i>{' '}
                    <bdi>{getCity(to).name}</bdi>
                  </span>
                  <b>{cost} 电币</b>
                </li>
              ))}
            </ol>
          ) : (
            <p>暂时无法核对各段费用，以本次报价为准。</p>
          )}
          <dl className="pg-bill-total">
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
