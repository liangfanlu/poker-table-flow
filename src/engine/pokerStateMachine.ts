export type PlayerStatus = 'ACTIVE' | 'FOLDED' | 'ALL_IN' | 'SITTING_OUT';

export type Phase =
  | 'WAITING'
  | 'PREFLOP'
  | 'FLOP'
  | 'TURN'
  | 'RIVER'
  | 'SHOWDOWN';

export type Position = 'BTN' | 'SB' | 'BB' | 'UTG';

export type ActionType = 'CHECK_CALL' | 'RAISE' | 'ALL_IN' | 'FOLD';

export interface Player {
  id: string;
  nickname: string;
  status: PlayerStatus;
  /** 手动暂离标记：设置或取消都在下一局生效 */
  sitOutNextHand: boolean;
  /** 牌局进行中入座的新玩家：本局旁观，下一局自动入座参与 */
  pendingJoin: boolean;
}

export interface RoomState {
  roomId: string;
  version: number;
  seatCount: number;
  /** 顺时针座位，每个元素为玩家 id 或空位 null */
  seats: Array<string | null>;
  players: Record<string, Player>;
  ownerId: string;
  blindText: string;
  phase: Phase;
  handNumber: number;
  /** 当前庄家所在座位；庄家离座后保留为下一局轮转锚点 */
  dealerIndex: number;
  dealerPlayerId: string | null;
  /** 首位入座者及其座位，用于第一局定庄 */
  firstSeatIndex: number | null;
  firstPlayerId: string | null;
  /** 本局位置分配，开局时固定；中途入座、暂离、移出均不重算本局 */
  positions: Record<string, Position[]>;
  actedPlayerIds: string[];
  currentActorId: string | null;
  /** 全下跑马：本轮已结束，等待房主点击「进入下一阶段」 */
  runoutPending: boolean;
  winnerId: string | null;
  winnerMessage: string | null;
}

export interface CreateRoomInput {
  roomId: string;
  ownerId: string;
  ownerNickname: string;
  seatCount: number;
  blindText?: string;
  ownerSeat?: number;
}

export interface SeatPlayerInput {
  playerId: string;
  nickname: string;
  seatIndex: number;
}

export const DEFAULT_BLIND_TEXT = '1 / 2';
export const ROOM_ID_PATTERN = /^[A-Z0-9]{4}$/;
export const ACTIVE_PHASES: Phase[] = ['PREFLOP', 'FLOP', 'TURN', 'RIVER'];

export const PHASE_LABELS: Record<Phase, string> = {
  WAITING: '等待开局',
  PREFLOP: '翻牌前',
  FLOP: '翻牌圈',
  TURN: '转牌圈',
  RIVER: '河牌圈',
  SHOWDOWN: '摊牌结算',
};

const NEXT_PHASE: Partial<Record<Phase, Phase>> = {
  PREFLOP: 'FLOP',
  FLOP: 'TURN',
  TURN: 'RIVER',
  RIVER: 'SHOWDOWN',
};

export type PokerRuleErrorCode =
  | 'INVALID_ROOM_ID'
  | 'INVALID_SEAT_COUNT'
  | 'INVALID_SEAT'
  | 'INVALID_NICKNAME'
  | 'NOT_SEATED'
  | 'ALREADY_SEATED'
  | 'SEAT_TAKEN'
  | 'ROOM_FULL'
  | 'NOT_OWNER'
  | 'NOT_ALLOWED'
  | 'CANNOT_REMOVE_OWNER'
  | 'CANNOT_TRANSFER_TO_SELF'
  | 'INVALID_PHASE'
  | 'INVALID_ACTION'
  | 'NOT_YOUR_TURN'
  | 'RUNOUT_PENDING'
  | 'NO_RUNOUT'
  | 'NOT_ENOUGH_PLAYERS';

export class PokerRuleError extends Error {
  readonly code: PokerRuleErrorCode;

  constructor(code: PokerRuleErrorCode, message: string) {
    super(message);
    this.name = 'PokerRuleError';
    this.code = code;
  }
}

