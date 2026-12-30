import { describe, expect, it } from 'vitest';
import {
  act,
  advanceRunout,
  canStartNextHand,
  createRoomState,
  getPhaseBanner,
  leaveRoom,
  movePlayerSeat,
  PokerRuleError,
  removePlayer,
  seatPlayer,
  setSittingOut,
  startNextHand,
  transferOwner,
  type ActionType,
  type RoomState,
} from './pokerStateMachine';

function makeRoom(options: {
  seatCount?: number;
  names?: string[];
  blindText?: string;
} = {}): RoomState {
  const { seatCount = 4, names = ['A', 'B', 'C', 'D'], blindText = '1 / 2' } = options;
  let state = createRoomState({
    roomId: 'AB12',
    ownerId: 'p1',
    ownerNickname: names[0],
    seatCount,
    blindText,
  });
  for (let i = 1; i < names.length; i += 1) {
    state = seatPlayer(state, {
      playerId: `p${i + 1}`,
      nickname: names[i],
      seatIndex: i,
    });
  }
  return state;
}

function startRoom(options: Parameters<typeof makeRoom>[0] = {}): RoomState {
  const room = makeRoom(options);
  return startNextHand(room, 'p1');
}

function sequence(state: RoomState, steps: Array<[string, ActionType]>): RoomState {
  return steps.reduce((current, [playerId, action]) => act(current, playerId, action), state);
}

function expectCode(fn: () => unknown, code: string): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(PokerRuleError);
    expect((error as PokerRuleError).code).toBe(code);
    return;
  }
  throw new Error(`Expected PokerRuleError with code ${code}`);
}

describe('房间创建与入座', () => {
  it('创建房间：校验房间号、桌位数，房主自动成为首位入座者', () => {
    const room = createRoomState({
      roomId: 'ab12',
      ownerId: 'owner',
      ownerNickname: ' 房主 ',
      seatCount: 4,
    });
    expect(room.roomId).toBe('AB12');
    expect(room.blindText).toBe('1 / 2');
    expect(room.ownerId).toBe('owner');
    expect(room.seats).toEqual(['owner', null, null, null]);
    expect(room.players.owner.nickname).toBe('房主');
    expect(room.phase).toBe('WAITING');
    expect(room.firstPlayerId).toBe('owner');
    expect(room.firstSeatIndex).toBe(0);
    expect(room.version).toBe(1);

    expectCode(
      () => createRoomState({ roomId: 'ABC', ownerId: 'x', ownerNickname: 'X', seatCount: 4 }),
      'INVALID_ROOM_ID',
    );
    expectCode(
      () => createRoomState({ roomId: 'AB12', ownerId: 'x', ownerNickname: 'X', seatCount: 11 }),
      'INVALID_SEAT_COUNT',
    );
    expectCode(
      () => createRoomState({ roomId: 'AB12', ownerId: 'x', ownerNickname: '   ', seatCount: 4 }),
      'INVALID_NICKNAME',
    );
  });

  it('建房时选定桌位数，满员后新玩家不能加入', () => {
    const room = makeRoom({ seatCount: 3, names: ['A', 'B', 'C'] });
    expect(room.seats).toHaveLength(3);
    expectCode(
      () => seatPlayer(room, { playerId: 'p9', nickname: '新人', seatIndex: 0 }),
      'ROOM_FULL',
    );
    expectCode(
      () => seatPlayer(room, { playerId: 'p9', nickname: '新人', seatIndex: 1 }),
      'ROOM_FULL',
    );
  });

  it('等待阶段新玩家点击空座位即可入座', () => {
    const room = makeRoom({ names: ['A', 'B'] });
    const next = seatPlayer(room, { playerId: 'p3', nickname: 'C', seatIndex: 2 });
    expect(next.seats[2]).toBe('p3');
    expect(next.players.p3.status).toBe('ACTIVE');
    expect(next.players.p3.pendingJoin).toBe(false);
    expect(next.version).toBe(room.version + 1);
    expect(room.seats[2]).toBeNull();
  });

  it('牌局进行中入座的新玩家本局旁观，下一局开局自动加入', () => {
    const room = makeRoom({ names: ['A', 'B', 'C'] });
    const started = startNextHand(room, 'p1');
    const joined = seatPlayer(started, { playerId: 'p4', nickname: 'D', seatIndex: 3 });
    expect(joined.players.p4.status).toBe('SITTING_OUT');
    expect(joined.players.p4.pendingJoin).toBe(true);
    expect(joined.positions.p4).toBeUndefined();
    expect(joined.currentActorId).toBe('p1');

    const nextHand = startNextHand(joined, 'p1');
    expect(nextHand.players.p4.status).toBe('ACTIVE');
    expect(nextHand.players.p4.pendingJoin).toBe(false);
    expect(nextHand.dealerPlayerId).toBe('p2');
    expect(nextHand.positions.p3).toEqual(['SB']);
    expect(nextHand.positions.p4).toEqual(['BB']);
    expect(nextHand.currentActorId).toBe('p1');
    expect(nextHand.positions.p1).toEqual(['UTG']);
  });
});

