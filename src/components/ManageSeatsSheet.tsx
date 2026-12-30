import { ChevronDown, ChevronUp, Crown, Pause, UserMinus, X } from 'lucide-react';
import type { Player, RoomState } from '../engine/pokerStateMachine';
import { Modal } from './ui';

interface ManageSeatsSheetProps {
  open: boolean;
  room: RoomState;
  viewerId: string;
  onClose: () => void;
  onMove: (playerId: string, direction: -1 | 1) => void;
  onToggleSitOut: (playerId: string, sitOut: boolean) => void;
  onRequestTransfer: (player: Player) => void;
  onRequestRemove: (player: Player) => void;
}

function rowTag(player: Player): string | null {
  if (player.status === 'SITTING_OUT') {
    if (player.pendingJoin && !player.sitOutNextHand) return '下局加入';
    return player.sitOutNextHand ? '暂离' : '下局归队';
  }
  if (player.sitOutNextHand) return '下局暂离';
  return null;
}

export function ManageSeatsSheet({
  open,
  room,
  viewerId,
  onClose,
  onMove,
  onToggleSitOut,
  onRequestTransfer,
  onRequestRemove,
}: ManageSeatsSheetProps) {
  if (!open) return null;

  const seated = room.seats
    .map((id, seat) => (id && room.players[id] ? { seat, player: room.players[id] } : null))
    .filter((item): item is { seat: number; player: Player } => item !== null);

  return (
    <Modal open onClose={onClose} variant="sheet" zClass="z-[55]">
      <div className="flex max-h-[86dvh] animate-fade-up flex-col rounded-t-3xl border border-white/10 bg-ink-800 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div>
            <h2 className="text-lg font-semibold text-white">座位与房主管理</h2>
            <p className="mt-1 text-xs leading-relaxed text-white/45">
              上移 / 下移调整顺时针座次；暂离、归队从下一局生效，移出立即生效。
            </p>
          </div>
          <button type="button" className="icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 pb-2">
          {seated.map(({ seat, player }) => {
            const isSelf = player.id === viewerId;
            const isOwnerRow = player.id === room.ownerId;
            const tag = rowTag(player);

            return (
              <div
                key={player.id}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/25 font-mono text-[11px] text-white/50">
                    {seat + 1}
                  </span>
                  <span className="min-w-0 truncate text-sm font-semibold text-white">
                    {player.nickname}
                  </span>
                  {isOwnerRow && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-gold-400/10 px-1.5 py-0.5 text-[10px] font-medium text-gold-300">
                      <Crown size={11} />
                      房主
                    </span>
                  )}
                  {isSelf && (
                    <span className="shrink-0 rounded-md border border-sky-300/25 bg-sky-400/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-200">
                      你
                    </span>
                  )}
                  {tag && (
                    <span className="ml-auto shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/55">
                      {tag}
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className="manage-btn"
                    aria-label={`${player.nickname} 上移`}
                    onClick={() => onMove(player.id, -1)}
                  >
                    <ChevronUp size={13} />
                    上移
                  </button>
                  <button
                    type="button"
                    className="manage-btn"
                    aria-label={`${player.nickname} 下移`}
                    onClick={() => onMove(player.id, 1)}
                  >
                    <ChevronDown size={13} />
                    下移
                  </button>
                  <button
                    type="button"
                    className="manage-btn"
                    onClick={() => onToggleSitOut(player.id, !player.sitOutNextHand)}
                  >
                    <Pause size={12} />
                    {player.sitOutNextHand ? '取消暂离' : '设为暂离'}
                  </button>
                  {!isOwnerRow && (
                    <button
                      type="button"
                      className="manage-btn"
                      disabled={player.status === 'SITTING_OUT'}
                      title={player.status === 'SITTING_OUT' ? '暂离玩家不能接任房主' : '手动转移房主'}
                      onClick={() => onRequestTransfer(player)}
                    >
                      <Crown size={12} />
                      设为房主
                    </button>
                  )}
                  {!isOwnerRow && (
                    <button
                      type="button"
                      className="manage-btn border-red-400/20 text-red-200/80 hover:bg-red-400/10"
                      onClick={() => onRequestRemove(player)}
                    >
                      <UserMinus size={13} />
                      移出
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+18px)] pt-3 sm:pb-5">
          <p className="text-center text-[11px] leading-relaxed text-white/30">
            房主退出时，房主会交给顺时针下一位仍在座且未暂离的玩家；无人可接任则房间解散。
          </p>
        </div>
      </div>
    </Modal>
  );
}
