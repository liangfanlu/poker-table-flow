import { useEffect, useRef, useState } from 'react';
import { HomePage } from './components/HomePage';
import { RoomPage } from './components/RoomPage';
import { Toast, type ToastData } from './components/ui';
import {
  act,
  advanceRunout,
  createRoomState,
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
} from './engine/pokerStateMachine';
import { newId } from './lib/ids';
import { CLOUD_ENABLED, LOCAL_DEMO_MODE } from './lib/config';
import {
  clearIdentity,
  createUniqueRoomCode,
  deleteRoom,
  loadRoom,
  readIdentity,
  readMutedPreference,
  saveIdentity,
  saveMutedPreference,
  saveRoom,
  type Identity,
} from './lib/localStore';
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from './lib/roomCode';
import {
  ROOM_CODE_TAKEN,
  deleteCloudRoom,
  fetchCloudRoom,
  insertCloudRoom,
  subscribeCloudRoom,
  updateCloudRoom,
} from './lib/supabaseRemote';

type Screen = 'home' | 'room';

interface BootState {
  screen: Screen;
  room: RoomState | null;
  identity: Identity | null;
  inviteCode: string;
}

function roomCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = new URLSearchParams(window.location.search).get('room') ?? '';
    const code = normalizeRoomCode(raw);
    return isValidRoomCode(code) ? code : '';
  } catch {
    return '';
  }
}

function syncUrl(roomId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (roomId) url.searchParams.set('room', roomId);
    else url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  } catch {
    // 忽略仅有历史记录相关的异常
  }
}

function bootstrapLocal(): BootState {
  const urlCode = roomCodeFromUrl();
  const identity = readIdentity();

  if (identity) {
    const savedRoom = loadRoom(identity.roomId);
    if (savedRoom) {
      const wasSeated = identity.seated !== false;
      const stillInRoom = Boolean(savedRoom.players[identity.playerId]);
      if (wasSeated && !stillInRoom) {
        // 已被房主移出，或房间已经换人：本地身份失效
        clearIdentity();
        return { screen: 'home', room: null, identity: null, inviteCode: urlCode };
      }
      if (urlCode && urlCode !== identity.roomId) {
        return { screen: 'home', room: savedRoom, identity, inviteCode: urlCode };
      }
      return { screen: 'room', room: savedRoom, identity, inviteCode: '' };
    }
    clearIdentity();
  }

  return { screen: 'home', room: null, identity: null, inviteCode: urlCode };
}

