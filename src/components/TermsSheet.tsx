import { CircleHelp, X } from 'lucide-react';
import { Modal } from './ui';

interface TermItem {
  term: string;
  en?: string;
  desc: string;
  badgeClass: string;
}

interface TermGroup {
  title: string;
  items: TermItem[];
}

const NEUTRAL_BADGE = 'border border-white/10 bg-white/[0.06] text-white/75';
const PHASE_BADGE = 'border border-gold-300/25 bg-gold-300/10 text-gold-100';

const TERM_GROUPS: TermGroup[] = [
  {
    title: '位置与盲注',
    items: [
      {
        term: 'BTN',
        en: '庄家位 · Button',
        badgeClass: 'bg-white text-ink-950',
        desc: '本局坐庄的玩家。每开新一局，庄家顺时针轮到下一位可参与玩家；2 人单挑时 BTN 同时是小盲。',
      },
      {
        term: 'SB',
        en: '小盲 · Small Blind',
        badgeClass: 'bg-sky-500 text-white',
        desc: '庄家顺时针下一位，翻牌前先下小盲。2 人单挑时由 BTN 兼任。',
      },
      {
        term: 'BB',
        en: '大盲 · Big Blind',
        badgeClass: 'bg-amber-400 text-ink-950',
        desc: '小盲顺时针下一位，翻牌前下大盲。三人及以上时，翻牌后从庄家顺时针第一位仍在局的玩家开始行动。',
      },
      {
        term: 'UTG',
        en: '枪口 · Under the Gun',
        badgeClass: 'bg-red-500 text-white',
        desc: '大盲顺时针下一位，翻牌前第一个行动。3 人局时庄家同时是 UTG，会同时显示 BTN 和 UTG 两个徽章。',
      },
      {
        term: '单挑',
        en: 'Heads-Up',
        badgeClass: NEUTRAL_BADGE,
        desc: '只有 2 人参与：BTN 同时是 SB，另一位是 BB；翻牌前 BTN/SB 先行动，翻牌后 BB 先行动。',
      },
    ],
  },
  {
    title: '玩家状态与标记',
    items: [
      {
        term: 'ACTIVE',
        en: '正常在局',
        badgeClass: 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-100',
        desc: '可以正常行动。一轮行动结束时，所有 ACTIVE 玩家都已行动，就会自动进入下一阶段。',
      },
      {
        term: 'FOLDED',
        en: '已弃牌',
        badgeClass: 'bg-white/10 text-white/65',
        desc: '已放弃本局手牌，后续自动跳过；下一局恢复正常参与。',
      },
      {
        term: 'ALL_IN',
        en: '全下',
        badgeClass: 'bg-purple-500 text-white',
        desc: '本局不再行动，但保留到摊牌；其他玩家仍需决定跟注或弃牌。',
      },
      {
        term: 'SITTING_OUT',
        en: '暂离',
        badgeClass: 'border border-white/10 bg-white/[0.04] text-white/55',
        desc: '下一局不参与发牌、下盲和轮庄，座位保留。暂离后不会自动回来，必须手动归队；归队也从下一局生效。',
      },
      {
        term: '下局标记',
        en: '下局加入 / 下局暂离 / 下局归队',
        badgeClass: NEUTRAL_BADGE,
        desc: '局中入座的新玩家显示「下局加入」，本局旁观、下一局自动参与；设置暂离或归队后，会先提示从下一局生效，当前手牌不受影响。',
      },
    ],
  },
  {
    title: '牌局阶段',
    items: [
      {
        term: 'WAITING',
        en: '等待开局',
        badgeClass: 'bg-white/10 text-white/65',
        desc: '房间等待房主点击「开始牌局」，或等待进入下一局。',
      },
      {
        term: 'PREFLOP',
        en: '翻牌前',
        badgeClass: PHASE_BADGE,
        desc: '每人发 2 张底牌；SB 下小盲、BB 下大盲，从 UTG 开始行动（单挑由 BTN/SB 先行动）。',
      },
      {
        term: 'FLOP',
        en: '翻牌圈',
        badgeClass: PHASE_BADGE,
        desc: '先销 1 张牌，再亮出 3 张公共牌；翻牌后从庄家顺时针第一位 ACTIVE 玩家开始行动。',
      },
      {
        term: 'TURN',
        en: '转牌圈',
        badgeClass: PHASE_BADGE,
        desc: '先销 1 张牌，再亮出第 4 张公共牌。',
      },
      {
        term: 'RIVER',
        en: '河牌圈',
        badgeClass: PHASE_BADGE,
        desc: '先销 1 张牌，再亮出第 5 张公共牌；行动轮结束后进入摊牌结算。',
      },
      {
        term: 'SHOWDOWN',
        en: '摊牌结算',
        badgeClass: 'bg-white/10 text-white/65',
        desc: '剩余未弃牌的玩家亮牌比大小。房主点击「下一局」后，庄家顺时针轮转。',
      },
    ],
  },
  {
    title: '行动与流程术语',
    items: [
      {
        term: '过牌 / 跟注',
        en: 'Check / Call',
        badgeClass: 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-100',
        desc: '不弃牌：无人下注时过牌，有人下注时跟注。工具只记录你已行动，不计算下注金额。',
      },
      {
        term: '加注',
        en: 'Raise',
        badgeClass: 'bg-gold-400 text-ink-950',
        desc: '提高下注额；点击后，其他仍在局的玩家需要再轮一圈决定跟注、加注或弃牌。',
      },
      {
        term: '全下',
        en: 'All-in',
        badgeClass: 'bg-purple-500 text-white',
        desc: '投入全部筹码；标记为 ALL-IN，本局不再请求其行动。',
      },
      {
        term: '弃牌',
        en: 'Fold',
        badgeClass: 'bg-white/10 text-white/65',
        desc: '放弃本局手牌，后续轮次自动跳过。',
      },
      {
        term: '底牌',
        en: 'Hole Cards',
        badgeClass: NEUTRAL_BADGE,
        desc: '开局时每人发的 2 张私有牌，由玩家自己查看，工具不记录也不显示牌面。',
      },
      {
        term: '公共牌',
        en: 'Community Cards',
        badgeClass: NEUTRAL_BADGE,
        desc: '桌面中央所有人共用的牌，共 5 张：翻牌圈 3 张、转牌圈 1 张、河牌圈 1 张。',
      },
      {
        term: '销牌',
        en: 'Burn',
        badgeClass: NEUTRAL_BADGE,
        desc: '发公共牌前先从牌堆弃置 1 张牌。按顶部横幅提示在线下用实体牌操作，工具不参与发牌。',
      },
      {
        term: '全下跑马',
        en: 'Runout',
        badgeClass: NEUTRAL_BADGE,
        desc: '一轮行动结束后，若 ACTIVE 玩家 ≤ 1 人、但 ACTIVE + ALL_IN 玩家 ≥ 2 人，就不再请求下注；由房主逐步点击「进入下一阶段（亮公共牌）」推进到摊牌。',
      },
      {
        term: '提前结束',
        en: 'Fold Win',
        badgeClass: NEUTRAL_BADGE,
        desc: '其余玩家均已弃牌、只剩 1 名未弃牌玩家时，直接进入摊牌结算并提示该玩家获胜。',
      },
      {
        term: '房主代操作',
        en: 'Proxy',
        badgeClass: NEUTRAL_BADGE,
        desc: '当前行动人顾着看牌、忘了点手机时，房主可在自己的界面点「代『玩家名』操作」代为选择行动。',
      },
      {
        term: '重新开始',
        en: 'Restart',
        badgeClass: NEUTRAL_BADGE,
        desc: '房主在任意时点作废当前手牌并直接进入下一局，庄家顺时针轮转；没有撤销功能。',
      },
    ],
  },
];

