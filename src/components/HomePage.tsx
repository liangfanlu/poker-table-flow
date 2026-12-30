import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  CircleHelp,
  Club,
  Diamond,
  Heart,
  History,
  Smartphone,
  Spade,
} from 'lucide-react';
import { sanitizeRoomCodeInput } from '../lib/roomCode';
import { GameGuideSheet } from './GameGuideSheet';
import { TermsSheet } from './TermsSheet';

interface HomePageProps {
  localMode: boolean;
  initialJoinCode?: string;
  resume?: { roomId: string; nickname: string } | null;
  onCreate: (input: {
    nickname: string;
    blindText: string;
    seatCount: number;
  }) => string | null | Promise<string | null>;
  onJoin: (input: { nickname: string; roomId: string }) =>
    | string
    | null
    | Promise<string | null>;
  onResume: () => void | Promise<void>;
}

type HomeMode = 'create' | 'join';

export function HomePage({
  localMode,
  initialJoinCode = '',
  resume = null,
  onCreate,
  onJoin,
  onResume,
}: HomePageProps) {
  const [mode, setMode] = useState<HomeMode>(initialJoinCode ? 'join' : 'create');
  const [createNickname, setCreateNickname] = useState('');
  const [blindText, setBlindText] = useState('1 / 2');
  const [seatCount, setSeatCount] = useState(4);
  const [createError, setCreateError] = useState('');
  const [joinNickname, setJoinNickname] = useState('');
  const [joinCode, setJoinCode] = useState(sanitizeRoomCodeInput(initialJoinCode));
  const [joinError, setJoinError] = useState('');
  const [termsOpen, setTermsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (next: HomeMode) => {
    setMode(next);
    setCreateError('');
    setJoinError('');
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setCreateError('');
    setSubmitting(true);
    try {
      const error = await onCreate({ nickname: createNickname, blindText, seatCount });
      if (error) setCreateError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setJoinError('');
    setSubmitting(true);
    try {
      const error = await onJoin({ nickname: joinNickname, roomId: joinCode });
      if (error) setJoinError(error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[520px] flex-col overflow-x-clip px-5 pb-9 pt-[calc(env(safe-area-inset-top)+34px)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl"
      />

      <header className="relative">
        <div className="flex items-center gap-2">
          {[
            { Icon: Spade, className: 'text-white/80' },
            { Icon: Heart, className: 'text-red-400/80' },
            { Icon: Diamond, className: 'text-amber-300/80' },
            { Icon: Club, className: 'text-white/80' },
          ].map(({ Icon, className }, index) => (
            <span
              key={index}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"
            >
              <Icon size={15} className={className} />
            </span>
          ))}
          <span className="ml-1 text-[11px] font-medium tracking-[0.22em] text-gold-300/80">
            POKER FLOW
          </span>
        </div>

        <h1 className="mt-5 text-[31px] font-bold leading-[1.18] tracking-tight text-white">
          线下德州
          <br />
          <span className="text-gold-300">牌桌流程助手</span>
        </h1>
        <p className="mt-3 max-w-[330px] text-[13px] leading-relaxed text-white/50">
          不发虚拟牌，不算筹码金额。扫码打卡入座，手机帮你轮庄、标记行动顺序、提示发牌与销牌。
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/25 bg-gold-400/10 px-2.5 py-1 text-[11px] font-medium text-gold-200">
            <Smartphone size={12} />
            {localMode ? '本地演示模式' : '云端同步模式'}
          </span>
          <span className="text-[11px] text-white/35">
            {localMode ? '数据只保存在当前浏览器' : '房间状态实时同步'}
          </span>
        </div>
      </header>

      {resume && (
        <button
          type="button"
          onClick={onResume}
          className="glass-card relative mt-5 flex w-full items-center gap-3 px-4 py-3 text-left transition active:scale-[0.99]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-400/15 text-gold-300">
            <History size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-white/40">继续上次房间</span>
            <span className="mt-0.5 block truncate text-sm font-semibold text-white">
              <span className="room-code mr-1.5">{resume.roomId}</span>
              <span className="font-normal text-white/50">以「{resume.nickname}」身份返回</span>
            </span>
          </span>
          <ArrowRight size={17} className="shrink-0 text-white/35" />
        </button>
      )}

      <section className="glass-card relative mt-5 p-4">
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.06] bg-black/25 p-1">
          <button
            type="button"
            onClick={() => switchMode('create')}
            className={`rounded-xl py-2.5 text-sm font-semibold transition ${
              mode === 'create'
                ? 'bg-gold-400 text-ink-950 shadow-[0_10px_24px_-14px_rgba(226,168,62,0.8)]'
                : 'text-white/45 hover:text-white/75'
            }`}
          >
            创建房间
          </button>
          <button
            type="button"
            onClick={() => switchMode('join')}
            className={`rounded-xl py-2.5 text-sm font-semibold transition ${
              mode === 'join'
                ? 'bg-gold-400 text-ink-950 shadow-[0_10px_24px_-14px_rgba(226,168,62,0.8)]'
                : 'text-white/45 hover:text-white/75'
            }`}
          >
            加入房间
          </button>
        </div>

        {mode === 'create' ? (
          <form className="mt-4" onSubmit={handleCreate} noValidate>
            <label className="field-label" htmlFor="create-nickname">
              你的昵称
            </label>
            <input
              id="create-nickname"
              className="field"
              value={createNickname}
              onChange={(event) => {
                setCreateNickname(event.target.value);
                if (createError) setCreateError('');
              }}
              placeholder="例如：老K"
              maxLength={12}
              autoComplete="off"
              enterKeyHint="done"
            />

            <div className="mt-3.5 grid grid-cols-2 gap-3">
              <div>
                <label className="field-label" htmlFor="create-blind">
                  盲注提示（仅展示）
                </label>
                <input
                  id="create-blind"
                  className="field"
                  value={blindText}
                  onChange={(event) => setBlindText(event.target.value)}
                  placeholder="1 / 2"
                  maxLength={16}
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="create-seats">
                  桌位数
                </label>
                <div className="relative">
                  <select
                    id="create-seats"
                    className="field appearance-none pr-9"
                    value={seatCount}
                    onChange={(event) => setSeatCount(Number(event.target.value))}
                  >
                    {Array.from({ length: 9 }, (_, index) => index + 2).map((count) => (
                      <option key={count} value={count}>
                        {count} 人桌
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/35"
                  />
                </div>
              </div>
            </div>

            {createError && (
              <p role="alert" className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-red-300">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {createError}
              </p>
            )}

            <button type="submit" className="btn-primary mt-4" disabled={submitting}>
              {submitting ? '创建中…' : '创建房间'}
              <ArrowRight size={17} />
            </button>
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-white/30">
              创建后你自动成为房主并完成首位入座，首局由你坐庄；桌位数建好后固定，满员不可加入。
            </p>
          </form>
        ) : (
          <form className="mt-4" onSubmit={handleJoin} noValidate>
            <label className="field-label" htmlFor="join-nickname">
              你的昵称
            </label>
            <input
              id="join-nickname"
              className="field"
              value={joinNickname}
              onChange={(event) => {
                setJoinNickname(event.target.value);
                if (joinError) setJoinError('');
              }}
              placeholder="例如：阿杰"
              maxLength={12}
              autoComplete="off"
              enterKeyHint="next"
            />

            <label className="field-label mt-3.5" htmlFor="join-code">
              4 位房间号
            </label>
            <input
              id="join-code"
              className="field text-center font-mono text-2xl font-semibold uppercase tracking-[0.45em] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal"
              value={joinCode}
              onChange={(event) => {
                setJoinCode(sanitizeRoomCodeInput(event.target.value));
                if (joinError) setJoinError('');
              }}
              placeholder="输入房间号"
              maxLength={4}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
            />

            {joinError && (
              <p role="alert" className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-red-300">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {joinError}
              </p>
            )}

            <button type="submit" className="btn-primary mt-4" disabled={submitting}>
              {submitting ? '查询中…' : '下一步：选座入座'}
              <ArrowRight size={17} />
            </button>
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-white/30">
              房间号由 4 位大写字母或数字组成。输入昵称和房间号后，点击空座位即可完成打卡入座。
            </p>
            {localMode && (
              <p className="mt-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.05] px-3 py-2 text-center text-[11px] leading-relaxed text-amber-100/55">
                本地演示模式下，只能加入当前浏览器里创建过的房间。
              </p>
            )}
          </form>
        )}
      </section>

      <footer className="relative mt-auto pt-6 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            aria-label="游戏介绍"
            title="游戏介绍"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/25 bg-gold-400/[0.08] px-3.5 py-2 text-xs font-medium text-gold-100/85 transition hover:bg-gold-400/[0.14] hover:text-gold-100 active:scale-[0.98]"
          >
            <BookOpen size={14} />
            游戏介绍
          </button>
          <button
            type="button"
            aria-label="专业术语说明"
            title="专业术语说明"
            onClick={() => setTermsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white/60 transition hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
          >
            <CircleHelp size={14} />
            专业术语说明
          </button>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-white/25">
          实体扑克 · 实体筹码 · 手机只负责流程提醒
        </p>
      </footer>

      <GameGuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} />
      <TermsSheet open={termsOpen} onClose={() => setTermsOpen(false)} />
    </div>
  );
}
