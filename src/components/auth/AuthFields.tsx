"use client";

import React from "react";

export const AUTH_LABEL_CLASS =
  "block text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]";

export const AUTH_INPUT_CLASS =
  "w-full h-11 px-3.5 bg-white dark:bg-[#1C1C1E] border border-[#D2D2D7]/90 dark:border-white/[0.16] hover:border-[#B8B8C0] dark:hover:border-white/[0.24] focus:border-[#0071E3] focus:ring-[3px] focus:ring-[#0071E3]/15 rounded-[14px] text-[14px] text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none transition-all";

export const AUTH_TEXTAREA_CLASS =
  "w-full px-3.5 py-2.5 bg-white dark:bg-[#1C1C1E] border border-[#D2D2D7]/90 dark:border-white/[0.16] hover:border-[#B8B8C0] dark:hover:border-white/[0.24] focus:border-[#0071E3] focus:ring-[3px] focus:ring-[#0071E3]/15 rounded-[14px] text-[14px] text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none transition-all resize-none leading-relaxed";

export const AUTH_PRIMARY_BUTTON_CLASS =
  "w-full h-11 mt-2 bg-[#0071E3] hover:bg-[#0077ED] active:scale-[0.99] dark:bg-[#0A84FF] dark:hover:bg-[#2094FF] text-white font-medium text-[14px] tracking-[-0.01em] rounded-full transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer";

/**
 * Compact inline feedback banner for authentication forms.
 */
export function AuthAlert({
  variant,
  message,
}: {
  variant: "error" | "success";
  message: string;
}) {
  const styles =
    variant === "error"
      ? "bg-[#FF3B30]/[0.08] dark:bg-[#FF453A]/[0.14] border-[#FF3B30]/20 text-[#D70015] dark:text-[#FF6961]"
      : "bg-[#34C759]/[0.1] dark:bg-[#30D158]/[0.15] border-[#34C759]/25 text-[#1D7F38] dark:text-[#30D158]";

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`mt-6 rounded-[14px] border px-3.5 py-2.5 text-[12.5px] font-medium leading-snug ${styles}`}
    >
      {message}
    </div>
  );
}

/**
 * Minimal loading spinner for auth submit buttons.
 */
export function AuthSpinner() {
  return (
    <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v8H4z"
      />
    </svg>
  );
}

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  showPassword: boolean;
  onToggleShow: () => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  showToggle?: boolean;
}

/**
 * Apple-styled password field with an optional visibility toggle button.
 */
export function PasswordInput({
  id,
  value,
  onChange,
  showPassword,
  onToggleShow,
  placeholder = "Masukkan kata sandi",
  autoComplete = "current-password",
  required = true,
  showToggle = true,
}: PasswordInputProps) {
  return (
    <div className="relative">
      <input
        id={id}
        type={showPassword ? "text" : "password"}
        autoComplete={autoComplete}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${AUTH_INPUT_CLASS} ${showToggle ? "pr-10" : ""}`}
      />
      {showToggle && (
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={
            showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
          }
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white rounded-lg transition-colors cursor-pointer"
        >
          {showPassword ? (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.6}
                d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
              />
            </svg>
          ) : (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.6}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.6}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          )}
        </button>
      )}
    </div>
  );
}
