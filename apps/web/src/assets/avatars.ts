import { figureURL } from './figures';
import { AVATAR_PRESETS } from '@tablemax/protocol';

export function avatarFor(id: string, turn = 0) {
  if (/^custom-[0-9a-f]{64}$/.test(id)) return `/api/avatars/${id}`;
  return figureURL(id, turn);
}
export const avatarChoices = AVATAR_PRESETS.map((avatar) => ({
  ...avatar,
  get src() {
    return avatarFor(avatar.id);
  },
}));
