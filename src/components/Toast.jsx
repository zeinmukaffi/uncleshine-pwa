import { useEffect } from "react";

const TONE_CLASSES = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  error: "border-red-200 bg-red-50 text-red-900",
  warning: "border-yellow-300 bg-yellow-50 text-yellow-900",
  info: "border-slate-200 bg-white text-slate-900",
};

export function Toast({ message, type = "info", onClose, duration = 3500 }) {
  useEffect(() => {
    if (!message || !onClose || duration <= 0) return;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [message, onClose, duration]);

  if (!message) return null;

  const tone = TONE_CLASSES[type] || TONE_CLASSES.info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4"
    >
      <div
        className={`pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-md ${tone}`}
      >
        <span className="leading-snug">{message}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup notifikasi"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-current/70 transition-colors hover:bg-black/5 hover:text-current"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