function assertValidNickname(nickname: string): string {
  const value = nickname.trim();
  if (!value) {
    throw new PokerRuleError('INVALID_NICKNAME', '昵称不能为空');
  }
  return value;
}

function bump(state: RoomState, patch: Partial<RoomState>): RoomState {
  return { ...state, ...patch, version: state.version + 1 };
}

function seatOf(state: RoomState, playerId: string): number {
  return state.seats.indexOf(playerId);
}

function idsByStatus(state: RoomState, statuses: PlayerStatus[]): string[] {
  const result: string[] = [];
  for (const id of state.seats) {
    if (!id) continue;
    const player = state.players[id];
    if (player && statuses.includes(player.status)) result.push(id);
  }
  return result;
}

function activeIds(state: RoomState): string[] {
  return idsByStatus(state, ['ACTIVE']);
}

function nonFoldedIds(state: RoomState): string[] {
  return idsByStatus(state, ['ACTIVE', 'ALL_IN']);
}

/** 顺时针找到 afterSeat 之后的第一个 ACTIVE 玩家 */
function findNextActiveAfterSeat(state: RoomState, afterSeat: number): string | null {
  for (let step = 1; step <= state.seatCount; step += 1) {
    const seat = (afterSeat + step) % state.seatCount;
    const id = state.seats[seat];
    if (id && state.players[id]?.status === 'ACTIVE') return id;
  }
  return null;
}

/** 从 afterSeat 之后顺时针找下一位下一局可参与的玩家 */
function findNextEligibleAfterSeat(state: RoomState, afterSeat: number): number | null {
  for (let step = 1; step <= state.seatCount; step += 1) {
    const seat = (afterSeat + step) % state.seatCount;
    const id = state.seats[seat];
    if (id && !state.players[id].sitOutNextHand) return seat;
  }
  return null;
}

export function getSeatOfPlayer(state: RoomState, playerId: string): number {
  return seatOf(state, playerId);
}

export function getPlayerAtSeat(state: RoomState, seat: number): Player | null {
  const id = state.seats[seat];
  return id ? state.players[id] ?? null : null;
}

/** 下一局可参与的玩家（在座且未被设为暂离） */
export function getEligiblePlayers(state: RoomState): Player[] {
  const result: Player[] = [];
  for (const id of state.seats) {
    if (!id) continue;
    const player = state.players[id];
    if (player && !player.sitOutNextHand) result.push(player);
  }
  return result;
}

export function canStartNextHand(state: RoomState): boolean {
  return getEligiblePlayers(state).length >= 2;
}

export function createRoomState(input: CreateRoomInput): RoomState {
  const roomId = input.roomId.trim().toUpperCase();
  if (!ROOM_ID_PATTERN.test(roomId)) {
    throw new PokerRuleError('INVALID_ROOM_ID', '房间号必须是 4 位大写字母或数字');
  }
  if (!Number.isInteger(input.seatCount) || input.seatCount < 2 || input.seatCount > 10) {
    throw new PokerRuleError('INVALID_SEAT_COUNT', '桌位数必须是 2 到 10 的整数');
  }
  const seat = input.ownerSeat ?? 0;
  if (!Number.isInteger(seat) || seat < 0 || seat >= input.seatCount) {
    throw new PokerRuleError('INVALID_SEAT', '房主座位号不合法');
  }
  const nickname = assertValidNickname(input.ownerNickname);
  const blindText = input.blindText?.trim() ? input.blindText.trim() : DEFAULT_BLIND_TEXT;
  const seats: Array<string | null> = Array.from({ length: input.seatCount }, () => null);
  seats[seat] = input.ownerId;

  return {
    roomId,
    version: 1,
    seatCount: input.seatCount,
    seats,
    players: {
      [input.ownerId]: {
        id: input.ownerId,
        nickname,
        status: 'ACTIVE',
        sitOutNextHand: false,
        pendingJoin: false,
      },
    },
    ownerId: input.ownerId,
    blindText,
    phase: 'WAITING',
    handNumber: 0,
    dealerIndex: seat,
    dealerPlayerId: null,
    firstSeatIndex: seat,
    firstPlayerId: input.ownerId,
    positions: {},
    actedPlayerIds: [],
    currentActorId: null,
    runoutPending: false,
    winnerId: null,
    winnerMessage: null,
  };
}

