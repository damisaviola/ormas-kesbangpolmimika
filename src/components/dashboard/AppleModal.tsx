'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

export const APPLE_MODAL_INPUT =
  'w-full px-3.5 py-2.5 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[13px] text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] dark:placeholder:text-[#8E8E93] outline-none border border-transparent focus:border-[#0071E3] dark:focus:border-[#0A84FF] focus:bg-white dark:focus:bg-[#2C2C2E] focus:ring-[3px] focus:ring-[#0071E3]/15 dark:focus:ring-[#0A84FF]/20 transition-all';

export const APPLE_MODAL_SELECT = `${APPLE_MODAL_INPUT} cursor-pointer dark:[color-scheme:dark]`;

export const APPLE_MODAL_LABEL =
  'block text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5';

export const APPLE_MODAL_ERROR =
  'p-3.5 rounded-xl bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 border border-[#FF3B30]/15 text-[12px] font-medium text-[#D70015] dark:text-[#FF6961] flex items-center gap-2';

export const APPLE_MODAL_BTN_PRIMARY =
  'px-5 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2094FF] rounded-full transition-colors text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const APPLE_MODAL_BTN_SECONDARY =
  'px-4 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] dark:hover:bg-white/[0.12] border border-black/[0.08] dark:border-white/[0.1] rounded-full transition-colors text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const APPLE_MODAL_BTN_DANGER =
  'px-5 py-2 text-[12px] font-medium text-white bg-[#FF3B30] hover:bg-[#E02E24] dark:bg-[#FF453A] dark:hover:bg-[#FF5B52] rounded-full transition-colors text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const APPLE_MODAL_GROUP =
  'bg-[#F5F5F7] dark:bg-white/[0.05] rounded-2xl px-4 divide-y divide-black/[0.05] dark:divide-white/[0.06] text-[12px]';

const MAX_WIDTH_MAP = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
} as const;

interface AppleModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerMeta?: React.ReactNode;
  headerLeading?: React.ReactNode;
  maxWidth?: keyof typeof MAX_WIDTH_MAP;
  ariaLabel?: string;
  asForm?: boolean;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  footer?: React.ReactNode;
  bodyClassName?: string;
  zIndexClass?: string;
  closeOnEscape?: boolean;
  children: React.ReactNode;
}

/**
 * Reusable Apple-style modal dialog with portal rendering, Escape-to-close, and body scroll lock.
 */
export function AppleModal({
  isOpen,
  onClose,
  title,
  subtitle,
  headerMeta,
  headerLeading,
  maxWidth = 'lg',
  ariaLabel,
  asForm = false,
  onSubmit,
  footer,
  bodyClassName = 'p-5 sm:p-6 overflow-y-auto flex-1 space-y-4',
  zIndexClass = 'z-[100]',
  closeOnEscape = true,
  children,
}: AppleModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (closeOnEscape && e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, closeOnEscape]);

  if (!isOpen || typeof document === 'undefined') return null;

  const cardClassName = `bg-white dark:bg-[#1C1C1E] w-full ${MAX_WIDTH_MAP[maxWidth]} rounded-[22px] border border-black/[0.08] dark:border-white/[0.1] shadow-[0_24px_60px_rgba(0,0,0,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] flex flex-col text-[#1D1D1F] dark:text-[#F5F5F7] modal-card`;

  const innerContent = (
    <>
      {(title || headerMeta || headerLeading) && (
        <div className="px-5 sm:px-6 py-4 border-b border-black/[0.05] dark:border-white/[0.07] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {headerLeading}
            <div className="min-w-0 flex-1">
              {headerMeta && (
                <div className="flex flex-wrap items-center gap-2 mb-1.5">{headerMeta}</div>
              )}
              {title && (
                <h3 className="text-[16px] sm:text-[17px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-snug font-heading">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-relaxed">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-[#E8E8ED] dark:hover:bg-white/[0.14] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      <div className={bodyClassName}>{children}</div>

      {footer && (
        <div className="px-5 sm:px-6 py-3.5 bg-[#FBFBFD] dark:bg-white/[0.02] border-t border-black/[0.05] dark:border-white/[0.07] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
          {footer}
        </div>
      )}
    </>
  );

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-3 sm:p-5 bg-black/45 overflow-y-auto modal-backdrop`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || (typeof title === 'string' ? title : 'Dialog')}
    >
      {asForm ? (
        <form onSubmit={onSubmit} onClick={(e) => e.stopPropagation()} className={cardClassName}>
          {innerContent}
        </form>
      ) : (
        <div onClick={(e) => e.stopPropagation()} className={cardClassName}>
          {innerContent}
        </div>
      )}
    </div>,
    document.body
  );
}

interface AppleConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  zIndexClass?: string;
  loading?: boolean;
  loadingLabel?: string;
}

/**
 * Apple-style centered confirmation sheet for destructive or critical actions.
 */
export function AppleConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  tone = 'danger',
  zIndexClass = 'z-[110]',
  loading = false,
  loadingLabel = 'Memproses...',
}: AppleConfirmModalProps) {
  const iconStyle =
    tone === 'danger'
      ? 'bg-[#FF3B30]/12 text-[#FF3B30] dark:bg-[#FF453A]/15 dark:text-[#FF453A]'
      : tone === 'warning'
      ? 'bg-[#FF9F0A]/14 text-[#B26A00] dark:bg-[#FF9F0A]/20 dark:text-[#FFB340]'
      : 'bg-[#0071E3]/12 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]';

  const confirmBtnStyle =
    tone === 'danger'
      ? APPLE_MODAL_BTN_DANGER
      : tone === 'warning'
      ? 'px-5 py-2 text-[12px] font-medium text-white bg-[#FF9F0A] hover:bg-[#E08A00] rounded-full transition-colors text-center cursor-pointer'
      : APPLE_MODAL_BTN_PRIMARY;

  return (
    <AppleModal
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      maxWidth="sm"
      zIndexClass={zIndexClass}
      ariaLabel={title}
      bodyClassName="p-6 text-center space-y-4"
    >
      <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto shrink-0 ${iconStyle}`}>
        {loading ? (
          <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
          </svg>
        ) : tone === 'danger' ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        ) : tone === 'warning' ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        )}
      </div>

      <div className="space-y-1.5">
        <h3 className="text-[16px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em] font-heading">
          {title}
        </h3>
        <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
          {description}
        </p>
      </div>

      <div className="pt-1 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className={`${APPLE_MODAL_BTN_SECONDARY} w-full py-2.5 disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`${confirmBtnStyle} w-full py-2.5 inline-flex items-center justify-center gap-2 disabled:opacity-75 disabled:cursor-not-allowed`}
        >
          {loading && (
            <svg className="w-3.5 h-3.5 animate-spin text-current shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
              <path className="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
            </svg>
          )}
          <span>{loading ? loadingLabel : confirmLabel}</span>
        </button>
      </div>
    </AppleModal>
  );
}
