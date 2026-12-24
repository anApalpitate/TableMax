import { useRaPlayback } from './use-ra-playback';
import { useRef } from 'react';
import { tile, tileNames } from '../rules/data';
import type { Scene } from '../rules/state';
import { SunDisk, TableArt, TileFace } from './art';
import { raSound } from './feedback';
import './entrance.css';

function entranceSound(scene: Scene) {
  if (scene.kind === 'ra') return 'arrival';
  if (scene.kind === 'auction') return 'open';
  if (scene.kind === 'settlement') return scene.epoch === 3 ? 'final' : 'epoch';
  return scene.kind;
}

const titles = {
  ra: '太阳神降临',
  auction: '开始拍卖',
  won: '成交',
  god: '神迹替换',
  disaster: '灾难',
  settlement: '时代结束',
};

export function RaEntrance({
  scene,
  exchange,
  winner,
  soundKey,
  reducedMotion,
  audioEnabled,
}: {
  scene: Scene;
  exchange?: { paid: number; received: number } | undefined;
  winner?: string | undefined;
  soundKey: string;
  reducedMotion: boolean;
  audioEnabled: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const cue = entranceSound(scene);
  const sound = raSound(cue);
  const disaster = scene.kind === 'disaster' ? tile(scene.id).face : undefined;

  useRaPlayback(
    audio,
    soundKey + ':' + cue,
    sound,
    audioEnabled,
    reducedMotion ? 0 : 383,
    cue === 'final' ? 0.55 : cue === 'won' ? 0.5 : 0.44,
  );

  return (
    <>
      <audio
        ref={audio}
        src={audioEnabled ? sound : undefined}
        preload="auto"
      />
      <div className="ra-entrance-veil" />
      <div className="ra-entrance-rays" />
      <div className="ra-entrance-emblem">
        <span className="ra-entrance-halo" />
        <span className="ra-entrance-shape" />
        <div className="ra-entrance-subject">
          {scene.kind === 'ra' && <TileFace tile={tile('ra-1')} decorative />}
          {scene.kind === 'auction' && (
            <TableArt piece="ra-statue" className="ra-entrance-art" />
          )}
          {scene.kind === 'won' &&
            (exchange ? (
              <div className="ra-entrance-exchange">
                <span>
                  <SunDisk value={exchange.paid} />
                  付出
                </span>
                <svg
                  viewBox="0 0 76 58"
                  className="ra-exchange-arrows"
                  aria-hidden="true"
                >
                  <path d="M5 22Q32-3 67 18M59 5l10 14-17 3" />
                  <path d="M71 35Q36 60 9 39M24 36 7 38l9 15" />
                </svg>
                <span>
                  <SunDisk value={exchange.received} />
                  <b className="ra-exchange-return">换回</b>
                  <small>本时代停用</small>
                </span>
              </div>
            ) : (
              <SunDisk value={scene.disk} />
            ))}
          {scene.kind === 'god' && (
            <TileFace tile={tile(scene.godId)} decorative />
          )}
          {scene.kind === 'disaster' && (
            <TileFace tile={tile(scene.id)} decorative />
          )}
          {scene.kind === 'settlement' && (
            <TableArt piece="sun-boat" className="ra-entrance-art" />
          )}
        </div>
      </div>
      <div className="ra-entrance-banner">
        <strong>
          {winner && exchange
            ? `${winner}赢标`
            : disaster
              ? tileNames[disaster]
              : titles[scene.kind]}
        </strong>
      </div>
      <div className="ra-entrance-sweep" />
    </>
  );
}