/**
 * 新玩家入座。
 * - 等待开局时入座：立即成为可参与玩家。
 * - 牌局进行中（含摊牌结算）入座：本局旁观，下一局开局自动加入。
 */
export function seatPlayer(state: RoomState, input: SeatPlayerInput): RoomState {
  const nickname = assertValidNickname(input.nickname);
  if (!Number.isInteger(input.seatIndex) || input.seatIndex < 0 || input.seatIndex >= state.seatCount) {
    throw new PokerRuleError('INVALID_SEAT', '座位号不合法');
  }
  if (state.players[input.playerId]) {
    throw new PokerRuleError('ALREADY_SEATED', '该玩家已经在座');
  }
  if (state.seats.every((seat) => seat !== null)) {
    throw new PokerRuleError('ROOM_FULL', '房间已满，无法加入');
  }
  if (state.seats[input.seatIndex]) {
    throw new PokerRuleError('SEAT_TAKEN', '这个座位已经有人了');
  }

  const waiting = state.phase === 'WAITING';
  const seats = [...state.seats];
  seats[input.seatIndex] = input.playerId;
  const players: Record<string, Player> = {
    ...state.players,
    [input.playerId]: {
      id: input.playerId,
      nickname,
      status: waiting ? 'ACTIVE' : 'SITTING_OUT',
      sitOutNextHand: false,
      pendingJoin: !waiting,
    },
  };

  let firstSeatIndex = state.firstSeatIndex;
  let firstPlayerId = state.firstPlayerId;
  let dealerIndex = state.dealerIndex;
  if (firstSeatIndex === null || firstPlayerId === null) {
    firstSeatIndex = input.seatIndex;
    firstPlayerId = input.playerId;
    if (state.handNumber === 0) dealerIndex = input.seatIndex;
  }

  return bump(state, {
    seats,
    players,
    firstSeatIndex,
    firstPlayerId,
    dealerIndex,
  });
}

/** 房主调整座次：与相邻座位交换位置（direction: -1 上移，1 下移） */
export function movePlayerSeat(
  state: RoomState,
  actorId: string,
  playerId: string,
  direction: -1 | 1,
): RoomState {
  if (actorId !== state.ownerId) {
    throw new PokerRuleError('NOT_OWNER', '只有房主可以调整座次');
  }
  const from = seatOf(state, playerId);
  if (from < 0) throw new PokerRuleError('NOT_SEATED', '该玩家不在座位上');
  const to = (from + direction + state.seatCount) % state.seatCount;
  if (to === from) return state;

  const seats = [...state.seats];
  const other = seats[to];
  seats[from] = other;
  seats[to] = playerId;

  let dealerIndex = state.dealerIndex;
  if (state.dealerPlayerId) {
    if (state.dealerPlayerId === playerId) dealerIndex = to;
    else if (other === state.dealerPlayerId) dealerIndex = from;
  }

  return bump(state, { seats, dealerIndex });
}

/**
 * 设置或取消“暂离”。设置和归队都在下一局生效，不改变当前手牌。
 * 玩家本人或房主都可以操作。
 */
export function setSittingOut(
  state: RoomState,
  actorId: string,
  playerId: string,
  sitOut: boolean,
): RoomState {
  if (actorId !== state.ownerId && actorId !== playerId) {
    throw new PokerRuleError('NOT_ALLOWED', '只有房主或玩家本人可以设置暂离');
  }
  const seat = seatOf(state, playerId);
  const player = state.players[playerId];
  if (seat < 0 || !player) throw new PokerRuleError('NOT_SEATED', '该玩家不在座位上');
  if (player.sitOutNextHand === sitOut) return state;

  const waiting = state.phase === 'WAITING';
  const players: Record<string, Player> = {
    ...state.players,
    [playerId]: {
      ...player,
      sitOutNextHand: sitOut,
      status: waiting ? (sitOut ? 'SITTING_OUT' : 'ACTIVE') : player.status,
    },
  };
  return bump(state, { players });
}

