import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { fetchArt, art } from './assets';
import { Kiln } from './atelier/kiln';
import { port, type Stage } from './atelier/riverbank';
import { face, paid } from './domain';
import boat from '../../../assets/games/ra/table/sun-boat.webp?url';
import bag from '../../../assets/games/ra/table/tile-bag.webp?url';

export function Atelier({
  stage,
  onState,
  light,
}: {
  stage: Stage;
  onState: (state: 'waiting' | 'painted' | 'flat') => void;
  light: boolean;
}) {
  return light ? (
    <Plan stage={stage} />
  ) : (
    <Standard stage={stage} onState={onState} />
  );
}

function Standard({
  stage,
  onState,
}: {
  stage: Stage;
  onState: (state: 'waiting' | 'painted' | 'flat') => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [oven, keep] = useState<Kiln>();
  const [failed, fallback] = useState(false);
  useLayoutEffect(() => {
    const target = canvas.current;
    if (!target) return;
    onState('waiting');
    let disposed = false;
    let engine: Kiln | undefined;
    function flat() {
      if (disposed) return;
      engine?.close();
      engine = undefined;
      keep(undefined);
      fallback(true);
      onState('flat');
    }
    function lost(e: Event) {
      e.preventDefault();
      // The context has already gone away. Forget its objects and wait for
      // the browser to restore it or for the player to change quality.
      engine = undefined;
      flat();
    }
    async function start() {
      try {
        await fetchArt();
        if (disposed) return;
        engine?.close();
        engine = new Kiln(target!);
        fallback(false);
        keep(engine);
      } catch (e) {
        console.warn('太阳船转为简图', e);
        flat();
      }
    }
    target.addEventListener('webglcontextlost', lost);
    target.addEventListener('webglcontextrestored', start);
    void start();
    return () => {
      disposed = true;
      target.removeEventListener('webglcontextlost', lost);
      target.removeEventListener('webglcontextrestored', start);
      engine?.close();
    };
  }, [onState]);
  useLayoutEffect(() => {
    if (!oven) return;
    let frame = 0;
    let timeout = 0;
    let reported = false;
    let cached: ReturnType<typeof port> | undefined;
    function visibility() {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      if (!document.hidden) paint(performance.now());
    }
    function paint(now: number) {
      if (document.hidden) return;
      const active = !!stage.receipt && now - stage.receipt.at < 1160;
      try {
        if (!cached || active) cached = port(stage, now);
        oven!.frame(
          cached,
          stage.still ? 0 : now / 1000,
          active && !stage.still,
        );
      } catch (e) {
        console.warn('太阳船转为简图', e);
        oven!.close();
        fallback(true);
        keep(undefined);
        onState('flat');
        return;
      }
      if (!reported) {
        reported = true;
        onState('painted');
      }
      if (active) cached = undefined;
      if (!stage.still) {
        if (active) frame = requestAnimationFrame(paint);
        else
          timeout = window.setTimeout(() => {
            frame = requestAnimationFrame(paint);
          }, 63);
      }
    }
    paint(performance.now());
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
    };
  }, [stage, oven, onState]);
  return (
    <>
      <canvas ref={canvas} className="sun-canvas" aria-hidden="true" />
      {(failed || !oven) && <Plan stage={stage} />}
    </>
  );
}

