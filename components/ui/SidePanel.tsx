"use client";

import type { ReactNode } from "react";
import { useModal } from "./useModal";

/**
 * Desktop panel on the right (440px) over a dimmed page: Task details (DesktopTaskDetail).
 * Tapping the backdrop or pressing Esc closes it. The content draws its own header and close button.
 */
type Props = {
  open: boolean;
  onClose: () => void;
  /** The dialog's name for screen readers, e.g. the task title */
  label: string;
  children: ReactNode;
};

export function SidePanel({ open, onClose, label, children }: Props) {
  const ref = useModal<HTMLDivElement>(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-backdrop" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-110 flex-col border-l border-divider bg-white outline-none"
      >
        {children}
      </div>
    </div>
  );
}