describe('四人局完整流程', () => {
  it('首位入座者坐庄，完成翻牌前到摊牌，下一局庄家自动轮转', () => {
    const room = makeRoom({ names: ['A', 'B', 'C', 'D'] });
    const before = JSON.stringify(room);
    const started = startNextHand(room, 'p1');
    expect(JSON.stringify(room)).toBe(before);

    expect(started.phase).toBe('PREFLOP');
    expect(started.handNumber).toBe(1);
    expect(started.dealerIndex).toBe(0);
    expect(started.dealerPlayerId).toBe('p1');
    expect(started.positions.p1).toEqual(['BTN']);
    expect(started.positions.p2).toEqual(['SB']);
    expect(started.positions.p3).toEqual(['BB']);
    expect(started.positions.p4).toEqual(['UTG']);
    expect(started.currentActorId).toBe('p4');
    expect(started.actedPlayerIds).toEqual([]);
    expect(getPhaseBanner(started)).toBe('请 SB(B) 下小盲、BB(C) 下大盲，每人发 2 张底牌');

    const flop = sequence(started, [
      ['p4', 'CHECK_CALL'],
      ['p1', 'CHECK_CALL'],
      ['p2', 'CHECK_CALL'],
      ['p3', 'CHECK_CALL'],
    ]);
    expect(flop.phase).toBe('FLOP');
    expect(flop.currentActorId).toBe('p2');
    expect(flop.actedPlayerIds).toEqual([]);
    expect(getPhaseBanner(flop)).toBe('请销 1 张牌，亮出 3 张公共牌');

    const turn = sequence(flop, [
      ['p2', 'CHECK_CALL'],
      ['p3', 'CHECK_CALL'],
      ['p4', 'CHECK_CALL'],
      ['p1', 'CHECK_CALL'],
    ]);
    expect(turn.phase).toBe('TURN');
    expect(turn.currentActorId).toBe('p2');
    expect(getPhaseBanner(turn)).toBe('请销 1 张牌，亮出第 4 张公共牌');

    const river = sequence(turn, [
      ['p2', 'CHECK_CALL'],
      ['p3', 'CHECK_CALL'],
      ['p4', 'CHECK_CALL'],
      ['p1', 'CHECK_CALL'],
    ]);
    expect(river.phase).toBe('RIVER');
    expect(river.currentActorId).toBe('p2');
    expect(getPhaseBanner(river)).toBe('请销 1 张牌，亮出第 5 张公共牌');

    const showdown = sequence(river, [
      ['p2', 'CHECK_CALL'],
      ['p3', 'CHECK_CALL'],
      ['p4', 'CHECK_CALL'],
      ['p1', 'CHECK_CALL'],
    ]);
    expect(showdown.phase).toBe('SHOWDOWN');
    expect(showdown.currentActorId).toBeNull();
    expect(showdown.winnerId).toBeNull();
    expect(showdown.winnerMessage).toBeNull();
    expect(getPhaseBanner(showdown)).toBe(
      '请剩余未弃牌玩家亮牌比大小，房主点击「下一局」自动轮转庄家',
    );

    const nextHand = startNextHand(showdown, 'p1');
    expect(nextHand.handNumber).toBe(2);
    expect(nextHand.phase).toBe('PREFLOP');
    expect(nextHand.dealerIndex).toBe(1);
    expect(nextHand.dealerPlayerId).toBe('p2');
    expect(nextHand.positions.p2).toEqual(['BTN']);
    expect(nextHand.positions.p3).toEqual(['SB']);
    expect(nextHand.positions.p4).toEqual(['BB']);
    expect(nextHand.positions.p1).toEqual(['UTG']);
    expect(nextHand.currentActorId).toBe('p1');
    expect(nextHand.actedPlayerIds).toEqual([]);
    expect(nextHand.version).toBe(showdown.version + 1);
  });

  it('只有房主能开始牌局；人数不足 2 人时禁用下一局', () => {
    const waiting = makeRoom();
    expectCode(() => startNextHand(waiting, 'p2'), 'NOT_OWNER');

    const oneLeft = setSittingOut(
      setSittingOut(setSittingOut(waiting, 'p1', 'p2', true), 'p1', 'p3', true),
      'p1',
      'p4',
      true,
    );
    expect(canStartNextHand(oneLeft)).toBe(false);
    expect(getEligiblePlayersIds(oneLeft)).toEqual(['p1']);
    expectCode(() => startNextHand(oneLeft, 'p1'), 'NOT_ENOUGH_PLAYERS');

    const activeHand = startNextHand(waiting, 'p1');
    const threeOut = setSittingOut(
      setSittingOut(setSittingOut(activeHand, 'p1', 'p2', true), 'p1', 'p3', true),
      'p1',
      'p4',
      true,
    );
    expect(canStartNextHand(threeOut)).toBe(false);
    expectCode(() => startNextHand(threeOut, 'p1'), 'NOT_ENOUGH_PLAYERS');
    expect(threeOut.phase).toBe('PREFLOP');
  });
});

