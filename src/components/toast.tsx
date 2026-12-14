"use client";

import { useEffect, useRef } from "react";

/**
 * A message pinned to the bottom of the screen. It floats over the page instead of taking room in
 * it, so nothing the user is typing moves when it appears, and it stays long enough to be read
 * before it closes on its own. The user can close it sooner with the button beside the text.
 *
 * Everything uses logical spacing (no left/right), so the text and the close button sit on the
 * correct side in both Arabic and English.
 */
export function Toast({
  message,
  onClose,
  closeLabel,
  autoDismissMs = 30000,
}: {
  message: string;
  onClose: () => void;
  closeLabel: string;
  autoDismissMs?: number;
}) {
  // A fresh onClose on every render must not restart the timer, so the effect only reads it here.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const id = setTimeout(() => onCloseRef.current(), autoDismissMs);
    return () => clearTimeout(id);
  }, [autoDismissMs]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-lg"
      >
        <p className="flex-1 text-start break-words">{message}</p>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-amber-900 underline underline-offset-2 hover:bg-amber-100"
        >
          {closeLabel}
        </button>
      </div>
    </div>
  );
}
