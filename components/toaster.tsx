"use client";

import { dismissToast, useToasts } from "@/lib/store";
import { IconAlert, IconCheckCircle, IconX } from "./icons";
import { cx } from "./ui";

export function Toaster() {
  const toasts = useToasts();
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-fg shadow-lg"
        >
          <span
            className={cx(
              "mt-0.5",
              t.tone === "success" && "text-good-ink",
              t.tone === "error" && "text-critical-ink",
              t.tone === "info" && "text-info-ink",
            )}
          >
            {t.tone === "error" ? <IconAlert size={18} /> : <IconCheckCircle size={18} />}
          </span>
          <p className="flex-1">{t.message}</p>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="cursor-pointer text-subtle hover:text-fg"
          >
            <IconX size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