function getEligiblePlayersIds(state: RoomState): string[] {
  return state.seats.filter((id): id is string => {
    if (!id) return false;
    return !state.players[id].sitOutNextHand;
  });
}

describe('二人单挑 Heads-Up', () => {
  it('BTN 同时是 SB：翻牌前 BTN/SB 先行动，翻牌后 BB 先行动', () => {
    const started = startRoom({ seatCount: 2, names: ['A', 'B'] });
    expect(started.positions.p1).toEqual(['BTN', 'SB']);
    expect(started.positions.p2).toEqual(['BB']);
    expect(started.currentActorId).toBe('p1');
    expect(getPhaseBanner(started)).toBe('请 SB(A) 下小盲、BB(B) 下大盲，每人发 2 张底牌');

    const afterSb = act(started, 'p1', 'CHECK_CALL');
    expect(afterSb.currentActorId).toBe('p2');
    expect(afterSb.actedPlayerIds).toEqual(['p1']);

    const flop = act(afterSb, 'p2', 'CHECK_CALL');
    expect(flop.phase).toBe('FLOP');
    expect(flop.currentActorId).toBe('p2');
    expect(flop.actedPlayerIds).toEqual([]);

    const afterBb = act(flop, 'p2', 'CHECK_CALL');
    expect(afterBb.currentActorId).toBe('p1');
    const turn = act(afterBb, 'p1', 'CHECK_CALL');
    expect(turn.phase).toBe('TURN');
    expect(turn.currentActorId).toBe('p2');

    const nextHand = startNextHand(
      sequence(turn, [
        ['p2', 'CHECK_CALL'],
        ['p1', 'CHECK_CALL'],
        ['p2', 'CHECK_CALL'],
        ['p1', 'CHECK_CALL'],
      ]),
      'p1',
    );
    expect(nextHand.dealerPlayerId).toBe('p2');
    expect(nextHand.positions.p2).toEqual(['BTN', 'SB']);
    expect(nextHand.positions.p1).toEqual(['BB']);
    expect(nextHand.currentActorId).toBe('p2');
  });

  it('单挑 All-in 后进入跑马，由房主逐步亮公共牌至摊牌', () => {
    let state = startRoom({ seatCount: 2, names: ['A', 'B'] });
    state = act(state, 'p1', 'ALL_IN');
    expect(state.players.p1.status).toBe('ALL_IN');
    expect(state.actedPlayerIds).toEqual([]);
    expect(state.currentActorId).toBe('p2');

    state = act(state, 'p2', 'CHECK_CALL');
    expect(state.runoutPending).toBe(true);
    expect(state.phase).toBe('PREFLOP');
    expect(state.currentActorId).toBeNull();

    expectCode(() => act(state, 'p1', 'CHECK_CALL'), 'RUNOUT_PENDING');
    expectCode(() => advanceRunout(state, 'p2'), 'NOT_OWNER');

    expect(state.phase).toBe('PREFLOP');
    state = advanceRunout(state, 'p1');
    expect(state.phase).toBe('FLOP');
    expect(state.runoutPending).toBe(true);
    expect(state.currentActorId).toBeNull();

    state = advanceRunout(state, 'p1');
    expect(state.phase).toBe('TURN');
    state = advanceRunout(state, 'p1');
    expect(state.phase).toBe('RIVER');
    state = advanceRunout(state, 'p1');
    expect(state.phase).toBe('SHOWDOWN');
    expect(state.runoutPending).toBe(false);
    expect(state.currentActorId).toBeNull();
    expectCode(() => advanceRunout(state, 'p1'), 'NO_RUNOUT');
  });
});

