import type { RoomState } from '../engine/pokerStateMachine';

const ROOMS_KEY = 'poker_rooms_v1';
const IDENTITY_KEY = 'poker_identity_v1';
const MUTED_KEY = 'poker_muted_v1';

export interface Identity {
  roomId: string;
  playerId: string;
  nickname: string;
  /** false 表示已提交昵称但还没点空位入座；旧版本没有该字段时按已入座处理 */
  seated?: boolean;
}

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 存储写入失败（如无痕模式或空间不足）时保持当前内存中的会话
  }
}

export function readRooms(): Record<string, RoomState> {
  const rooms = readJson<Record<string, RoomState>>(ROOMS_KEY, {});
  return rooms && typeof rooms === 'object' ? rooms : {};
}

export function loadRoom(roomId: string): RoomState | null {
  const room = readRooms()[roomId];
  return room ?? null;
}

export function saveRoom(state: RoomState): void {
  const rooms = readRooms();
  rooms[state.roomId] = state;
  writeJson(ROOMS_KEY, rooms);
}

export function deleteRoom(roomId: string): void {
  if (!canUseStorage()) return;
  try {
    const rooms = readRooms();
    delete rooms[roomId];
    writeJson(ROOMS_KEY, rooms);
  } catch {
    // ignore
  }
}

export function readIdentity(): Identity | null {
  const value = readJson<Identity | null>(IDENTITY_KEY, null);
  if (
    value &&
    typeof value.roomId === 'string' &&
    typeof value.playerId === 'string' &&
    typeof value.nickname === 'string'
  ) {
    return value;
  }
  return null;
}

export function saveIdentity(identity: Identity): void {
  writeJson(IDENTITY_KEY, identity);
}

export function clearIdentity(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(IDENTITY_KEY);
  } catch {
    // ignore
  }
}

export function readMutedPreference(): boolean {
  if (!canUseStorage()) return false;
  try {
    return window.localStorage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

/** 生成一个当前浏览器内未被占用的 4 位房间号 */
export function createUniqueRoomCode(makeCode: () => string): string {
  const existing = readRooms();
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const code = makeCode();
    if (!existing[code]) return code;
  }
  throw new Error('房间号已用尽，请重试');
}