function earlyWinState(state: RoomState, winnerId: string): RoomState {
  return {
    ...state,
    phase: 'SHOWDOWN',
    currentActorId: null,
    runoutPending: false,
    actedPlayerIds: [],
    winnerId,
    winnerMessage: `其余玩家均已弃牌，${state.players[winnerId].nickname} 获胜！`,
  };
}

/**
 * 一轮行动结束后的处理（state 已是本步版本，不再增加 version）。
 * - 只剩 1 位未弃牌：提前结束并弹获胜提示（正常应已提前拦截）。
 * - ACTIVE <= 1 且 ACTIVE + ALL_IN >= 2：进入全下跑马，等待房主亮牌。
 * - 否则自动进入下一阶段；翻牌后行动人从 BTN 顺时针第一位 ACTIVE 开始。
 */
function completeRound(state: RoomState): RoomState {
  const nonFolded = nonFoldedIds(state);
  if (nonFolded.length === 0) {
    return {
      ...state,
      phase: 'SHOWDOWN',
      currentActorId: null,
      runoutPending: false,
      actedPlayerIds: [],
    };
  }
  if (nonFolded.length === 1) {
    return earlyWinState(state, nonFolded[0]);
  }

  const active = activeIds(state);
  if (active.length <= 1) {
    return {
      ...state,
      currentActorId: null,
      runoutPending: true,
      actedPlayerIds: [],
    };
  }

  const nextPhase = NEXT_PHASE[state.phase];
  if (!nextPhase) return state;

  if (nextPhase === 'SHOWDOWN') {
    return {
      ...state,
      phase: 'SHOWDOWN',
      currentActorId: null,
      runoutPending: false,
      actedPlayerIds: [],
    };
  }

  return {
    ...state,
    phase: nextPhase,
    currentActorId: findNextActiveAfterSeat(state, state.dealerIndex),
    runoutPending: false,
    actedPlayerIds: [],
  };
}

export function act(state: RoomState, playerId: string, action: ActionType): RoomState {
  if (!ACTIVE_PHASES.includes(state.phase)) {
    throw new PokerRuleError('INVALID_PHASE', '当前阶段不能执行行动');
  }
  if (state.runoutPending) {
    throw new PokerRuleError('RUNOUT_PENDING', '全下跑马阶段不再请求行动');
  }
  if (!state.currentActorId) {
    throw new PokerRuleError('INVALID_ACTION', '当前没有行动人');
  }
  if (state.currentActorId !== playerId) {
    throw new PokerRuleError('NOT_YOUR_TURN', '还没有轮到该玩家行动');
  }
  const actor = state.players[playerId];
  const actorSeat = seatOf(state, playerId);
  if (!actor || actorSeat < 0 || actor.status !== 'ACTIVE') {
    throw new PokerRuleError('INVALID_ACTION', '当前行动人状态异常');
  }

  let players: Record<string, Player> = { ...state.players };
  let acted = [...state.actedPlayerIds];

  switch (action) {
    case 'CHECK_CALL':
      if (!acted.includes(playerId)) acted.push(playerId);
      break;
    case 'RAISE':
      acted = [playerId];
      break;
    case 'ALL_IN':
      players = {
        ...players,
        [playerId]: { ...actor, status: 'ALL_IN' },
      };
      acted = [];
      break;
    case 'FOLD':
      players = {
        ...players,
        [playerId]: { ...actor, status: 'FOLDED' },
      };
      acted = acted.filter((id) => id !== playerId);
      break;
    default:
      throw new PokerRuleError('INVALID_ACTION', '未知行动');
  }

  const base: RoomState = {
    ...state,
    version: state.version + 1,
    players,
    actedPlayerIds: acted,
    currentActorId: null,
  };

  const nonFolded = nonFoldedIds(base);
  if (nonFolded.length === 1) {
    return earlyWinState(base, nonFolded[0]);
  }

  const active = activeIds(base);
  const roundFinished =
    active.length === 0 || active.every((id) => base.actedPlayerIds.includes(id));

  if (roundFinished) {
    return completeRound(base);
  }

  const nextActor = findNextActiveAfterSeat(base, actorSeat);
  if (!nextActor) return completeRound(base);
  return { ...base, currentActorId: nextActor };
}

