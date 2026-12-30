import { ROOM_ID_PATTERN } from '../engine/pokerStateMachine';

const ROOM_CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidRoomCode(raw: string): boolean {
  return ROOM_ID_PATTERN.test(normalizeRoomCode(raw));
}

/** 仅用于输入框过滤：大写字母和数字，最多 4 位 */
export function sanitizeRoomCodeInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}
