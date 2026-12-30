import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  FlaskConical,
  Home,
  LogOut,
  Play,
  QrCode,
  RotateCcw,
  Settings,
  Trophy,
  UserCog,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ACTIVE_PHASES,
  PHASE_LABELS,
  canStartNextHand,
  getEligiblePlayers,
  type ActionType,
  type Player,
  type RoomState,
} from '../engine/pokerStateMachine';
import { useTurnAlert } from '../hooks/useTurnAlert';
import { useWakeLock } from '../hooks/useWakeLock';
import { unlockAudio } from '../lib/sound';
import { ActionButtons } from './ActionPanel';
import { GameGuideSheet } from './GameGuideSheet';
import { InviteModal } from './InviteModal';
import { ManageSeatsSheet } from './ManageSeatsSheet';
import { PhaseBanner } from './PhaseBanner';
import { SeatRow } from './SeatRow';
import { TermsSheet } from './TermsSheet';
import { ConfirmDialog, Modal, type ConfirmConfig } from './ui';

export interface RoomPageProps {
  room: RoomState;
  viewerId: string;
  viewerNickname: string;
  muted: boolean;
  localMode: boolean;
  onAction: (action: ActionType) => void;
  onStartNextHand: () => void;
  onAdvanceRunout: () => void;
  onMovePlayer: (playerId: string, direction: -1 | 1) => void;
  onRemovePlayer: (playerId: string) => void;
  onTransferOwner: (playerId: string) => void;
  onSetSittingOut: (playerId: string, sitOut: boolean) => void;
  onSeatViewer: (seatIndex: number) => void;
  onCancelJoin: () => void;
  onLeaveRoom: () => void;
  onSwitchViewer: (playerId: string) => void;
  onAddDemoPlayers: () => void;
  onGoHome: () => void;
  onToggleMuted: () => void;
}

interface SeatedEntry {
  seat: number;
  player: Player;
}

function getSeatedEntries(room: RoomState): SeatedEntry[] {
  return room.seats
    .map((id, seat) => (id && room.players[id] ? { seat, player: room.players[id] } : null))
    .filter((entry): entry is SeatedEntry => entry !== null);
}

function FooterStatus({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-2 text-center">
      <p className="text-sm font-semibold text-white/75">{title}</p>
      {sub && <p className="mt-1 text-[11px] leading-relaxed text-white/35">{sub}</p>}
    </div>
  );
}