describe('行动规则与阶段推进', () => {
  it('加注清空 actedPlayerIds 并只保留加注者，其余 ACTIVE 玩家需要再行动一圈', () => {
    let state = startRoom();
    state = act(state, 'p4', 'CHECK_CALL');
    state = act(state, 'p1', 'CHECK_CALL');
    expect(state.actedPlayerIds).toEqual(['p4', 'p1']);
    expect(state.currentActorId).toBe('p2');

    const raised = act(state, 'p2', 'RAISE');
    expect(raised.actedPlayerIds).toEqual(['p2']);
    expect(raised.currentActorId).toBe('p3');
    expect(raised.phase).toBe('PREFLOP');

    state = act(raised, 'p3', 'CHECK_CALL');
    expect(state.currentActorId).toBe('p4');
    expect(state.actedPlayerIds).toEqual(['p2', 'p3']);

    state = act(state, 'p4', 'CHECK_CALL');
    expect(state.currentActorId).toBe('p1');
    expect(state.phase).toBe('PREFLOP');

    state = act(state, 'p1', 'CHECK_CALL');
    expect(state.phase).toBe('FLOP');
    expect(state.currentActorId).toBe('p2');
    expect(state.actedPlayerIds).toEqual([]);
  });

  it('加注后其他玩家弃牌不会误推进阶段；弃牌者后续自动跳过', () => {
    let state = startRoom();
    state = act(state, 'p4', 'RAISE');
    state = act(state, 'p1', 'FOLD');
    state = act(state, 'p2', 'FOLD');
    state = act(state, 'p3', 'FOLD');
    expect(state.phase).toBe('SHOWDOWN');
    expect(state.winnerId).toBe('p4');
    expect(state.winnerMessage).toBe('其余玩家均已弃牌，D 获胜！');
    expect(getPhaseBanner(state)).toBe(
      '请剩余未弃牌玩家亮牌比大小，房主点击「下一局」自动轮转庄家',
    );
  });

  it('全员弃牌只剩 1 人时提前结束并弹出获胜提示', () => {
    let state = startNextHand(makeRoom(), 'p1');
    state = act(state, 'p4', 'FOLD');
    expect(state.phase).toBe('PREFLOP');
    expect(state.currentActorId).toBe('p1');

    state = act(state, 'p1', 'FOLD');
    state = act(state, 'p2', 'FOLD');
    expect(state.phase).toBe('SHOWDOWN');
    expect(state.winnerId).toBe('p3');
    expect(state.winnerMessage).toBe('其余玩家均已弃牌，C 获胜！');
    expect(state.currentActorId).toBeNull();
    expect(state.actedPlayerIds).toEqual([]);

    const nextHand = startNextHand(state, 'p1');
    expect(nextHand.dealerPlayerId).toBe('p2');
    expect(nextHand.players.p4.status).toBe('ACTIVE');
    expect(nextHand.players.p1.status).toBe('ACTIVE');
    expect(nextHand.players.p2.status).toBe('ACTIVE');
    expect(nextHand.players.p3.status).toBe('ACTIVE');
    expect(nextHand.winnerId).toBeNull();
    expect(nextHand.winnerMessage).toBeNull();
  });

  it('全下后其余玩家跟注/弃牌，行动轮结束进入全下跑马并按阶段推进至摊牌', () => {
    let state = startNextHand(makeRoom(), 'p1');
    state = act(state, 'p4', 'ALL_IN');
    expect(state.players.p4.status).toBe('ALL_IN');
    expect(state.currentActorId).toBe('p1');
    expect(state.actedPlayerIds).toEqual([]);

    state = act(state, 'p1', 'CHECK_CALL');
    state = act(state, 'p2', 'FOLD');
    expect(state.currentActorId).toBe('p3');
    state = act(state, 'p3', 'FOLD');

    expect(state.runoutPending).toBe(true);
    expect(state.phase).toBe('PREFLOP');
    expect(state.currentActorId).toBeNull();
    expect(state.players.p1.status).toBe('ACTIVE');
    expect(state.players.p4.status).toBe('ALL_IN');

    state = advanceRunout(state, 'p1');
    expect(state.phase).toBe('FLOP');
    state = advanceRunout(state, 'p1');
    expect(state.phase).toBe('TURN');
    state = advanceRunout(state, 'p1');
    expect(state.phase).toBe('RIVER');
    state = advanceRunout(state, 'p1');
    expect(state.phase).toBe('SHOWDOWN');
    expect(state.currentActorId).toBeNull();

    const nextHand = startNextHand(state, 'p1');
    expect(nextHand.players.p4.status).toBe('ACTIVE');
    expect(nextHand.phase).toBe('PREFLOP');
  });

  it('全部玩家都 All-in 时无需再行动，直接进入跑马', () => {
    let state = startRoom({ seatCount: 2, names: ['A', 'B'] });
    state = act(state, 'p1', 'ALL_IN');
    state = act(state, 'p2', 'ALL_IN');
    expect(state.runoutPending).toBe(true);
    expect(state.phase).toBe('PREFLOP');
    expect(state.currentActorId).toBeNull();
    expect(state.players.p1.status).toBe('ALL_IN');
    expect(state.players.p2.status).toBe('ALL_IN');
  });

  it('拒绝未轮到行动的玩家操作', () => {
    const state = startRoom();
    expectCode(() => act(state, 'p1', 'CHECK_CALL'), 'NOT_YOUR_TURN');
    expectCode(() => act(state, 'p2', 'FOLD'), 'NOT_YOUR_TURN');
  });
});

