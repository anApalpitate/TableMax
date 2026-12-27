import type { PilotGame } from './contract';
import { randomId } from '../src/session/randomId';

export type Mode = 'play' | 'choice' | 'raise';
export type Table = {
  key: string;
  game: PilotGame;
  mode: Mode;
  joinUrl?: string;
};
export type Place = {
  ok: true;
  admin: boolean;
  addresses?: string[];
  games?: PilotGame[];
  table: Table | null;
};
export const desktop = location.pathname === '/host';

export function message(reason: string) {
  const map: Record<string, string> = {
    'room-full': '座位已满，请让电脑端在准备页腾出座位。',
    'invalid-name': '请输入昵称，最多 8 个汉字或 16 个半角字符。',
    'invalid-avatar': '这个头像暂时不可用，请换一个。',
    'avatar-in-use': '这个头像已被使用，请换一个。',
    'human-required': '先让一位真人入座，再添加电脑席位。',
    'human-first': '请让真人坐第一席，再开启这个局面。',
    'invalid-identity': '原座位已失效，请重新入座。',
    'joining-closed':
      '这桌已停止入座。请等本次试玩结束，或用原来的浏览器返回。',
    'not-ready': '请等人数齐备、真人都准备后再开局。',
    unauthorized: '这项操作需要由有权限的席位完成。',
    'stale-revision': '桌面刚有变化，请按新局面再选一次。',
    'not-actionable': '当前无法落子，请确认轮次或暂停状态。',
    'invalid-action': '此刻不能这样操作，请重新选择。',
    'invalid-checkpoint': '这个决定已经过期，请重新打开记录。',
    'save-or-action-failed': '操作未确认保存，桌面仍以上次保存为准。请重试。',
    unknown: '没有查到这次保存，已同步桌面。请核对后重新操作。',
    'table-changed': '电脑已更换试验桌，请重新进入。',
    'end-first': '请先在菜单里结束当前试玩。',
    busy: '另一台窗口正在操作，请稍后再试。',
    'invalid-selection': '这个网络地址已不可用，请刷新后重新选择。',
    'open-failed': '开桌失败。请检查数据目录和网络地址，原存档会保留。',
    'port-busy': '玩家端口正在使用，请先关闭之前的试验桌。',
    offline: '暂时连不上电脑，请确认试验桌仍在运行，且设备在同一网络。',
  };
  return map[reason] ?? '未完成这次操作，请核对桌面后重试。';
}

async function request<T>(route: string, body?: object) {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 14000);
  try {
    const response = await fetch((desktop ? '/control/' : '/api/') + route, {
      ...(body
        ? {
            method: 'POST',
            body: JSON.stringify(body),
            headers: { 'Content-Type': 'application/json' },
          }
        : {}),
      cache: 'no-store',
      signal: ctrl.signal,
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(message(data.reason));
    return data as T;
  } catch (error) {
    if (error instanceof Error && /[\u4e00-\u9fff]/.test(error.message))
      throw error;
    throw new Error(message('offline'), { cause: error });
  } finally {
    clearTimeout(timer);
  }
}

export const readPlace = () => request<Place>('info');
export const openTable = (game: PilotGame, mode: Mode, address: string) =>
  request<Place>('open', { game, mode, address });
export const leaveTable = (table: Table) =>
  request<Place>('leave', { key: table.key });
export const quit = () => request('quit', {});

const memory = new Map<string, string>();
export function readOwn(key: string) {
  try {
    return localStorage.getItem('pilot-v1.' + key) ?? memory.get(key) ?? '';
  } catch {
    return memory.get(key) ?? '';
  }
}
export function writeOwn(key: string, value: string) {
  memory.set(key, value);
  try {
    if (value) localStorage.setItem('pilot-v1.' + key, value);
    else localStorage.removeItem('pilot-v1.' + key);
  } catch {
    /* A private browsing session can still play until it closes. */
  }
}
export const seatKey = (table: Table) => table.game + '.' + table.mode;
export async function joinTable(table: Table, name: string, avatarId?: string) {
  const key = 'admission.' + seatKey(table);
  const candidate = JSON.stringify([name, avatarId]);
  let requestKey = randomId(32);
  const saved = readOwn(key);
  if (saved.endsWith(' ' + candidate) && /^[0-9a-f]{64} /.test(saved))
    requestKey = saved.slice(0, 64);
  writeOwn(key, requestKey + ' ' + candidate);
  const result = await request<{ token: string; duplicateName?: boolean }>(
    'join',
    {
      key: table.key,
      join: { name, ...(avatarId ? { avatarId } : {}), requestKey },
    },
  );
  writeOwn(seatKey(table), result.token);
  writeOwn(key, '');
  return result;
}
