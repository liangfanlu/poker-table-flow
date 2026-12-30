import type { ActionType } from '../engine/pokerStateMachine';

const ACTIONS: Array<{
  type: ActionType;
  label: string;
  sublabel: string;
  className: string;
}> = [
  {
    type: 'CHECK_CALL',
    label: '过牌 / 跟注',
    sublabel: 'Check / Call',
    className: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-50 active:bg-emerald-500/25',
  },
  {
    type: 'RAISE',
    label: '加注',
    sublabel: 'Raise',
    className: 'border-amber-200/60 bg-gold-400 text-ink-950 active:bg-gold-300',
  },
  {
    type: 'ALL_IN',
    label: '全下',
    sublabel: 'All-in',
    className: 'border-purple-300/40 bg-purple-500 text-white active:bg-purple-400',
  },
  {
    type: 'FOLD',
    label: '弃牌',
    sublabel: 'Fold',
    className: 'border-white/10 bg-white/[0.06] text-white/75 active:bg-white/[0.12]',
  },
];

export function ActionButtons({ onAction }: { onAction: (action: ActionType) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {ACTIONS.map((action) => (
        <button
          key={action.type}
          type="button"
          onClick={() => onAction(action.type)}
          className={`flex min-h-[62px] flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center transition active:scale-[0.98] ${action.className}`}
        >
          <span className="text-[16px] font-bold leading-tight">{action.label}</span>
          <span
            className={`mt-0.5 text-[10px] font-medium leading-none ${
              action.type === 'RAISE' ? 'text-ink-950/55' : 'text-current opacity-55'
            }`}
          >
            {action.sublabel}
          </span>
        </button>
      ))}
    </div>
  );
}
