"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { IconX } from "./icons";
import { cx } from "./ui";

/**
 * Native <dialog> (focus trap, Esc, inert background for free).
 * Owners should hold `open` in useTransientState so it resets when the route hides.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  variant = "modal",
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  variant?: "modal" | "drawer";
  size?: "sm" | "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Close the native dialog if the route is hidden by <Activity>.
  useLayoutEffect(() => {
    const d = ref.current;
    return () => d?.close();
  }, []);

  const widths = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl" };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        "max-h-none bg-transparent p-0 text-fg backdrop:bg-black/40",
        variant === "drawer"
          ? "my-0 mr-0 ml-auto h-dvh w-full max-w-none sm:w-[480px]"
          : cx("m-auto w-[calc(100%-2rem)]", widths[size]),
      )}
    >
      {open && (
        <div
          className={cx(
            "flex flex-col border border-border bg-surface shadow-2xl",
            variant === "drawer" ? "h-full" : "max-h-[85dvh] rounded-2xl",
          )}
        >
          <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <h2 id={titleId} className="text-base font-semibold text-fg">
                {title}
              </h2>
              {description && (
                <p id={descId} className="mt-0.5 text-[13px] text-muted">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
            >
              <IconX size={18} />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {footer && (
            <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3.5">{footer}</footer>
          )}
        </div>
      )}
    </dialog>
  );
}
