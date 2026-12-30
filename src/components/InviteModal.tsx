import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, X } from 'lucide-react';
import { copyText } from '../lib/clipboard';
import { Modal } from './ui';

interface InviteModalProps {
  open: boolean;
  onClose: () => void;
  roomId: string;
  inviteUrl: string;
  localMode: boolean;
}

export function InviteModal({ open, onClose, roomId, inviteUrl, localMode }: InviteModalProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open) setCopied(false);
  }, [open]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyText(inviteUrl);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Modal open={open} onClose={onClose} variant="sheet" zClass="z-[60]">
      <div className="animate-fade-up rounded-t-3xl border border-white/10 bg-ink-800 p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-2xl sm:rounded-3xl sm:pb-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">邀请入座</h2>
            <p className="mt-1 text-xs leading-relaxed text-white/45">
              朋友扫码或打开链接，进入房间后点击空座位完成打卡入座。
            </p>
          </div>
          <button type="button" className="icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="mx-auto mt-4 w-fit rounded-3xl bg-white p-3 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.9)]">
          <QRCodeSVG value={inviteUrl} size={184} bgColor="#ffffff" fgColor="#07130f" level="M" />
        </div>

        <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] tracking-wide text-white/35">房间号</p>
              <p className="room-code mt-1 text-xl font-bold text-white">{roomId}</p>
            </div>
            <button type="button" className="btn-secondary shrink-0" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? '已复制链接' : '复制邀请链接'}
            </button>
          </div>
          <p className="mt-2 truncate font-mono text-[10px] text-white/30">{inviteUrl}</p>
        </div>

        {localMode && (
          <p className="mt-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.06] px-3 py-2 text-[11px] leading-relaxed text-amber-100/65">
            当前为本地演示模式，房间数据只保存在这个浏览器里；二维码和链接用于配置 Supabase 后给其他手机扫码加入。
          </p>
        )}
      </div>
    </Modal>
  );
}