/** 全下跑马阶段：房主点击「进入下一阶段（亮公共牌）」 */
export function advanceRunout(state: RoomState, actorId: string): RoomState {
  if (actorId !== state.ownerId) {
    throw new PokerRuleError('NOT_OWNER', '只有房主可以推进全下跑马');
  }
  if (!state.runoutPending || !ACTIVE_PHASES.includes(state.phase)) {
    throw new PokerRuleError('NO_RUNOUT', '当前不是全下跑马阶段');
  }
  const nextPhase = NEXT_PHASE[state.phase];
  if (!nextPhase) {
    throw new PokerRuleError('INVALID_PHASE', '没有下一阶段');
  }
  return {
    ...state,
    version: state.version + 1,
    phase: nextPhase,
    currentActorId: null,
    actedPlayerIds: [],
    runoutPending: nextPhase !== 'SHOWDOWN',
  };
}

/**
 * 开局 / 重新开始 / 下一局。
 * - 第一局：首位入座者坐庄（若其已不可参与，则从其座位顺时针顺延）。
 * - 之后每局：从当前庄家座位顺时针交给下一位可参与玩家。
 * - 手动取消暂离、或局中入座等待下一局的新玩家，都从这一局开始参与。
 * - 可参与玩家不足 2 人时抛出 NOT_ENOUGH_PLAYERS。
 */
export function startNextHand(state: RoomState, actorId: string): RoomState {
  if (actorId !== state.ownerId) {
    throw new PokerRuleError('NOT_OWNER', '只有房主可以开始牌局');
  }
  const eligibleIds = new Set(getEligiblePlayers(state).map((p) => p.id));
  if (eligibleIds.size < 2) {
    throw new PokerRuleError('NOT_ENOUGH_PLAYERS', '至少需要 2 名可参与玩家才能开始下一局');
  }

  let dealerSeat: number | null = null;
  if (state.handNumber === 0) {
    const firstId = state.firstPlayerId;
    const firstSeat = state.firstSeatIndex;
    if (firstId && eligibleIds.has(firstId) && seatOf(state, firstId) >= 0) {
      dealerSeat = seatOf(state, firstId);
    } else if (firstSeat !== null) {
      dealerSeat = findNextEligibleAfterSeat(state, firstSeat);
    } else {
      const firstEligible = state.seats.findIndex((id) => id !== null && eligibleIds.has(id));
      dealerSeat = firstEligible >= 0 ? firstEligible : null;
    }
  } else {
    dealerSeat = findNextEligibleAfterSeat(state, state.dealerIndex);
  }

  if (dealerSeat === null) {
    throw new PokerRuleError('NOT_ENOUGH_PLAYERS', '找不到可坐庄的玩家');
  }
  const dealerPlayerId = state.seats[dealerSeat];
  if (!dealerPlayerId || !eligibleIds.has(dealerPlayerId)) {
    throw new PokerRuleError('NOT_ENOUGH_PLAYERS', '找不到可坐庄的玩家');
  }

  const ordered: string[] = [];
  for (let step = 0; step < state.seatCount; step += 1) {
    const id = state.seats[(dealerSeat + step) % state.seatCount];
    if (id && eligibleIds.has(id)) ordered.push(id);
  }

  const positions: Record<string, Position[]> = {};
  positions[dealerPlayerId] = ['BTN'];

  let firstActorId: string;
  if (ordered.length === 2) {
    positions[dealerPlayerId] = ['BTN', 'SB'];
    positions[ordered[1]] = ['BB'];
    firstActorId = dealerPlayerId;
  } else {
    positions[ordered[1]] = ['SB'];
    positions[ordered[2]] = ['BB'];
    if (ordered.length === 3) {
      // 三人局：庄家位按顺时针推算同时是枪口位，两个徽章都显示
      positions[dealerPlayerId] = ['BTN', 'UTG'];
      firstActorId = dealerPlayerId;
    } else {
      positions[ordered[3]] = ['UTG'];
      firstActorId = ordered[3];
    }
  }

  const players: Record<string, Player> = {};
  for (const [id, player] of Object.entries(state.players)) {
    const seated = seatOf(state, id) >= 0;
    if (!seated) continue;
    const eligible = eligibleIds.has(id);
    players[id] = {
      ...player,
      status: eligible ? 'ACTIVE' : 'SITTING_OUT',
      pendingJoin: false,
    };
  }

  return {
    ...state,
    version: state.version + 1,
    players,
    phase: 'PREFLOP',
    handNumber: state.handNumber + 1,
    dealerIndex: dealerSeat,
    dealerPlayerId,
    positions,
    actedPlayerIds: [],
    currentActorId: firstActorId,
    runoutPending: false,
    winnerId: null,
    winnerMessage: null,
  };
}

