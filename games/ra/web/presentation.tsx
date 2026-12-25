import {
  useEffect,
  useLayoutEffect,
  useRef,
  useId,
  useState,
  type ReactNode,
} from 'react';
import {
  observeSceneMotion,
  sceneLanding,
  SettingHelp,
  type GameHost,
  type GameSetupSettingsProps,
} from '@tablemax/web-host';
import type { RaView } from '../rules';
import { tile } from '../rules/data';
import type { Scene } from '../rules/state';
import { SunDisk, TileFace } from './art';
import { RaEntrance } from './entrance';
import { exchangeFor } from './exchange';
import { liveRaFeedback } from './feedback';
import {
  scoringStep,
  totalStep,
  scoreCategories,
  type SettlementTable,
} from './settlement';
import { RaScoreSound } from './score-motion';
import './presentation.css';

export function RaSetupSettings({
  value,
  disabled,
  onChange,
}: GameSetupSettingsProps) {
  const labelId = useId();
  const enabled = !!(
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    value.publicScoring === true
  );
  return (
    <div className="display-settings-choice ra-scoring-setting">
      <SettingHelp
        id={labelId}
        label="公开计分"
        hint="开启后，全桌可看到各席累计分与时代分项。开局后锁定。"
      />
      <button
        type="button"
        className="secondary"
        role="switch"
        aria-checked={enabled}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={() => onChange({ publicScoring: !enabled })}
      >
        <span
          className={`settings-switch${enabled ? ' settings-switch--on' : ''}`}
          aria-hidden="true"
        />
        {enabled ? '已开启' : '已关闭'}
      </button>
    </div>
  );
}

type Frame = {
  scene: Scene;
  step: number;
  duration: number;
  game: RaView;
  key: string;
  reducedMotion: boolean;
  soundAtSave: boolean;
};
type Flight = {
  id?: string;
  disk?: number;
  move?: 'paid' | 'received';
  from: { x: number; y: number; width: number };
  to: { x: number; y: number };
};
const entranceDuration = 1333;
const reducedEntranceDuration = 500;

function buildFrames(
  game: RaView,
  receipt: string,
  reducedMotion: boolean,
  soundAtSave: boolean,
): Frame[] {
  const drawnRa = game.scenes.some(({ kind }) => kind === 'ra');
  return game.scenes.flatMap<Frame>((scene, index) => {
    // A drawn Ra already introduces the auction it opens in this receipt.
    if (scene.kind === 'auction' && drawnRa) return [];
    const frame = (step: number, duration: number) => ({
      scene,
      step,
      duration,
      game,
      reducedMotion,
      soundAtSave,
      key: `${receipt}:${index}:${step}`,
    });
    const intro = frame(
      -1,
      reducedMotion ? reducedEntranceDuration : entranceDuration,
    );
    if (scene.kind !== 'settlement') return [intro];
    return [
      intro,
      ...Array.from({ length: scene.epoch === 3 ? 7 : 5 }, (_, step) =>
        frame(step, 583),
      ),
      frame(totalStep, 833),
    ];
  });
}

function flightsFor({ scene, game }: Frame, layer: HTMLElement): Flight[] {
  if (scene.kind !== 'won' && scene.kind !== 'god') return [];
  const centerOf = (el: Element | null | undefined) => sceneLanding(layer, el);
  const card = Array.from(
    document.querySelectorAll<HTMLElement>('[data-ra-seat]'),
  ).find((item) => item.dataset.raSeat === scene.seat);
  const to =
    centerOf(card?.querySelector('.ra-seat-holdings')) ?? centerOf(card);
  const slots = document.querySelectorAll('.ra-lot > li');
  const boards =
    scene.kind === 'won' ? scene.tiles : [{ id: scene.id, slot: scene.slot }];
  const flights: Flight[] = boards.flatMap(({ id, slot }) => {
    const from = centerOf(slots[slot]);
    return from && to ? [{ id, from, to }] : [];
  });
  // A spent god leaves play. Its emblem is shown by RaEntrance, but only
  // the acquired tile travels. The vacated lot must remain empty.
  if (scene.kind === 'won') {
    const exchange = exchangeFor(scene, game.lastAuction);
    const center = centerOf(document.querySelector('.ra-central-disk .ra-sun'));
    const row = card?.querySelector('.ra-seat-summary-disks');
    const seat = centerOf(
      row?.querySelector('[data-spent]:last-child .ra-sun') ?? row,
    );
    if (center && seat && exchange) {
      flights.push(
        { disk: exchange.paid, move: 'paid', from: seat, to: center },
        { disk: exchange.received, move: 'received', from: center, to: seat },
      );
    }
  }
  return flights;
}