describe('三人局与座位管理', () => {
  it('三人局庄家同时显示 BTN 与 UTG，翻牌前由庄家先行动', () => {
    const state = startRoom({ seatCount: 3, names: ['A', 'B', 'C'] });
    expect(state.positions.p1).toEqual(['BTN', 'UTG']);
    expect(state.positions.p2).toEqual(['SB']);
    expect(state.positions.p3).toEqual(['BB']);
    expect(state.currentActorId).toBe('p1');
    expect(getPhaseBanner(state)).toBe('请 SB(B) 下小盲、BB(C) 下大盲，每人发 2 张底牌');

    let next = act(state, 'p1', 'CHECK_CALL');
    expect(next.currentActorId).toBe('p2');
    next = act(next, 'p2', 'CHECK_CALL');
    next = act(next, 'p3', 'CHECK_CALL');
    expect(next.phase).toBe('FLOP');
    expect(next.currentActorId).toBe('p2');
    expect(next.positions.p1).toEqual(['BTN', 'UTG']);
  });

  it('房主上移/下移调整顺时针座次，非房主无权操作', () => {
    let room = makeRoom();
    expectCode(() => movePlayerSeat(room, 'p2', 'p4', -1), 'NOT_OWNER');

    room = movePlayerSeat(room, 'p1', 'p4', -1);
    expect(room.seats).toEqual(['p1', 'p2', 'p4', 'p3']);
    room = movePlayerSeat(room, 'p1', 'p2', 1);
    expect(room.seats).toEqual(['p1', 'p4', 'p2', 'p3']);

    const started = startNextHand(room, 'p1');
    expect(started.positions.p1).toEqual(['BTN']);
    expect(started.positions.p4).toEqual(['SB']);
    expect(started.positions.p2).toEqual(['BB']);
    expect(started.positions.p3).toEqual(['UTG']);
    expect(started.currentActorId).toBe('p3');
  });

  it('调整庄家座位时庄家索引跟着走，下一局从新座位顺时针轮转', () => {
    let state = startRoom();
    expect(state.dealerIndex).toBe(0);
    state = movePlayerSeat(state, 'p1', 'p1', 1);
    expect(state.seats).toEqual(['p2', 'p1', 'p3', 'p4']);
    expect(state.dealerIndex).toBe(1);
    expect(state.dealerPlayerId).toBe('p1');
    expect(state.positions.p1).toEqual(['BTN']);

    const next = startNextHand(state, 'p1');
    expect(next.dealerPlayerId).toBe('p3');
    expect(next.dealerIndex).toBe(2);
  });

  it('房主可手动转移房主；暂离玩家不能接任', () => {
    const room = makeRoom();
    const transferred = transferOwner(room, 'p1', 'p2');
    expect(transferred.ownerId).toBe('p2');
    expect(transferred.version).toBe(room.version + 1);
    expectCode(() => transferOwner(room, 'p1', 'p1'), 'CANNOT_TRANSFER_TO_SELF');
    expectCode(() => transferOwner(room, 'p2', 'p3'), 'NOT_OWNER');

    const withSitOut = setSittingOut(room, 'p1', 'p2', true);
    expectCode(() => transferOwner(withSitOut, 'p1', 'p2'), 'NOT_ALLOWED');
  });
});