/** 移除座位上的玩家并即时结算当前手牌（state 版本由本函数统一 +1） */
function removeSeatedPlayer(state: RoomState, playerId: string): RoomState {
  const seat = seatOf(state, playerId);
  if (seat < 0 || !state.players[playerId]) {
    throw new PokerRuleError('NOT_SEATED', '该玩家不在座位上');
  }
  const wasDealer = state.dealerPlayerId === playerId;
  const wasCurrentActor = state.currentActorId === playerId;

  const seats = [...state.seats];
  seats[seat] = null;
  const players: Record<string, Player> = { ...state.players };
  delete players[playerId];
  const positions: Record<string, Position[]> = { ...state.positions };
  delete positions[playerId];

  const base: RoomState = {
    ...state,
    version: state.version + 1,
    seats,
    players,
    positions,
    dealerPlayerId: wasDealer ? null : state.dealerPlayerId,
    actedPlayerIds: state.actedPlayerIds.filter((id) => id !== playerId),
    currentActorId: wasCurrentActor ? null : state.currentActorId,
  };

  if (state.phase === 'WAITING' || state.phase === 'SHOWDOWN') {
    return base;
  }

  const nonFolded = nonFoldedIds(base);
  if (nonFolded.length === 0) {
    return {
      ...base,
      phase: 'SHOWDOWN',
      currentActorId: null,
      runoutPending: false,
      actedPlayerIds: [],
    };
  }
  if (nonFolded.length === 1) {
    return earlyWinState(base, nonFolded[0]);
  }

  const active = activeIds(base);
  if (base.runoutPending) {
    // 移除玩家不会让 ACTIVE 人数变多；维持跑马等待房主亮牌
    return { ...base, currentActorId: null, actedPlayerIds: [] };
  }
  if (active.length === 0) {
    return { ...base, currentActorId: null, runoutPending: true, actedPlayerIds: [] };
  }

  const allActiveActed = active.every((id) => base.actedPlayerIds.includes(id));
  if (allActiveActed) {
    return completeRound(base);
  }

  let nextActor = base.currentActorId;
  if (!nextActor || base.players[nextActor]?.status !== 'ACTIVE') {
    nextActor = findNextActiveAfterSeat(base, seat);
  }
  if (!nextActor) return completeRound(base);
  return { ...base, currentActorId: nextActor };
}

/** 房主将玩家移出座位：立即移除并跳过后续行动 */
export function removePlayer(state: RoomState, actorId: string, playerId: string): RoomState {
  if (actorId !== state.ownerId) {
    throw new PokerRuleError('NOT_OWNER', '只有房主可以移出玩家');
  }
  if (playerId === state.ownerId) {
    throw new PokerRuleError('CANNOT_REMOVE_OWNER', '房主不能移出自己，请使用退出房间');
  }
  return removeSeatedPlayer(state, playerId);
}

