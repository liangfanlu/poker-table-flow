import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose?: () => void;
  variant?: 'sheet' | 'center';
  zClass?: string;
  panelClassName?: string;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  variant = 'sheet',
  zClass = 'z-50',
  panelClassName = '',
  children,
}: ModalProps) {
  if (!open) return null;
  const alignment =
    variant === 'center'
      ? 'items-center justify-center p-5'
      : 'items-end justify-center sm:items-center sm:p-4';
  const width = variant === 'center' ? 'max-w-sm' : 'max-w-[520px]';

  return (
    <div
      className={`fixed inset-0 ${zClass} flex ${alignment}`}
      role="dialog"
      aria-modal="true"
    >
      {onClose ? (
        <button
          type="button"
          aria-label="关闭弹窗"
          tabIndex={-1}
          className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-sm"
          onClick={onClose}
        />
      ) : (
        <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
      )}
      <div className={`relative w-full ${width} ${panelClassName}`}>{children}</div>
    </div>
  );
}

export interface ConfirmConfig {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
}

interface ConfirmDialogProps {
  config: ConfirmConfig | null;
  onCancel: () => void;
}

export function ConfirmDialog({ config, onCancel }: ConfirmDialogProps) {
  if (!config) return null;
  const danger = config.tone === 'danger';

  return (
    <Modal open onClose={onCancel} variant="center" zClass="z-[70]">
      <div className=" animate-fade-up rounded-3xl border border-white/10 bg-ink-800 p-5 shadow-2xl">
        <h2 className="text-center text-lg font-semibold text-white">{config.title}</h2>
        <p className="mt-3 text-center text-[13px] leading-relaxed text-white/55">{config.message}</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-medium text-white/70 transition active:scale-[0.98]"
            onClick={onCancel}
          >
            {config.cancelLabel ?? '取消'}
          </button>
          <button
            type="button"
            className={`rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.98] ${
              danger
                ? 'bg-red-500/90 text-white shadow-[0_12px_30px_-14px_rgba(239,68,68,0.7)]'
                : 'bg-gold-400 text-ink-950 shadow-[0_12px_30px_-14px_rgba(226,168,62,0.65)]'
            }`}
            onClick={config.onConfirm}
          >
            {config.confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export interface ToastData {
  id: number;
  message: string;
  tone: 'info' | 'error';
}

export function Toast({ toast }: { toast: ToastData | null }) {
  if (!toast) return null;
  const isError = toast.tone === 'error';
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+112px)] z-[90] flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className={`flex max-w-[92vw] animate-fade-up items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[13px] font-medium shadow-2xl backdrop-blur-md ${
          isError
            ? 'border-red-400/30 bg-red-950/90 text-red-100'
            : 'border-gold-400/25 bg-ink-800/95 text-white/90'
        }`}
      >
        {isError ? (
          <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-300" />
        ) : (
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-gold-300" />
        )}
        <span className="leading-relaxed">{toast.message}</span>
      </div>
    </div>
  );
}