/** Playable elevation drawing when a browser cannot supply a WebGL context. */
function Plan({ stage }: { stage: Stage }) {
  const { layout: l, table: t, plan, receipt } = stage;
  const swapping = !!receipt && plan.exchange;
  const { start, oldDisk: target, head } = plan;
  const change = (x: number, y: number, size: number, pay: boolean) => ({
    '--coin-x': (pay ? x - l.center.x : l.center.x - x) + 'px',
    '--coin-y': (pay ? y - l.center.y : l.center.y - y) + 'px',
    '--coin-scale': pay ? size / l.center.w : l.center.w / size,
    '--coin-bow': (pay ? -1 : 1) * l.scale * 0.68 + 'px',
  });
  const placard = (p: { x: number; y: number; w: number }, key: string) => {
    const number = Number(key);
    const style = { left: p.x, top: p.y, width: p.w };
    return key === 'back' ? (
      <span key={p.x + '-' + p.y} style={style}>
        ◆
      </span>
    ) : Number.isNaN(number) ? (
      <img
        key={p.x + '-' + p.y}
        style={style}
        src={key === 'bag' ? bag : art(key)}
        alt=""
      />
    ) : (
      <span
        key={p.x + '-' + p.y}
        className={
          swapping && p === l.center
            ? 'sun-inbound'
            : swapping && p === target
              ? 'sun-outbound'
              : undefined
        }
        style={
          {
            ...style,
            ...(swapping && p === l.center
              ? change(
                  start?.x ?? head[0],
                  start?.y ?? head[1],
                  start?.w ?? l.scale * 0.65,
                  true,
                )
              : swapping && p === target
                ? change(p.x, p.y, p.w, false)
                : {}),
          } as CSSProperties
        }
      >
        {number > 0 ? number : '◆'}
      </span>
    );
  };
  const sale = l.mode === 'sale' ? t.last : null;
  const epoch = l.mode === 'handover';
  const tiles = sale?.tiles ?? [];
  const selected =
    t.get(stage.selectedSeat) ??
    t.me ??
    t.get(t.game.winner) ??
    t.actor ??
    t.game.players[0];
  const restored = epoch && selected ? t.disks(selected) : [];
  return (
    <div className="sun-flat" aria-hidden="true">
      {sale ? (
        <>
          {placard(l.tribute[0]!, String(paid(sale)))}
          {placard(l.tribute[1]!, String(sale.received))}
          {tiles.map((id, i) => {
            const size = Math.min(
              l.trophy.w * 0.84,
              (l.w * 0.281) / Math.min(4, tiles.length),
            );
            const row = Math.min(4, tiles.length - 4 * Math.floor(i / 4));
            return placard(
              {
                x: l.trophy.x + ((i % 4) - (row - 1) / 2) * size,
                y:
                  l.tribute[0]!.y +
                  (tiles.length > 4 ? (i < 4 ? -0.54 : 0.54) * size : 0),
                w: size * 0.86,
              },
              face(id).face,
            );
          })}
        </>
      ) : epoch ? (
        restored.map((disk, i) => {
          const size = Math.min((l.w * 0.33) / restored.length, l.h * 0.137);
          return placard(
            {
              x: l.handover.x + (i - (restored.length - 1) / 2) * size,
              y: l.handover.y,
              w: size * 0.91,
            },
            disk === null ? 'back' : String(disk),
          );
        })
      ) : (
        <>
          {l.mode !== 'loss' && (
            <img
              className="sun-flat-boat"
              style={{
                left: l.w * 0.5,
                top: l.vesselY + l.scale * 0.74,
                width: Math.min(l.w * 0.88, 8 * l.scale),
              }}
              src={boat}
              alt=""
            />
          )}
          {l.mode === 'loss'
            ? l.losses.map((a) => placard(a.spot, a.item.face))
            : l.tiles.map((a, i) =>
                a.item ? (
                  placard(a, a.item.face)
                ) : (
                  <i
                    key={'berth-' + i}
                    style={{ left: a.x, top: a.y, width: a.w, height: a.h }}
                  />
                ),
              )}
          {placard(
            l.center,
            l.mode === 'loss'
              ? t.game.pending!.tile.face
              : String(t.game.center),
          )}
        </>
      )}
      {swapping && !target && (
        <span
          className="sun-outbound sun-outbound-short"
          style={
            {
              left: head[0],
              top: head[1],
              width: l.scale * 0.59,
              ...change(head[0], head[1], l.scale * 0.59, false),
            } as CSSProperties
          }
        >
          ◆
        </span>
      )}
      {l.seats.map((s) =>
        s.disks.map((p, i) => placard(p, String(t.disks(s.owner)[i] ?? 0))),
      )}
      {['watch', 'bid', 'turn'].includes(l.mode) &&
        l.coins.map((a, i) =>
          placard(a, String(t.me ? (t.disks(t.me)[i] ?? 0) : 0)),
        )}
      {l.mode === 'gift' && placard(l.shrine, 'god')}
      {l.mode === 'turn' && placard(l.call, 'ra')}
      {l.mode === 'turn' && placard(l.bag, 'bag')}
      {l.mode === 'turn' && l.hasGod && placard(l.god, 'god')}
    </div>
  );
}
