import { BookOpen, X } from 'lucide-react';
import { Modal } from './ui';

interface SeatIntro {
  player: string;
  position: string;
  role: string;
}

const SEAT_INTROS: SeatIntro[] = [
  {
    player: '甲',
    position: '庄家位（BTN）',
    role: '负责洗牌发牌（或轮流发）；翻牌后最后行动，位置优势最大',
  },
  {
    player: '乙',
    position: '小盲位（SB）',
    role: '坐在甲左手边；发牌前强制下小盲注（如 1）',
  },
  {
    player: '丙',
    position: '大盲位（BB）',
    role: '坐在乙左手边；发牌前强制下大盲注（如 2）',
  },
  {
    player: '丁',
    position: '枪口位（UTG）',
    role: '坐在丙左手边；翻牌前第一个说话',
  },
];

interface GuideStep {
  index: string;
  title: string;
  order?: string;
  paragraphs: string[];
  bullets?: string[];
}

const GUIDE_STEPS: GuideStep[] = [
  {
    index: '1',
    title: '下盲注并发底牌',
    order: '发牌顺序：乙 → 丙 → 丁 → 甲，发两圈',
    paragraphs: [
      '乙（小盲）先放 1 筹码，丙（大盲）放 2 筹码进底池。随后从乙开始顺时针每次发 1 张暗牌，发两圈，每人拿到 2 张底牌（只能自己看）。',
    ],
  },
  {
    index: '2',
    title: '第一轮下注：翻牌前（Preflop）',
    order: '行动顺序：丁 → 甲 → 乙 → 丙',
    paragraphs: ['从大盲左手边的丁（枪口位）开始表态：'],
    bullets: [
      '丁和甲：想玩至少要跟注（放 2），也可以加注（如加到 4 或 6），牌不好直接弃牌。',
      '乙（小盲）：前面已放了 1，如果没人加注，再补 1 就能跟注。',
      '丙（大盲）：前面已放了 2，如果没人加注，可以直接免费过牌（Check）看翻牌，也可以主动加注。',
    ],
  },
  {
    index: '3',
    title: '第二轮下注：翻牌圈（Flop）',
    order: '行动顺序：乙 → 丙 → 丁 → 甲（已弃牌跳过）',
    paragraphs: [
      '发牌人先将牌堆最上面 1 张牌朝下弃掉（销牌，朋友娱乐局也可省略），然后在桌子中间正面朝上亮出 3 张公共牌。',
      '从这一轮开始，顺序固定改为从庄家左手边第一位还在局里的玩家（通常是乙）开始行动。如果前面没人下注，可以选择过牌（不放钱）或主动下注；一旦有人下注，后面的人必须跟注、加注或弃牌。',
    ],
  },
  {
    index: '4',
    title: '第三轮下注：转牌圈（Turn）',
    order: '行动顺序：乙 → 丙 → 丁 → 甲（已弃牌跳过）',
    paragraphs: [
      '再销 1 张牌，在桌面亮出第 4 张公共牌。仍在局里的玩家按与翻牌圈相同的顺序，再进行一轮下注。',
    ],
  },
  {
    index: '5',
    title: '第四轮下注：河牌圈（River）',
    order: '行动顺序：乙 → 丙 → 丁 → 甲（已弃牌跳过）',
    paragraphs: [
      '再销 1 张牌，亮出第 5 张（最后一张）公共牌。仍在局里的玩家进行最后一轮下注。',
    ],
  },
  {
    index: '6',
    title: '摊牌比大小与下一局换庄',
    paragraphs: [
      '河牌下注结束后，若还有 2 人及以上未弃牌，大家亮出底牌：每人从自己的 2 张底牌 + 5 张公共牌中挑出 5 张凑成最大牌型，最大者赢走全部底池（完全一样大则平分）。',
      '本局结束后，庄家按钮顺时针传给乙——下一局变成 乙=庄家、丙=小盲、丁=大盲、甲=枪口，重新洗牌开始下一局。',
    ],
  },
];

interface RuleItem {
  question: string;
  answer: string;
}

const RULE_ITEMS: RuleItem[] = [
  {
    question: '什么时候本轮下注才算结束？',
    answer:
      '只要所有没弃牌（且没全下）的人本轮投入的筹码一样多，且每个人都至少表态过一次，就进入下一阶段。如果中途有人加注，其他人必须再轮一圈决定是跟注、再加注还是弃牌。',
  },
  {
    question: '中途就能分出胜负',
    answer:
      '任何一轮里，如果其他三个人都弃牌、只剩 1 个人，这一局立刻结束，最后剩下的人直接拿走底池，不需要亮底牌。',
  },
  {
    question: '筹码不够跟注怎么办（All-in）',
    answer:
      '可以把面前剩下的筹码全部推出去（全下），保留看到最后摊牌的资格；如果之后还有多个人继续加注，超出的部分另算“边池”，全下的人只参与争夺自己投入对应份额的底池。',
  },
];

