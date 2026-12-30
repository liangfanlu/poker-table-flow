import { BookOpen, CircleHelp } from 'lucide-react';
import { ACTIVE_PHASES, getPhaseBanner, PHASE_LABELS, type RoomState } from '../engine/pokerStateMachine';

interface PhaseBannerProps {
  room: RoomState;
  onOpenTerms?: () => void;
  onOpenGuide?: () => void;
}

export function PhaseBanner({ room, onOpenTerms, onOpenGuide }: PhaseBannerProps) {
  const active = ACTIVE_PHASES.includes(room.phase);
  const banner = getPhaseBanner(room);
  const waiting = room.phase === 'WAITING';

  return (
    <header className="shrink-0 px-3 pb-1 pt-[calc(env(safe-area-inset-top)+10px)]">
      <div
        className={`rounded-2xl border px-3.5 py-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] backdrop-blur-md ${
          active
            ? 'border-gold-400/35 bg-[#0b2019]/95'
            : waiting
              ? 'border-white/10 bg-[#081713]/95'
              : 'border-white/10 bg-[#0a1c16]/95'
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                active ? 'bg-gold-400 text-ink-950' : 'bg-white/10 text-white/70'
              }`}
            >
              {active && (
                <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-ink-950" />
              )}
              {PHASE_LABELS[room.phase]}
            </span>
            <span className="shrink-0 whitespace-nowrap text-[11px] text-white/45">
              {room.handNumber > 0 ? `第 ${room.handNumber} 手` : '尚未开局'}
            </span>
            <span className="hidden min-w-0 truncate whitespace-nowrap text-[11px] text-white/40 min-[350px]:inline">
              盲注 <span className="font-medium text-white/70">{room.blindText}</span>
            </span>
          </div>
          {(onOpenTerms || onOpenGuide) && (
            <div className="flex shrink-0 items-center gap-1">
              {onOpenGuide && (
                <button
                  type="button"
                  aria-label="游戏介绍"
                  title="游戏介绍"
                  onClick={onOpenGuide}
                  className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.05] px-2 text-[11px] font-medium text-white/70 transition hover:bg-white/[0.1] hover:text-white active:scale-95"
                >
                  <BookOpen size={12} />
                  介绍
                </button>
              )}
              {onOpenTerms && (
                <button
                  type="button"
                  aria-label="专业术语说明"
                  title="专业术语说明"
                  onClick={onOpenTerms}
                  className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.05] px-2 text-[11px] font-medium text-white/70 transition hover:bg-white/[0.1] hover:text-white active:scale-95"
                >
                  <CircleHelp size={12} />
                  术语
                </button>
              )}
            </div>
          )}
        </div>
        <p className="mt-2 text-[15px] font-semibold leading-relaxed tracking-wide text-white">
          {banner}
        </p>
      </div>
    </header>
  );
}
