"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { Button, cn } from "./ui";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  closeLabel: string;
  children: ReactNode;
  maxWidth?: string;
};

/**
 * Centered dialog following the app-wide modal pattern (backdrop click and
 * Escape close it). Render conditionally via `open`; the caller owns state.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  closeLabel,
  children,
  maxWidth = "max-w-md",
}: Props) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={cn("w-full rounded-xl bg-white p-6 shadow-xl", maxWidth)}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-zinc-900">
              {title}
            </h2>
            {description ? <p className="mt-1 text-sm text-zinc-600">{description}</p> : null}
          </div>
          <Button type="button" variant="ghost" onClick={onClose} aria-label={closeLabel}>
            ×
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
