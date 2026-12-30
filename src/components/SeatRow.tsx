import { getPlayerPositions, type RoomState } from '../engine/pokerStateMachine';

const POSITION_STYLES: Record<'BTN' | 'SB' | 'BB' | 'UTG', string> = {
  BTN: 'bg-white text-ink-950',
  SB: 'bg-sky-500 text-white',
  BB: 'bg-amber-400 text-ink-950',
  UTG: 'bg-red-500 text-white',
};

function initialsOf(nickname: string): string {
  const characters = Array.from(nickname.trim());
  return characters[0] ?? '?';
}

function statusChips(
  player: RoomState['players'][string],
): Array<{ label: string; className: string }> {
  const chips: Array<{ label: string; className: string }> = [];
  if (player.status === 'ALL_IN') {
    chips.push({ label: 'ALL-IN', className: 'bg-purple-500 text-white' });
  } else if (player.status === 'FOLDED') {
    chips.push({ label: '已弃牌', className: 'bg-white/10 text-white/55' });
  } else if (player.status === 'SITTING_OUT') {
    if (player.pendingJoin) {
      chips.push({
        label: '下局加入',
        className: 'border border-emerald-300/25 bg-emerald-400/10 text-emerald-100/75',
      });
    } else if (player.sitOutNextHand) {
      chips.push({
        label: '暂离',
        className: 'border border-white/10 bg-white/[0.05] text-white/50',
      });
    } else {
      chips.push({
        label: '下局归队',
        className: 'border border-emerald-300/25 bg-emerald-400/10 text-emerald-100/75',
      });
    }
  } else if (player.sitOutNextHand) {
    chips.push({
      label: '下局暂离',
      className: 'border border-amber-300/25 bg-amber-300/10 text-amber-100/80',
    });
  }
  return chips;
}

export function SeatRow({
  room,
  seatIndex,
  viewerId,
}: {
  room: RoomState;
  seatIndex: number;
  viewerId: string;
}) {
  const playerId = room.seats[seatIndex];
  const player = playerId ? room.players[playerId] : null;

  if (!playerId || !player) {
    return (
      <li className="flex min-h-[58px] items-center justify-between rounded-2xl border border-dashed border-white/10 bg-black/10 px-4 text-xs text-white/30">
        <span>座位 {seatIndex + 1}</span>
        <span>空位</span>
      </li>
    );
  }

  const positions = getPlayerPositions(room, playerId);
  const isActor = room.currentActorId === playerId;
  const isViewer = playerId === viewerId;
  const isOwner = room.ownerId === playerId;
  const isFolded = player.status === 'FOLDED';
  const isAllIn = player.status === 'ALL_IN';
  const isOut = player.status === 'SITTING_OUT';
  const dimmed = isFolded || isOut;
  const status = statusChips(player);

  let tone = 'border-white/10 bg-ink-900/65';
  if (isActor) {
    tone = 'animate-actor-breathe border-gold-400/80 bg-[#17241c]';
  } else if (isAllIn) {
    tone = 'border-purple-400/35 bg-purple-500/[0.09]';
  } else if (isOut) {
    tone = 'border-white/[0.06] bg-black/15';
  } else if (isFolded) {
    tone = 'border-white/[0.05] bg-black/10';
  }

  return (
    <li
      aria-current={isActor ? 'true' : undefined}
      className={`flex items-center gap-2.5 rounded-2xl border px-2.5 py-2.5 transition-colors ${tone} ${
        dimmed ? 'opacity-55' : ''
      }`}
    >
      <span className="w-4 shrink-0 text-center font-mono text-[11px] text-white/25">
        {seatIndex + 1}
      </span>
      <span
        aria-hidden="true"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${
          isActor
            ? 'border-gold-300/50 bg-gold-400/20 text-gold-100'
            : isAllIn
              ? 'border-purple-300/35 bg-purple-400/15 text-purple-100'
              : 'border-white/10 bg-white/[0.07] text-white/80'
        }`}
      >
        {initialsOf(player.nickname)}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`truncate text-[15px] font-semibold ${
              dimmed ? 'text-white/55 line-through decoration-white/20' : 'text-white'
            }`}
          >
            {player.nickname}
          </span>
          {isOwner && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-gold-400/10 px-1 py-0.5 text-[10px] font-medium text-gold-300">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-2.5 w-2.5 fill-current">
                <path d="M3 18h18v2H3v-2Zm0-9 5 3 4-7 4 7 5-3-2 8H5L3 9Z" />
              </svg>
              房主
            </span>
          )}
          {isViewer && (
            <span className="shrink-0 rounded-md border border-sky-300/25 bg-sky-400/10 px-1.5 py-px text-[10px] font-medium text-sky-200">
              你
            </span>
          )}
          {isActor && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-gold-300">
              <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-gold-300" />
              行动中
            </span>
          )}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {positions.map((position) => (
            <span
              key={position}
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-wide ${POSITION_STYLES[position]}`}
            >
              {position}
            </span>
          ))}
          {status.map((chip) => (
            <span
              key={chip.label}
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${chip.className}`}
            >
              {chip.label}
            </span>
          ))}
          {positions.length === 0 && status.length === 0 && !dimmed && (
            <span className="text-[10px] text-white/25">在局</span>
          )}
        </div>
      </div>
    </li>
  );
}