export function RaPresentation({
  session,
  game,
  audioEnabled,
  children,
}: {
  session: GameHost;
  game: RaView | null;
  audioEnabled: boolean;
  children: (table?: SettlementTable) => ReactNode;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const feedback = liveRaFeedback(session);
  const [active, setActive] = useState<{
    queue: Frame[];
    flights: Flight[];
  }>();
  const [queuedRevision, setQueuedRevision] = useState<number>();
  const revision = feedback?.revision;
  useEffect(() => {
    if (!feedback || !game?.scenes.length) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const receipt = `${feedback.instanceId}:${feedback.branch}:${feedback.revision}`;
    const frames = buildFrames(
      game,
      receipt,
      reduced,
      audioEnabled && !document.hidden,
    );
    const background = document.hidden;
    const request = requestAnimationFrame(() => {
      setQueuedRevision(feedback.revision);
      if (background || document.hidden) return;
      setActive((current) =>
        current
          ? { ...current, queue: [...current.queue, ...frames] }
          : { queue: frames, flights: [] },
      );
    });
    return () => cancelAnimationFrame(request);
    // Start only from a new matching saved feedback revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision]);
  const frame = active?.queue[0];
  useLayoutEffect(() => {
    const element = layer.current;
    if (
      !element ||
      !frame ||
      frame.reducedMotion ||
      !['god', 'won'].includes(frame.scene.kind)
    )
      return;
    // Intersect with the previous paths. A disappeared endpoint cannot
    // introduce an old tile again when its scroll region becomes visible.
    let live: Set<string> | undefined;
    const targets = document.querySelectorAll(
      '.ra-central-disk,.ra-lot > li,[data-ra-seat]',
    );
    return observeSceneMotion(
      element,
      [...targets],
      () => {
        const flights = flightsFor(frame, element).filter(
          (f) => !live || live.has(f.id ?? f.move!),
        );
        live = new Set(flights.map((f) => f.id ?? f.move!));
        setActive((current) =>
          current?.queue[0] === frame ? { ...current, flights } : current,
        );
      },
      () =>
        setActive((current) =>
          current?.queue[0] === frame ? undefined : current,
        ),
    );
  }, [frame]);
  useEffect(() => {
    const stop = () => {
      if (document.hidden) setActive(undefined);
    };
    document.addEventListener('visibilitychange', stop);
    return () => document.removeEventListener('visibilitychange', stop);
  }, []);
  useEffect(() => {
    if (!frame) return;
    const timer = window.setTimeout(() => {
      setActive((current) => {
        if (current?.queue[0] !== frame) return current;
        const queue = current.queue.slice(1);
        const next = queue[0];
        if (!next) return undefined;
        return {
          queue,
          flights: [],
        };
      });
    }, frame.duration);
    return () => window.clearTimeout(timer);
  }, [frame]);
  const queued = active?.queue.find(({ scene }) => scene.kind === 'settlement');
  const pending =
    revision !== undefined && queuedRevision !== revision
      ? game?.scenes.find((scene) => scene.kind === 'settlement')
      : undefined;
  const table: SettlementTable | undefined =
    queued?.scene.kind === 'settlement'
      ? { ...queued, scene: queued.scene }
      : pending && game
        ? {
            scene: pending,
            game,
            step: -1,
            key: String(revision),
          }
        : undefined;
  const curtain = table && <span className="ra-settlement-pending" hidden />;
  if (!active || !frame)
    return (
      <>
        {curtain}
        {children(table)}
      </>
    );
  const { scene, step, duration } = frame;
  const category = scoreCategories[step];
  const settlement = scene.kind === 'settlement';
  const scoreStep = settlement ? scoringStep(step) : undefined;
  return (
    <>
      {curtain}
      {children(table)}
      <div
        ref={layer}
        className="ra-scene"
        key={frame.key}
        data-scene={scene.kind}
        data-beat={step === -1 ? 'entrance' : 'scoring'}
        data-reduced={frame.reducedMotion || undefined}
        data-disaster={
          scene.kind === 'disaster' ? tile(scene.id).face : undefined
        }
        style={{ '--scene-time': duration + 'ms' } as React.CSSProperties}
        aria-hidden="true"
      >
        {step === -1 && (
          <RaEntrance
            scene={scene}
            exchange={exchangeFor(scene, frame.game.lastAuction)}
            winner={
              scene.kind === 'won'
                ? session.view?.seats.find((s) => s.id === scene.seat)?.name
                : undefined
            }
            soundKey={frame.key}
            reducedMotion={frame.reducedMotion}
            audioEnabled={audioEnabled && frame.soundAtSave}
          />
        )}
        {active.flights.map(({ id, disk, move, from, to }, i) => (
          <div
            key={id ?? move}
            data-move={move}
            className="ra-scene-flight"
            style={
              {
                left: from.x,
                top: from.y,
                '--dx': to.x - from.x + 'px',
                '--dy': to.y - from.y + 'px',
                '--flight-size': Math.min(move ? 68 : 101, from.width) + 'px',
                '--flight-delay': Math.min(i, 8) * 17 + 'ms',
              } as React.CSSProperties
            }
          >
            {id ? (
              <TileFace tile={tile(id)} decorative />
            ) : move === 'received' ? (
              <span className="ra-flight-turn">
                <SunDisk value={disk!} />
                <SunDisk />
              </span>
            ) : (
              <SunDisk value={disk!} />
            )}
          </div>
        ))}
        {settlement && step !== -1 && (
          <div className="ra-scene-caption">
            <span>第 {scene.epoch} 时代</span>
            <strong>{category?.[1] ?? '总分结算'}</strong>
          </div>
        )}
        {scoreStep && table && (
          <RaScoreSound
            table={table}
            category={scoreStep}
            enabled={audioEnabled && frame.soundAtSave}
          />
        )}
        {scene.kind === 'disaster' &&
          scene.discarded.length > 0 &&
          !frame.reducedMotion && (
            <div className="ra-disaster-loss">
              {scene.discarded.map((id) => (
                <TileFace key={id} tile={tile(id)} decorative />
              ))}
            </div>
          )}
      </div>
      <button
        className="ra-skip-presentation secondary"
        type="button"
        onClick={() => setActive(undefined)}
      >
        跳过演出
      </button>
    </>
  );
}