interface GameGuideSheetProps {
  open: boolean;
  onClose: () => void;
}

export function GameGuideSheet({ open, onClose }: GameGuideSheetProps) {
  if (!open) return null;

  return (
    <Modal open onClose={onClose} variant="sheet" zClass="z-[60]">
      <div className="flex max-h-[88dvh] animate-fade-up flex-col rounded-t-3xl border border-white/10 bg-ink-800 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-400/10 text-gold-300">
              <BookOpen size={18} />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-white">游戏介绍</h2>
              <p className="mt-1 text-xs leading-relaxed text-white/45">
                以 4 人桌、1/2 盲注为例：开局座位、一局完整流程、新手最容易卡壳的规则。
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-3">
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="text-[11px] font-semibold tracking-[0.18em] text-gold-300/75">
              一、开局准备与 4 人座位
            </h3>
            <ul className="mt-3 space-y-2.5 text-[12.5px] leading-relaxed text-white/65">
              <li className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-300/70" />
                <span>
                  <strong className="font-semibold text-white/90">用牌：</strong>
                  1 副去掉大小王的扑克牌（52 张）。
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-300/70" />
                <span>
                  <strong className="font-semibold text-white/90">筹码与盲注：</strong>
                  建议先定好盲注比例，比如 1/2（小盲 1、大盲 2），每人发 200 筹码（100 个大盲）。
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-300/70" />
                <span>
                  <strong className="font-semibold text-white/90">定庄家：</strong>
                  第一局每人抽一张牌，点数最大的当庄家（BTN），拿走庄家按钮（没有专门按钮可以用硬币或打火机代替）。
                </span>
              </li>
            </ul>
            <p className="mt-3 text-[12.5px] leading-relaxed text-white/55">
              假设甲抽到最大牌当庄家，四人按顺时针坐好，本局身份如下：
            </p>
            <div className="mt-2 divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-black/20 px-3">
              {SEAT_INTROS.map((seat) => (
                <div key={seat.player} className="flex items-start gap-3 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gold-400/25 bg-gold-400/10 text-xs font-bold text-gold-200">
                    {seat.player}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold text-white/90">
                      {seat.position}
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-white/50">
                      {seat.role}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="text-[11px] font-semibold tracking-[0.18em] text-gold-300/75">
              二、一局完整怎么走（以 1/2 盲注为例）
            </h3>
            <ol className="mt-3 space-y-3.5">
              {GUIDE_STEPS.map((step) => (
                <li key={step.index} className="flex gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gold-400/30 bg-gold-400/10 text-[11px] font-bold text-gold-200">
                    {step.index}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold leading-snug text-white/90">
                      {step.title}
                    </p>
                    {step.order && (
                      <p className="mt-1 inline-flex max-w-full items-center rounded-lg border border-white/[0.07] bg-white/[0.04] px-2 py-1 text-[10.5px] leading-snug text-white/50">
                        {step.order}
                      </p>
                    )}
                    {step.paragraphs.map((paragraph, index) => (
                      <p
                        key={index}
                        className="mt-1.5 text-[12.5px] leading-relaxed text-white/65"
                      >
                        {paragraph}
                      </p>
                    ))}
                    {step.bullets && (
                      <ul className="mt-1.5 space-y-1.5">
                        {step.bullets.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex gap-2 text-[12.5px] leading-relaxed text-white/65"
                          >
                            <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-white/40" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="text-[11px] font-semibold tracking-[0.18em] text-gold-300/75">
              三、新手最容易卡壳的规则
            </h3>
            <div className="mt-1 divide-y divide-white/[0.06]">
              {RULE_ITEMS.map((rule) => (
                <div key={rule.question} className="py-2.5 first:pt-2 last:pb-0">
                  <p className="flex gap-1.5 text-[12.5px] font-semibold leading-snug text-white/90">
                    <span className="text-gold-300/80">？</span>
                    {rule.question}
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/60">
                    {rule.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3 sm:pb-5">
          <p className="rounded-xl border border-gold-400/15 bg-gold-400/[0.05] px-3 py-2 text-center text-[11px] leading-relaxed text-gold-100/60">
            本工具对应操作：首局由首位入座者坐庄，之后顺时针轮转；不发虚拟牌、不记录筹码、不计算边池，全下后由房主点亮牌推进到摊牌。
          </p>
        </div>
      </div>
    </Modal>
  );
}