function errorMessage(error: unknown): string {
  if (error instanceof PokerRuleError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return '操作失败，请重试';
}

const DEMO_NAMES = ['阿杰', '小美', '老K', '大鹏', '安安', '小北', '老王', 'Seven'];

export default function App() {
  const [boot] = useState<BootState>(() =>
    CLOUD_ENABLED
      ? { screen: 'home', room: null, identity: null, inviteCode: roomCodeFromUrl() }
      : bootstrapLocal(),
  );
  const [screen, setScreen] = useState<Screen>(boot.screen);
  const [room, setRoom] = useState<RoomState | null>(boot.room);
  const [identity, setIdentity] = useState<Identity | null>(boot.identity);
  const [homeInviteCode, setHomeInviteCode] = useState(boot.inviteCode);
  const [muted, setMuted] = useState<boolean>(() => readMutedPreference());
  const [toast, setToast] = useState<ToastData | null>(null);
  const [booting, setBooting] = useState<boolean>(CLOUD_ENABLED);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (screen === 'room' && room) syncUrl(room.roomId);
  }, [screen, room?.roomId]);

  const notify = (message: string, tone: ToastData['tone'] = 'info') => {
    setToast({ id: Date.now(), message, tone });
  };

  // 云端模式：启动时按本地身份与 URL 房间号异步恢复房间
  useEffect(() => {
    if (!CLOUD_ENABLED || !booting) return;
    let cancelled = false;
    const run = async () => {
      const urlCode = roomCodeFromUrl();
      const savedIdentity = readIdentity();
      try {
        if (savedIdentity) {
          const savedRoom = await fetchCloudRoom(savedIdentity.roomId);
          if (cancelled) return;
          if (savedRoom) {
            const wasSeated = savedIdentity.seated !== false;
            if (wasSeated && !savedRoom.players[savedIdentity.playerId]) {
              clearIdentity();
              setHomeInviteCode(urlCode);
            } else if (urlCode && urlCode !== savedIdentity.roomId) {
              setIdentity(savedIdentity);
              setRoom(savedRoom);
              setHomeInviteCode(urlCode);
              setScreen('home');
            } else {
              setIdentity(savedIdentity);
              setRoom(savedRoom);
              setScreen('room');
              setHomeInviteCode('');
            }
          } else {
            clearIdentity();
            setHomeInviteCode(urlCode);
          }
        } else {
          setHomeInviteCode(urlCode);
        }
      } catch (error) {
        if (!cancelled) {
          notify(errorMessage(error), 'error');
          setHomeInviteCode(urlCode);
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [booting]);

  const handleRoomGone = () => {
    clearIdentity();
    setIdentity(null);
    setRoom(null);
    setScreen('home');
    setHomeInviteCode('');
    syncUrl(null);
    notify('房间已解散或不存在', 'error');
  };

  // 云端模式：订阅当前房间实时快照；切回前台或网络恢复时补拉一次
  useEffect(() => {
    if (!CLOUD_ENABLED) return;
    const roomId = room?.roomId;
    if (!roomId) return;

    const refresh = async () => {
      try {
        const latest = await fetchCloudRoom(roomId);
        if (!latest) {
          handleRoomGone();
          return;
        }
        setRoom((prev) =>
          prev && prev.roomId === roomId && latest.version > prev.version ? latest : prev,
        );
      } catch {
        // 瞬时网络错误：等待下一次实时事件或切回前台再拉取
      }
    };

    const unsubscribe = subscribeCloudRoom(roomId, {
      onState: (incoming) => {
        setRoom((prev) => {
          if (!prev || prev.roomId !== incoming.roomId) return prev;
          return incoming.version > prev.version ? incoming : prev;
        });
      },
      onDeleted: () => handleRoomGone(),
      onOnline: () => void refresh(),
    });

    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };

    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      unsubscribe();
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.roomId]);

  /** 写入房间快照：本地模式同步保存；云端模式先更新界面，再按顺序写入 Supabase */
  const rememberRoom = (next: RoomState) => {
    setRoom(next);
    if (!CLOUD_ENABLED) {
      saveRoom(next);
      return;
    }
    writeQueueRef.current = writeQueueRef.current.then(async () => {
      try {
        const updated = await updateCloudRoom(next);
        if (!updated) handleRoomGone();
      } catch (error) {
        notify(errorMessage(error), 'error');
        try {
          const latest = await fetchCloudRoom(next.roomId);
          if (latest) {
            setRoom((prev) =>
              prev && prev.roomId === latest.roomId && latest.version > prev.version
                ? latest
                : prev,
            );
          }
        } catch {
          // 忽略回补失败
        }
      }
    });
  };

  const resumeTarget =
    identity && room && (room.players[identity.playerId] || identity.seated === false)
      ? { roomId: room.roomId, nickname: identity.nickname }
      : null;

  const handleCreate = async (input: {
    nickname: string;
    blindText: string;
    seatCount: number;
  }): Promise<string | null> => {
    try {
      const nickname = input.nickname.trim();
      if (!nickname) return '请输入昵称';
      const ownerId = newId('p');
      const buildRoom = (roomId: string) =>
        createRoomState({
          roomId,
          ownerId,
          ownerNickname: nickname,
          seatCount: input.seatCount,
          blindText: input.blindText,
          ownerSeat: 0,
        });

      let next: RoomState | null = null;
      if (CLOUD_ENABLED) {
        for (let attempt = 0; attempt < 12; attempt += 1) {
          const candidate = buildRoom(generateRoomCode());
          try {
            await insertCloudRoom(candidate);
            next = candidate;
            break;
          } catch (error) {
            if (error instanceof Error && (error as { code?: string }).code === ROOM_CODE_TAKEN) {
              continue;
            }
            throw error;
          }
        }
        if (!next) return '房间号连续冲突，请稍后重试';
      } else {
        const roomId = createUniqueRoomCode(generateRoomCode);
        next = buildRoom(roomId);
        saveRoom(next);
      }

      const nextIdentity: Identity = {
        roomId: next.roomId,
        playerId: ownerId,
        nickname,
        seated: true,
      };
      saveIdentity(nextIdentity);
      setRoom(next);
      setIdentity(nextIdentity);
      setScreen('room');
      setHomeInviteCode('');
      syncUrl(next.roomId);
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  };

  const handleJoin = async (input: { nickname: string; roomId: string }): Promise<string | null> => {
    try {
      const nickname = input.nickname.trim();
      if (!nickname) return '请输入昵称';
      const code = normalizeRoomCode(input.roomId);
      if (!isValidRoomCode(code)) return '请输入 4 位房间号（大写字母或数字）';

      const target = CLOUD_ENABLED ? await fetchCloudRoom(code) : loadRoom(code);
      if (!target) {
        return CLOUD_ENABLED
          ? '房间不存在，请检查房间号'
          : '房间不存在（本地演示模式只能加入当前浏览器创建过的房间）';
      }
      if (target.seats.every((seat) => seat !== null)) return '房间已满，无法加入';

      const playerId = newId('p');
      const nextIdentity: Identity = {
        roomId: code,
        playerId,
        nickname,
        seated: false,
      };
      saveIdentity(nextIdentity);
      setIdentity(nextIdentity);
      setRoom(target);
      setScreen('room');
      setHomeInviteCode('');
      syncUrl(code);
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  };

  const handleResume = async () => {
    if (!identity) return;
    try {
      const target = CLOUD_ENABLED ? await fetchCloudRoom(identity.roomId) : loadRoom(identity.roomId);
      if (!target) {
        clearIdentity();
        setIdentity(null);
        setRoom(null);
        notify('房间已不存在', 'error');
        return;
      }
      if (identity.seated !== false && !target.players[identity.playerId]) {
        clearIdentity();
        setIdentity(null);
        setRoom(null);
        notify('你已经不在这个房间的座位上了', 'error');
        return;
      }
      setRoom(target);
      setScreen('room');
      setHomeInviteCode('');
      syncUrl(target.roomId);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleGoHome = () => {
    setScreen('home');
    setHomeInviteCode('');
    syncUrl(null);
  };

  const handleSeatViewer = (seatIndex: number) => {
    if (!room || !identity) return;
    try {
      const next = seatPlayer(room, {
        playerId: identity.playerId,
        nickname: identity.nickname,
        seatIndex,
      });
      rememberRoom(next);
      const nextIdentity: Identity = { ...identity, seated: true };
      saveIdentity(nextIdentity);
      setIdentity(nextIdentity);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleCancelJoin = () => {
    if (identity?.seated === false) {
      clearIdentity();
      setIdentity(null);
    }
    setRoom(null);
    setScreen('home');
    setHomeInviteCode('');
    syncUrl(null);
  };

  const handleAction = (action: ActionType) => {
    if (!room) return;
    try {
      const actorId = room.currentActorId;
      if (!actorId) return;
      const next = act(room, actorId, action);
      rememberRoom(next);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleStartNextHand = () => {
    if (!room || !identity) return;
    try {
      rememberRoom(startNextHand(room, identity.playerId));
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleAdvanceRunout = () => {
    if (!room || !identity) return;
    try {
      rememberRoom(advanceRunout(room, identity.playerId));
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleMovePlayer = (playerId: string, direction: -1 | 1) => {
    if (!room || !identity) return;
    try {
      rememberRoom(movePlayerSeat(room, identity.playerId, playerId, direction));
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleRemovePlayer = (playerId: string) => {
    if (!room || !identity) return;
    try {
      rememberRoom(removePlayer(room, identity.playerId, playerId));
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleTransferOwner = (playerId: string) => {
    if (!room || !identity) return;
    try {
      rememberRoom(transferOwner(room, identity.playerId, playerId));
      notify('房主已转移');
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleSetSittingOut = (playerId: string, sitOut: boolean) => {
    if (!room || !identity) return;
    try {
      rememberRoom(setSittingOut(room, identity.playerId, playerId, sitOut));
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleAddDemoPlayers = () => {
    if (!room) return;
    if (room.phase !== 'WAITING') return;
    try {
      const target = Math.min(4, room.seatCount);
      let seated = room.seats.filter(Boolean).length;
      if (seated >= target) return;

      const usedNames = new Set(Object.values(room.players).map((player) => player.nickname));
      let next = room;
      for (let seat = 0; seat < next.seatCount && seated < target; seat += 1) {
        if (next.seats[seat]) continue;
        const name =
          DEMO_NAMES.find((candidate) => !usedNames.has(candidate)) ?? `玩家${seat + 1}`;
        usedNames.add(name);
        next = seatPlayer(next, {
          playerId: newId('demo'),
          nickname: name,
          seatIndex: seat,
        });
        seated += 1;
      }
      rememberRoom(next);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleSwitchViewer = (playerId: string) => {
    if (!room || !identity) return;
    const target = room.players[playerId];
    if (!target || target.id === identity.playerId) return;
    const nextIdentity: Identity = {
      roomId: room.roomId,
      playerId: target.id,
      nickname: target.nickname,
      seated: true,
    };
    saveIdentity(nextIdentity);
    setIdentity(nextIdentity);
  };

  const handleLeaveRoom = async () => {
    if (!room || !identity) return;
    const leavingId = identity.playerId;

    if (!room.players[leavingId]) {
      // 还没选座入座：只取消本地身份，不影响房间里的其他玩家
      clearIdentity();
      setIdentity(null);
      setRoom(null);
      setScreen('home');
      setHomeInviteCode('');
      syncUrl(null);
      notify('已取消入座');
      return;
    }

    try {
      const wasOwner = room.ownerId === leavingId;
      const next = leaveRoom(room, leavingId);

      if (next === null) {
        if (CLOUD_ENABLED) await deleteCloudRoom(room.roomId);
        else deleteRoom(room.roomId);
        clearIdentity();
        setIdentity(null);
        setRoom(null);
        setScreen('home');
        setHomeInviteCode('');
        syncUrl(null);
        notify('房主已退出，房间没有可接任的玩家，已解散并删除');
        return;
      }

      rememberRoom(next);

      if (LOCAL_DEMO_MODE && wasOwner) {
        // 本地演示只有一台浏览器：原房主退出后，把演示视角记为新任房主，方便从首页继续验证
        const newOwner = next.players[next.ownerId];
        const nextIdentity: Identity = {
          roomId: next.roomId,
          playerId: newOwner.id,
          nickname: newOwner.nickname,
          seated: true,
        };
        saveIdentity(nextIdentity);
        setIdentity(nextIdentity);
        setRoom(next);
        setScreen('home');
        setHomeInviteCode('');
        syncUrl(null);
        notify(`已退出房间，房主已转给「${newOwner.nickname}」，可在首页继续进入`);
        return;
      }

      clearIdentity();
      setIdentity(null);
      setRoom(null);
      setScreen('home');
      setHomeInviteCode('');
      syncUrl(null);
      notify('已退出房间');
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const handleToggleMuted = () => {
    setMuted((previous) => {
      const next = !previous;
      saveMutedPreference(next);
      return next;
    });
  };

  if (booting) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#05130f] px-6 text-center text-sm text-white/50">
        正在连接房间…
      </div>
    );
  }

  return (
    <>
      {screen === 'room' && room && identity ? (
        <RoomPage
          room={room}
          viewerId={identity.playerId}
          viewerNickname={identity.nickname}
          muted={muted}
          localMode={LOCAL_DEMO_MODE}
          onAction={handleAction}
          onStartNextHand={handleStartNextHand}
          onAdvanceRunout={handleAdvanceRunout}
          onMovePlayer={handleMovePlayer}
          onRemovePlayer={handleRemovePlayer}
          onTransferOwner={handleTransferOwner}
          onSetSittingOut={handleSetSittingOut}
          onSeatViewer={handleSeatViewer}
          onCancelJoin={handleCancelJoin}
          onLeaveRoom={handleLeaveRoom}
          onSwitchViewer={handleSwitchViewer}
          onAddDemoPlayers={handleAddDemoPlayers}
          onGoHome={handleGoHome}
          onToggleMuted={handleToggleMuted}
        />
      ) : (
        <HomePage
          localMode={LOCAL_DEMO_MODE}
          initialJoinCode={homeInviteCode}
          resume={resumeTarget}
          onCreate={handleCreate}
          onJoin={handleJoin}
          onResume={handleResume}
        />
      )}
      <Toast toast={toast} />
    </>
  );
}
