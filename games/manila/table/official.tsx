import type { TableProps } from '@tablemax/web-host';
import pack from '../../../assets/games/manila/table.pck?url';
import Manila from './index';
import { useSavedSound } from './savedSound';

export default function OfficialHarbor(props: TableProps) {
  useSavedSound(props);
  const harbor = props.light
    ? undefined
    : (props.resourceUrl?.('manila/table.pck') ?? pack);
  return <Manila {...props} pack={harbor} pilotAudio={false} />;
}
