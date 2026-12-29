import { FieldGuide } from './FieldGuide';
import { useEffect, useState } from 'react';
import {
  PlayModeBadge,
  RulebookIcon,
  type GameClient,
} from '@tablemax/web-host';
import type { RoomSession } from '../session/useRoomSession';
import { BoxOverlayPanel } from './BoxOverlayPanel';
import { Settings } from './Settings';
import { RoomManagement, RoomManagementControl } from './RoomManagement';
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
  const { view } = session;
  const lifecycle = table.lifecycleLabel
    ? { lifecycleLabel: table.lifecycleLabel }
    : {};
  return (
    <Settings
      session={session}
      gameClient={client}
      table={{
        close,
        tools: (
          <>
            <button
              type="button"
              className="table-rules"
              aria-label="规则"
              title="规则"
              aria-haspopup="dialog"
              onClick={() => read(true)}
            >
              <RulebookIcon />
              <span>规则</span>
            </button>
            <RoomManagementControl session={session} showLabel {...lifecycle} />
            {session.canControl && !session.isHost && (
              <RoomManagement
                session={session}
                display="actions"
                compact
                {...lifecycle}
              />
            )}
            {reading && <TableGuide table={table} close={() => read(false)} />}
          </>
        ),
        actions: (
          <>
            <PlayModeBadge mode={view?.playMode} />
            <SessionFeedback session={session} mode="messages" />
          </>
        ),
      }}
    />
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
        <FieldGuide pages={guide} theme={table.theme ?? ''} />
      ) : (
        <p role="status">正在加载规则…</p>
      )}
    </BoxOverlayPanel>
  );
}