function PendingSeatPicker({
  room,
  viewerNickname,
  onPickSeat,
  onCancel,
  onOpenTerms,
  onOpenGuide,
}: {
  room: RoomState;
  viewerNickname: string;
  onPickSeat: (seatIndex: number) => void;
  onCancel: () => void;
  onOpenTerms: () => void;
  onOpenGuide: () => void;
}) {
  const full = room.seats.every((seat) => seat !== null);

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[520px] flex-col overflow-hidden bg-[#05130f]/80">
      <PhaseBanner room={room} onOpenTerms={onOpenTerms} onOpenGuide={onOpenGuide} />
      <main className="min-h-0 flex-1 overflow-y-auto overflow-x-clip px-4 pb-8 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 py-1 text-xs text-white/45 transition active:text-white/80"
        >
          <ArrowLeft size={14} />
          返回首页
        </button>

        <p className="mt-4 text-[11px] font-medium tracking-[0.2em] text-gold-300/70">
          CHECK IN · {room.roomId}
        </p>
        <h1 className="mt-1.5 text-2xl font-bold text-white">选择空座位入座</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-white/50">
          你好，<span className="font-semibold text-white/85">{viewerNickname}</span>
          。点击一个空座位完成打卡入座
          {room.phase !== 'WAITING'
            ? '；当前牌局进行中，新入座将在下一局开始时加入。'
            : '。'}
        </p>

        {full && (
          <p className="mt-3 rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-200">
            房间已满，暂时无法加入。请让房主腾出座位，或返回首页。
          </p>
        )}

        <div className="table-felt mt-4 rounded-[28px] border border-white/10 p-3 shadow-felt">
          <div className="grid grid-cols-2 gap-2.5">
            {room.seats.map((id, seat) => {
              const occupant = id ? room.players[id] : null;
              if (occupant) {
                return (
                  <div
                    key={seat}
                    className="flex min-h-[78px] flex-col justify-center rounded-2xl border border-white/[0.06] bg-black/20 px-3 py-3"
                  >
                    <p className="text-[10px] text-white/30">座位 {seat + 1}</p>
                    <p className="mt-1.5 truncate text-sm font-medium text-white/45">
                      {occupant.nickname}
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/25">已入座</p>
                  </div>
                );
              }
              return (
                <button
                  key={seat}
                  type="button"
                  disabled={full}
                  onClick={() => onPickSeat(seat)}
                  className="flex min-h-[78px] flex-col justify-center rounded-2xl border border-dashed border-gold-300/35 bg-gold-300/[0.06] px-3 py-3 text-left transition active:scale-[0.98] disabled:opacity-40"
                >
                  <span className="text-[10px] text-white/35">座位 {seat + 1}</span>
                  <span className="mt-1.5 text-sm font-semibold text-gold-200">
                    空位 · 点击入座
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-3 text-center text-[11px] leading-relaxed text-white/30">
          房间号 <span className="room-code text-white/55">{room.roomId}</span> · 桌位数{' '}
          {room.seatCount} 人
        </p>
      </main>
    </div>
  );
}

function LocalDebugBar({
  room,
  viewerId,
  onSwitchViewer,
  onAddDemoPlayers,
  onGoHome,
}: {
  room: RoomState;
  viewerId: string;
  onSwitchViewer: (playerId: string) => void;
  onAddDemoPlayers: () => void;
  onGoHome: () => void;
}) {
  const seated = getSeatedEntries(room);
  const target = Math.min(4, room.seatCount);
  const canAdd = room.phase === 'WAITING' && seated.length < target;
  const addLabel = seated.length >= target ? `已有 ${seated.length} 人` : `补到 ${target} 人`;

  return (
    <div className="mx-4 mt-2.5 rounded-2xl border border-dashed border-gold-300/20 bg-gold-300/[0.035] px-2.5 py-2">
      <div className="flex items-center gap-1.5">
        <FlaskConical size={13} className="shrink-0 text-gold-300" />
        <span className="shrink-0 text-[10px] font-medium text-gold-200/80">本地演示</span>
        <select
          aria-label="切换视角"
          value={viewerId}
          onChange={(event) => onSwitchViewer(event.target.value)}
          className="h-8 min-w-0 flex-1 rounded-lg border border-white/10 bg-ink-900 px-2 text-[11px] text-white/85 outline-none focus:border-gold-400/50"
        >
          {seated.map(({ seat, player }) => (
            <option key={player.id} value={player.id}>
              {seat + 1}号 · {player.nickname}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!canAdd}
          onClick={onAddDemoPlayers}
          title={canAdd ? '添加演示玩家到空座位' : '等待开局阶段才能补齐演示玩家'}
          className="inline-flex h-8 shrink-0 items-center rounded-lg bg-gold-400/90 px-2.5 text-[11px] font-semibold text-ink-950 transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35"
        >
          {addLabel}
        </button>
        <button
          type="button"
          aria-label="返回首页（不退出房间）"
          title="返回首页（不退出房间）"
          onClick={onGoHome}
          className="icon-btn !h-8 !w-8 !rounded-lg"
        >
          <Home size={14} />
        </button>
      </div>
      <p className="mt-1.5 text-[10px] leading-relaxed text-white/30">
        切换视角模拟不同玩家屏幕；开启一局前可先补到 4 人。
      </p>
    </div>
  );
}

export function RoomPage({
  room,
  viewerId,
  viewerNickname,
  muted,
  localMode,
  onAction,
  onStartNextHand,
  onAdvanceRunout,
  onMovePlayer,
  onRemovePlayer,
  onTransferOwner,
  onSetSittingOut,
  onSeatViewer,
  onCancelJoin,
  onLeaveRoom,
  onSwitchViewer,
  onAddDemoPlayers,
  onGoHome,
  onToggleMuted,
}: RoomPageProps) {
  const viewer = room.players[viewerId] ?? null;
  const [inviteOpen, setInviteOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmConfig | null>(null);
  const [dismissedWinKey, setDismissedWinKey] = useState<string | null>(null);

  useWakeLock(true);
  useTurnAlert(room, viewer ? viewer.id : null, muted);

  useEffect(() => {
    const handler = () => unlockAudio();
    window.addEventListener('pointerdown', handler, { once: true });
    return () => window.removeEventListener('pointerdown', handler);
  }, []);

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}?room=${room.roomId}`;
  }, [room.roomId]);

  if (!viewer) {
    return (
      <>
        <PendingSeatPicker
          room={room}
          viewerNickname={viewerNickname}
          onPickSeat={onSeatViewer}
          onCancel={onCancelJoin}
          onOpenTerms={() => setTermsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
        />
        <TermsSheet open={termsOpen} onClose={() => setTermsOpen(false)} />
        <GameGuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} />
      </>
    );
  }

  const isOwner = room.ownerId === viewer.id;
  const activePhase = ACTIVE_PHASES.includes(room.phase);
  const actor = room.currentActorId ? room.players[room.currentActorId] ?? null : null;
  const canAct = activePhase && !room.runoutPending && actor !== null;
  const viewerActing = canAct && actor !== null && actor.id === viewer.id;
  const ownerProxy = canAct && actor !== null && isOwner && actor.id !== viewer.id;
  const eligibleCount = getEligiblePlayers(room).length;
  const canStart = canStartNextHand(room);
  const seatedCount = room.seats.filter(Boolean).length;
  const winKey = room.winnerId ? `${room.handNumber}:${room.winnerId}` : null;
  const showWinModal =
    room.phase === 'SHOWDOWN' && Boolean(room.winnerMessage) && winKey !== dismissedWinKey;

  const phaseCenter = (() => {
    if (room.phase === 'WAITING') {
      return eligibleCount < 2 ? '等待更多玩家入座' : '等待房主开始牌局';
    }
    if (room.phase === 'SHOWDOWN') {
      if (room.winnerId && room.players[room.winnerId]) {
        return `本局结束 · ${room.players[room.winnerId].nickname} 获胜`;
      }
      return '摊牌结算 · 请亮牌比大小';
    }
    if (room.runoutPending) return '全下跑马 · 等待房主亮公共牌';
    if (actor) return `当前行动：${actor.nickname}`;
    return '等待下一步';
  })();

  let viewerTag: { text: string; className: string } | null = null;
  if (viewer.pendingJoin) {
    viewerTag = {
      text: '下局加入',
      className: 'border-emerald-300/25 bg-emerald-400/10 text-emerald-100/75',
    };
  } else if (viewer.sitOutNextHand) {
    viewerTag =
      viewer.status === 'SITTING_OUT'
        ? { text: '暂离中', className: 'border-white/10 bg-white/[0.05] text-white/55' }
        : {
            text: '下局暂离',
            className: 'border-amber-300/25 bg-amber-300/10 text-amber-100/80',
          };
  } else if (viewer.status === 'SITTING_OUT') {
    viewerTag = {
      text: '下局归队',
      className: 'border-emerald-300/25 bg-emerald-400/10 text-emerald-100/75',
    };
  }

  const sitOutButtonLabel = viewer.pendingJoin
    ? null
    : viewer.sitOutNextHand
      ? viewer.status === 'SITTING_OUT'
        ? '归队'
        : '取消暂离'
      : viewer.status === 'SITTING_OUT'
        ? null
        : '暂离';

  const askRestart = () => {
    if (!canStart) return;
    setConfirm({
      title: '重新开始牌局？',
      message: '当前这一手会立即作废，所有在局玩家重置，庄家顺时针轮转并直接进入下一局。此操作无法撤销。',
      confirmLabel: '重新开始',
      tone: 'danger',
      onConfirm: () => {
        setConfirm(null);
        onStartNextHand();
      },
    });
  };

  const askLeave = () => {
    const message = isOwner
      ? '退出后，房主会交给原座位顺时针下一位仍在座且未暂离的玩家；如果没有人可以接任，房间会直接解散并删除。'
      : activePhase
        ? '退出后会立即离开座位并跳过本局后续行动，而且无法再回到这个房间的座位。'
        : '退出后会立即离开座位，而且无法再回到这个房间的座位。';
    setConfirm({
      title: '退出房间？',
      message,
      confirmLabel: '退出房间',
      tone: 'danger',
      onConfirm: () => {
        setConfirm(null);
        onLeaveRoom();
      },
    });
  };

  const askTransfer = (player: Player) => {
    setConfirm({
      title: `把房主转给「${player.nickname}」？`,
      message: '转移后对方立即成为新房主，你会失去管理座位、重新开始和代操作等房主权限。',
      confirmLabel: '确认转移',
      tone: 'primary',
      onConfirm: () => {
        setConfirm(null);
        onTransferOwner(player.id);
      },
    });
  };

  const askRemove = (player: Player) => {
    setConfirm({
      title: `移出「${player.nickname}」？`,
      message: activePhase
        ? '对方会立即离开座位并跳过本局后续行动，也不会进入下一局。此操作无法撤销。'
        : '对方会立即离开座位。此操作无法撤销。',
      confirmLabel: '移出',
      tone: 'danger',
      onConfirm: () => {
        setConfirm(null);
        onRemovePlayer(player.id);
      },
    });
  };

  const restartLink = isOwner ? (
    <button
      type="button"
      disabled={!canStart}
      onClick={askRestart}
      title={canStart ? '作废当前手牌并直接进入下一局' : '至少需要 2 名可参与玩家'}
      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium text-white/40 transition hover:bg-white/[0.04] hover:text-white/75 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-25"
    >
      <RotateCcw size={13} />
      重新开始
    </button>
  ) : null;

  let footerContent: ReactNode;

  if (room.phase === 'WAITING') {
    footerContent = isOwner ? (
      <>
        <div className="mb-2 flex items-center text-[11px] text-white/35">
          <span>房主操作</span>
          <span className="ml-auto">{eligibleCount} 人可参与</span>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={!canStart}
          onClick={onStartNextHand}
        >
          <Play size={17} fill="currentColor" />
          开始牌局
        </button>
        {!canStart && (
          <p className="mt-2 text-center text-[11px] leading-relaxed text-amber-200/60">
            至少需要 2 名可参与玩家（暂离玩家不计入）
          </p>
        )}
      </>
    ) : (
      <FooterStatus
        title="等待房主开始牌局"
        sub={
          eligibleCount < 2
            ? `当前 ${eligibleCount} 人可参与，至少 2 人才能开局`
            : '请准备好实体扑克和筹码，听房主口令'
        }
      />
    );
  } else if (room.phase === 'SHOWDOWN') {
    footerContent = isOwner ? (
      <>
        {room.winnerMessage && (
          <p className="mb-2.5 text-center text-xs font-medium leading-relaxed text-gold-200/85">
            {room.winnerMessage}
          </p>
        )}
        <button
          type="button"
          className="btn-primary"
          disabled={!canStart}
          onClick={onStartNextHand}
        >
          <Play size={17} fill="currentColor" />
          下一局
        </button>
        {!canStart && (
          <p className="mt-2 text-center text-[11px] leading-relaxed text-amber-200/60">
            至少需要 2 名可参与玩家才能开始下一局
          </p>
        )}
      </>
    ) : (
      <FooterStatus
        title="等待房主点击「下一局」"
        sub="下一局庄家会顺时针轮转，请等房主口令再发牌"
      />
    );
  } else if (room.runoutPending) {
    footerContent = isOwner ? (
      <>
        <button type="button" className="btn-primary" onClick={onAdvanceRunout}>
          <ChevronRight size={18} />
          进入下一阶段（亮公共牌）
        </button>
        {restartLink}
      </>
    ) : (
      <FooterStatus
        title="全下跑马中"
        sub="等待房主点击「进入下一阶段（亮公共牌）」逐步亮牌"
      />
    );
  } else if (viewerActing) {
    footerContent = (
      <>
        <div className="mb-2 flex items-center gap-2">
          <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-gold-300" />
          <span className="text-xs font-semibold text-gold-200">轮到你行动</span>
          <span className="ml-auto text-[11px] text-white/35">
            阶段：{PHASE_LABELS[room.phase]}
          </span>
        </div>
        <ActionButtons onAction={onAction} />
        {restartLink}
      </>
    );
  } else if (ownerProxy && actor) {
    footerContent = (
      <>
        <div className="mb-2.5 flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gold-300/25 bg-gold-300/10 text-gold-300">
            <UserCog size={16} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-gold-200">
              代「{actor.nickname}」操作
            </p>
            <p className="mt-0.5 text-[10px] text-white/35">
              当前行动人：{actor.nickname} · 房主可代为点击
            </p>
          </div>
        </div>
        <ActionButtons onAction={onAction} />
        {restartLink}
      </>
    );
  } else {
    footerContent = (
      <FooterStatus
        title={actor ? `等待 ${actor.nickname} 行动` : '等待下一步'}
        sub="轮到你时，手机会响铃并震动提醒"
      />
    );
  }

  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-[520px] flex-col overflow-hidden bg-[#05130f]/85 shadow-[0_0_80px_rgba(0,0,0,0.55)]">
      <PhaseBanner
        room={room}
        onOpenTerms={() => setTermsOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
      />

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-clip">
        <div className="px-4 pt-3">
        <div className="flex items-center gap-2">
          <div className="flex items-baseline gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
            <span className="text-[10px] text-white/40">房间</span>
            <span className="room-code text-base font-bold text-white">{room.roomId}</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              className="icon-btn"
              aria-label="邀请入座"
              title="邀请入座"
              onClick={() => setInviteOpen(true)}
            >
              <QrCode size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={muted ? '开启提示音' : '静音'}
              title={muted ? '开启提示音' : '静音'}
              onClick={onToggleMuted}
            >
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            {isOwner && (
              <button
                type="button"
                className="icon-btn"
                aria-label="座位与房主管理"
                title="座位与房主管理"
                onClick={() => setManageOpen(true)}
              >
                <Settings size={17} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label="退出房间"
              title="退出房间"
              onClick={askLeave}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2 text-xs">
          <span className="text-white/35">我是</span>
          <span className="flex min-w-0 items-center gap-1.5 font-medium text-white/90">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.07] text-[10px] text-white/80">
              {Array.from(viewer.nickname.trim())[0] ?? '?'}
            </span>
            <span className="max-w-[120px] truncate">{viewer.nickname}</span>
          </span>
          {isOwner && (
            <span className="text-[10px] font-medium text-gold-300">房主</span>
          )}
          {viewerTag && (
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${viewerTag.className}`}
            >
              {viewerTag.text}
            </span>
          )}
          {sitOutButtonLabel && (
            <button
              type="button"
              onClick={() => onSetSittingOut(viewer.id, !viewer.sitOutNextHand)}
              className="ml-auto shrink-0 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-white/60 transition active:scale-[0.97] active:bg-white/[0.08]"
            >
              {sitOutButtonLabel}
            </button>
          )}
        </div>
      </div>

      {localMode && (
        <LocalDebugBar
          room={room}
          viewerId={viewer.id}
          onSwitchViewer={onSwitchViewer}
          onAddDemoPlayers={onAddDemoPlayers}
          onGoHome={onGoHome}
        />
      )}

      <main className="flex-1 px-4 pb-4 pt-3">
        <section className="table-felt relative overflow-hidden rounded-[28px] border border-white/10 p-3 shadow-felt">
          <div className="mb-2.5 flex items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[10px] tracking-[0.18em] text-white/30">牌桌状态</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-white">{phaseCenter}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[11px] text-white/45">
                {seatedCount} / {room.seatCount} 人
              </p>
              <p className="mt-0.5 text-[10px] text-white/30">顺时针 ↓</p>
            </div>
          </div>

          <ul className="space-y-2" aria-label="牌桌座位">
            {room.seats.map((_, seatIndex) => (
              <SeatRow
                key={seatIndex}
                room={room}
                seatIndex={seatIndex}
                viewerId={viewer.id}
              />
            ))}
          </ul>
        </section>

        <p className="mt-3 px-2 text-center text-[10px] leading-relaxed text-white/25">
          本工具不发放虚拟牌、不计算筹码；请按顶部横幅提示操作实体扑克。
        </p>
        </main>
      </div>

      <footer className="z-40 shrink-0 border-t border-white/10 bg-[#07130f]/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 shadow-[0_-16px_40px_-24px_rgba(0,0,0,0.9)] backdrop-blur-md">
        {footerContent}
      </footer>

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        roomId={room.roomId}
        inviteUrl={inviteUrl}
        localMode={localMode}
      />

      <ManageSeatsSheet
        open={manageOpen}
        room={room}
        viewerId={viewer.id}
        onClose={() => setManageOpen(false)}
        onMove={onMovePlayer}
        onToggleSitOut={onSetSittingOut}
        onRequestTransfer={askTransfer}
        onRequestRemove={askRemove}
      />

      <TermsSheet open={termsOpen} onClose={() => setTermsOpen(false)} />
      <GameGuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} />

      <Modal
        open={showWinModal}
        onClose={() => winKey && setDismissedWinKey(winKey)}
        variant="center"
        zClass="z-[65]"
      >
        <div className="animate-fade-up overflow-hidden rounded-3xl border border-gold-400/30 bg-ink-800 shadow-2xl">
          <div className="px-6 pb-6 pt-7 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold-400/35 bg-gold-400/15 text-gold-300">
              <Trophy size={26} />
            </div>
            <p className="mt-4 text-[10px] font-medium tracking-[0.32em] text-gold-300/65">
              HAND OVER
            </p>
            <h2 className="mt-1.5 text-xl font-bold text-white">本局结束</h2>
            <p className="mt-3 text-[15px] font-semibold leading-relaxed text-white/90">
              {room.winnerMessage}
            </p>
          </div>
          <div className="border-t border-white/10 p-4">
            <button
              type="button"
              className="btn-primary"
              onClick={() => winKey && setDismissedWinKey(winKey)}
            >
              知道了
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog config={confirm} onCancel={() => setConfirm(null)} />
    </div>
  );
}