describe('暂离、重新开始、移出与房主退出', () => {
  it('暂离与归队都在下一局生效，手动暂离后不会自动回来', () => {
    let state = startRoom();
    expectCode(() => setSittingOut(state, 'p3', 'p2', true), 'NOT_ALLOWED');

    state = setSittingOut(state, 'p2', 'p2', true);
    expect(state.players.p2.status).toBe('ACTIVE');
    expect(state.players.p2.sitOutNextHand).toBe(true);

    // 本局仍然正常参与，不影响当前手牌
    state = sequence(state, [
      ['p4', 'CHECK_CALL'],
      ['p1', 'CHECK_CALL'],
      ['p2', 'CHECK_CALL'],
      ['p3', 'CHECK_CALL'],
    ]);
    expect(state.phase).toBe('FLOP');

    // 下一局跳过暂离的 B：三人局，庄家从 A 之后顺延给 C
    state = startNextHand(state, 'p1');
    expect(state.players.p2.status).toBe('SITTING_OUT');
    expect(state.players.p2.sitOutNextHand).toBe(true);
    expect(state.positions.p2).toBeUndefined();
    expect(state.dealerPlayerId).toBe('p3');
    expect(state.positions.p3).toEqual(['BTN', 'UTG']);
    expect(state.positions.p4).toEqual(['SB']);
    expect(state.positions.p1).toEqual(['BB']);
    expect(state.currentActorId).toBe('p3');

    // 再开一局仍然暂离，不会自动回来
    state = startNextHand(state, 'p1');
    expect(state.players.p2.status).toBe('SITTING_OUT');
    expect(state.positions.p2).toBeUndefined();
    expect(state.dealerPlayerId).toBe('p4');

    // 局中手动归队：本局继续旁观，下一局才恢复参与
    state = setSittingOut(state, 'p2', 'p2', false);
    expect(state.players.p2.status).toBe('SITTING_OUT');
    expect(state.players.p2.sitOutNextHand).toBe(false);
    state = startNextHand(state, 'p1');
    expect(state.players.p2.status).toBe('ACTIVE');
    expect(state.players.p2.sitOutNextHand).toBe(false);
    expect(state.positions.p2).toBeDefined();
    expect(state.positions.p2).toEqual(['SB']);
    expect(state.positions.p3).toEqual(['BB']);
    expect(state.positions.p1).toEqual(['BTN']);
    expect(state.dealerPlayerId).toBe('p1');
  });

  it('房主可在牌局任意时点重新开始，作废当前手牌并轮转庄家', () => {
    let state = startRoom();
    state = act(state, 'p4', 'CHECK_CALL');
    state = act(state, 'p1', 'CHECK_CALL');
    state = act(state, 'p2', 'RAISE');
    expect(state.currentActorId).toBe('p3');

    expectCode(() => startNextHand(state, 'p2'), 'NOT_OWNER');
    const restarted = startNextHand(state, 'p1');
    expect(restarted.handNumber).toBe(2);
    expect(restarted.phase).toBe('PREFLOP');
    expect(restarted.dealerPlayerId).toBe('p2');
    expect(restarted.currentActorId).toBe('p1');
    expect(restarted.actedPlayerIds).toEqual([]);
    expect(restarted.version).toBe(state.version + 1);
    expect(Object.values(restarted.players).every((p) => p.status === 'ACTIVE')).toBe(true);
  });

  it('局中移出当前行动人：立即移除并将行动权交给顺时针下一位', () => {
    const state = startRoom();
    expectCode(() => removePlayer(state, 'p2', 'p4'), 'NOT_OWNER');
    expectCode(() => removePlayer(state, 'p1', 'p1'), 'CANNOT_REMOVE_OWNER');

    const removed = removePlayer(state, 'p1', 'p4');
    expect(removed.players.p4).toBeUndefined();
    expect(removed.seats[3]).toBeNull();
    expect(removed.positions.p4).toBeUndefined();
    expect(removed.phase).toBe('PREFLOP');
    expect(removed.currentActorId).toBe('p1');
    expect(removed.positions.p1).toEqual(['BTN']);
    expect(removed.positions.p2).toEqual(['SB']);
    expect(removed.positions.p3).toEqual(['BB']);
  });

  it('移出已行动的玩家后，如果其余 ACTIVE 都已行动，则自动推进阶段', () => {
    let state = startRoom();
    state = sequence(state, [
      ['p4', 'CHECK_CALL'],
      ['p1', 'CHECK_CALL'],
      ['p2', 'CHECK_CALL'],
    ]);
    expect(state.currentActorId).toBe('p3');
    expect(state.actedPlayerIds).toEqual(['p4', 'p1', 'p2']);

    state = removePlayer(state, 'p1', 'p3');
    expect(state.phase).toBe('FLOP');
    expect(state.currentActorId).toBe('p2');
    expect(state.actedPlayerIds).toEqual([]);
    expect(state.players.p3).toBeUndefined();
  });

  it('移出对手后只剩 1 人未弃牌时提前结束；移出全下玩家同样重新结算', () => {
    const headsUp = startRoom({ seatCount: 2, names: ['A', 'B'] });
    const wonByRemoval = removePlayer(headsUp, 'p1', 'p2');
    expect(wonByRemoval.phase).toBe('SHOWDOWN');
    expect(wonByRemoval.winnerId).toBe('p1');
    expect(wonByRemoval.winnerMessage).toBe('其余玩家均已弃牌，A 获胜！');

    let state = startRoom();
    state = act(state, 'p4', 'ALL_IN');
    state = act(state, 'p1', 'CHECK_CALL');
    state = act(state, 'p2', 'FOLD');
    state = act(state, 'p3', 'FOLD');
    expect(state.runoutPending).toBe(true);

    const afterRemove = removePlayer(state, 'p1', 'p4');
    expect(afterRemove.phase).toBe('SHOWDOWN');
    expect(afterRemove.runoutPending).toBe(false);
    expect(afterRemove.winnerId).toBe('p1');
    expect(afterRemove.winnerMessage).toBe('其余玩家均已弃牌，A 获胜！');
  });

  it('移出当前庄家后，下一局从被移出庄家座位的顺时针下一位起算', () => {
    let state = startRoom();
    state = startNextHand(state, 'p1'); // 第二局：B 坐庄
    expect(state.dealerPlayerId).toBe('p2');
    expect(state.dealerIndex).toBe(1);

    state = removePlayer(state, 'p1', 'p2');
    expect(state.dealerPlayerId).toBeNull();
    expect(state.dealerIndex).toBe(1);
    expect(state.currentActorId).toBe('p1');

    state = startNextHand(state, 'p1');
    expect(state.dealerPlayerId).toBe('p3');
    expect(state.positions.p3).toEqual(['BTN', 'UTG']);
    expect(state.positions.p4).toEqual(['SB']);
    expect(state.positions.p1).toEqual(['BB']);
  });

  it('房主主动退出：跳过暂离玩家，把房主交给顺时针下一位在座且非暂离的玩家', () => {
    let room = makeRoom();
    room = setSittingOut(room, 'p1', 'p2', true); // B 暂离
    const afterExit = leaveRoom(room, 'p1');
    expect(afterExit).not.toBeNull();
    expect(afterExit!.ownerId).toBe('p3'); // 跳过 B
    expect(afterExit!.players.p1).toBeUndefined();
    expect(afterExit!.seats[0]).toBeNull();
    expect(afterExit!.version).toBe(room.version + 1);

    let allSitting = makeRoom();
    allSitting = setSittingOut(allSitting, 'p1', 'p2', true);
    allSitting = setSittingOut(allSitting, 'p1', 'p3', true);
    allSitting = setSittingOut(allSitting, 'p1', 'p4', true);
    expect(leaveRoom(allSitting, 'p1')).toBeNull();
  });

  it('房主退出时如果没有其他在座玩家则解散；非房主退出只移除自己', () => {
    const onlyOwner = createRoomState({
      roomId: 'ZZ99',
      ownerId: 'p1',
      ownerNickname: 'A',
      seatCount: 2,
    });
    expect(leaveRoom(onlyOwner, 'p1')).toBeNull();

    let state = startRoom();
    expect(state.currentActorId).toBe('p4');
    const left = leaveRoom(state, 'p4');
    expect(left).not.toBeNull();
    expect(left!.players.p4).toBeUndefined();
    expect(left!.currentActorId).toBe('p1');
    expect(left!.ownerId).toBe('p1');
    expect(left!.phase).toBe('PREFLOP');
  });

  it('房主退出后仍在进行的手牌继续按移除规则结算', () => {
    let room = makeRoom();
    room = setSittingOut(room, 'p1', 'p2', true);
    room = setSittingOut(room, 'p1', 'p3', true);
    room = setSittingOut(room, 'p1', 'p4', true);
    // 三人暂离，只剩房主：退出即解散
    expect(leaveRoom(room, 'p1')).toBeNull();

    let active = startRoom();
    // 四人局进行中，C 暂离将在下一局生效；房主退出后交给下一位未暂离的 B
    active = setSittingOut(active, 'p1', 'p3', true);
    const after = leaveRoom(active, 'p1');
    expect(after).not.toBeNull();
    expect(after!.ownerId).toBe('p2');
    expect(after!.players.p1).toBeUndefined();
    expect(after!.phase).toBe('PREFLOP');
    expect(after!.currentActorId).toBe('p4');
  });
});

describe('纯函数约束', () => {
  it('所有状态流转不修改原状态对象', () => {
    const state = startRoom();
    const snapshot = JSON.stringify(state);
    act(state, 'p4', 'RAISE');
    expect(JSON.stringify(state)).toBe(snapshot);

    const afterRaise = act(state, 'p4', 'RAISE');
    act(afterRaise, 'p1', 'FOLD');
    expect(JSON.stringify(state)).toBe(snapshot);

    startNextHand(state, 'p1');
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});