interface TermsSheetProps {
  open: boolean;
  onClose: () => void;
}

export function TermsSheet({ open, onClose }: TermsSheetProps) {
  if (!open) return null;

  return (
    <Modal open onClose={onClose} variant="sheet" zClass="z-[60]">
      <div className="flex max-h-[88dvh] animate-fade-up flex-col rounded-t-3xl border border-white/10 bg-ink-800 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-400/10 text-gold-300">
              <CircleHelp size={18} />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-white">专业术语说明</h2>
              <p className="mt-1 text-xs leading-relaxed text-white/45">
                位置、玩家状态、牌局阶段与行动术语速查。
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-3">
          {TERM_GROUPS.map((group) => (
            <section
              key={group.title}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
            >
              <h3 className="text-[11px] font-semibold tracking-[0.18em] text-gold-300/75">
                {group.title}
              </h3>
              <div className="mt-1 divide-y divide-white/[0.06]">
                {group.items.map((item) => (
                  <div key={item.term} className="py-2.5 first:pt-1 last:pb-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold leading-none tracking-wide ${item.badgeClass}`}
                      >
                        {item.term}
                      </span>
                      {item.en && (
                        <span className="text-[11px] font-medium text-white/45">{item.en}</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/60">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3 sm:pb-5">
          <p className="rounded-xl border border-gold-400/15 bg-gold-400/[0.05] px-3 py-2 text-center text-[11px] leading-relaxed text-gold-100/60">
            本工具只负责流程提示：不发虚拟牌、不算筹码金额、不自动比牌。位置、下注、发牌、销牌和亮牌都在线下完成。
          </p>
        </div>
      </div>
    </Modal>
  );
}
