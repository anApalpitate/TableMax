import { useEffect, useState } from 'react';
import {
  DecisionCountdown,
  PlayModeBadge,
  RulebookIcon,
  SoundIcon,
  useSoundPreference,
  type GameClient,
} from '@tablemax/web-host';
import type { RoomSession } from '../session/useRoomSession';
import { BoxOverlayPanel } from './BoxOverlayPanel';
import { Settings } from './CountdownSettings';
import { RoomManagement, RoomManagementControl } from './RoomManagement';
import { ScreenLink } from './ScreenLink';
import { SessionFeedback } from './SessionFeedback';

type Table = NonNullable<GameClient['table']>;

export function TableMenu({
  session,
  client,
  table,
  close,
}: {
  session: RoomSession;
  client: GameClient;
  table: Table;
  close(): void;
}) {
  const [reading, read] = useState(false);
  const [sound, enable] = useSoundPreference();
  const { view } = session;
  const lifecycle = table.lifecycleLabel
    ? { lifecycleLabel: table.lifecycleLabel }
    : {};
  return (
    <BoxOverlayPanel
      title={view?.game?.name ?? '游戏菜单'}
      className="table-menu"
      navigation
      close={close}
    >
      <div className="table-menu-content">
        <div className="table-menu-tools">
          <ScreenLink className="button secondary" href={`/${session.role}`}>
            ‹ 返回盒子
          </ScreenLink>
          <button
            type="button"
            className="secondary"
            onClick={() => read(true)}
            aria-haspopup="dialog"
            title="规则"
          >
            <RulebookIcon />
            规则
          </button>
          <Settings session={session} gameClient={client} />
          <button
            type="button"
            className="secondary"
            aria-label={sound ? '关闭声音' : '开启声音'}
            title={sound ? '关闭声音' : '开启声音'}
            onClick={() => enable(!sound)}
          >
            <SoundIcon enabled={sound} />
          </button>
          <RoomManagementControl session={session} {...lifecycle} />
        </div>
        <div className="table-menu-state">
          <PlayModeBadge mode={view?.playMode} />
          <DecisionCountdown view={view} connected={session.connected} />
        </div>
        {session.canControl && !session.isHost && (
          <RoomManagement session={session} display="actions" {...lifecycle} />
        )}
        <SessionFeedback session={session} mode="messages" />
        {reading && <TableGuide table={table} close={() => read(false)} />}
      </div>
    </BoxOverlayPanel>
  );
}

function TableGuide({ table, close }: { table: Table; close(): void }) {
  const [guide, setGuide] = useState<
    Awaited<ReturnType<Table['guide']>>['default'] | null
  >();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    void table.guide().then(
      (module) => {
        if (active) setGuide(module.default);
      },
      () => {
        if (active) setGuide(null);
      },
    );
    return () => {
      active = false;
    };
  }, [table, attempt]);
  return (
    <BoxOverlayPanel
      title="图文规则"
      className="table-guide"
      iconBack
      close={close}
    >
      {guide === null ? (
        <button
          type="button"
          onClick={() => {
            setGuide(undefined);
            retry(attempt + 1);
          }}
        >
          重新加载规则
        </button>
      ) : guide ? (
        <article>
          {guide.map(([src, heading, text], index) => (
            <section key={index}>
              <img src={src} alt="" />
              <div>
                <h3>{heading}</h3>
                <p>{text}</p>
              </div>
            </section>
          ))}
        </article>
      ) : (
        <p role="status">正在加载规则…</p>
      )}
    </BoxOverlayPanel>
  );
}