/** 房主手动转移房主；暂离玩家不能接任 */
export function transferOwner(state: RoomState, actorId: string, targetId: string): RoomState {
  if (actorId !== state.ownerId) {
    throw new PokerRuleError('NOT_OWNER', '只有房主可以转移房主');
  }
  if (targetId === state.ownerId) {
    throw new PokerRuleError('CANNOT_TRANSFER_TO_SELF', '不能转移给自己');
  }
  const target = state.players[targetId];
  if (!target || seatOf(state, targetId) < 0) {
    throw new PokerRuleError('NOT_SEATED', '目标玩家不在座位上');
  }
  if (target.status === 'SITTING_OUT') {
    throw new PokerRuleError('NOT_ALLOWED', '暂离玩家不能接任房主');
  }
  return bump(state, { ownerId: targetId });
}

/**
 * 主动退出房间。
 * - 非房主：直接移除并即时结算当前手牌。
 * - 房主：房主转给原座位顺时针下一位仍在座且非暂离的玩家；
 *   找不到接任者时返回 null，调用方应解散并删除房间。
 */
export function leaveRoom(state: RoomState, playerId: string): RoomState | null {
  const seat = seatOf(state, playerId);
  if (seat < 0 || !state.players[playerId]) {
    throw new PokerRuleError('NOT_SEATED', '该玩家不在座位上');
  }
  if (playerId !== state.ownerId) {
    return removeSeatedPlayer(state, playerId);
  }

  let successorId: string | null = null;
  for (let step = 1; step < state.seatCount; step += 1) {
    const candidateSeat = (seat + step) % state.seatCount;
    const candidateId = state.seats[candidateSeat];
    if (!candidateId) continue;
    const candidate = state.players[candidateId];
    if (candidate && candidate.status !== 'SITTING_OUT') {
      successorId = candidateId;
      break;
    }
  }
  if (!successorId) return null;

  const next = removeSeatedPlayer(state, playerId);
  if (seatOf(next, successorId) < 0) return null;
  return { ...next, ownerId: successorId };
}

export function getPhaseBanner(state: RoomState): string {
  switch (state.phase) {
    case 'WAITING':
      return state.handNumber === 0
        ? '等待开局 · 房主点击「开始牌局」'
        : '等待下一局';
    case 'PREFLOP': {
      const sb = Object.entries(state.positions).find(([, list]) => list.includes('SB'))?.[0];
      const bb = Object.entries(state.positions).find(([, list]) => list.includes('BB'))?.[0];
      const sbName = sb ? state.players[sb]?.nickname ?? '—' : '—';
      const bbName = bb ? state.players[bb]?.nickname ?? '—' : '—';
      return `请 SB(${sbName}) 下小盲、BB(${bbName}) 下大盲，每人发 2 张底牌`;
    }
    case 'FLOP':
      return '请销 1 张牌，亮出 3 张公共牌';
    case 'TURN':
      return '请销 1 张牌，亮出第 4 张公共牌';
    case 'RIVER':
      return '请销 1 张牌，亮出第 5 张公共牌';
    case 'SHOWDOWN':
      return '请剩余未弃牌玩家亮牌比大小，房主点击「下一局」自动轮转庄家';
    default:
      return '';
  }
}

export function getPlayerPositions(state: RoomState, playerId: string): Position[] {
  return state.positions[playerId] ?? [];
}

/** 距离当前行动人之后，仍在座的 ACTIVE 玩家数量（不含行动人），用于提示 */
export function getPlayersAfterActor(state: RoomState): string[] {
  if (!state.currentActorId) return [];
  const seat = seatOf(state, state.currentActorId);
  if (seat < 0) return [];
  const result: string[] = [];
  for (let step = 1; step < state.seatCount; step += 1) {
    const id = state.seats[(seat + step) % state.seatCount];
    if (id && state.players[id]?.status === 'ACTIVE') result.push(id);
  }
  return result;
}
