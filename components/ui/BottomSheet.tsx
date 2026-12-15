"use client";

import { useId, type ReactNode } from "react";
import { IconButton } from "./IconButton";
import { CloseIcon } from "./icons";
import { useModal } from "./useModal";

/**
 * Sheet that slides up over a dimmed page (Add task on the phone).
 * Handle bar, title, round close button. Tapping the backdrop or pressing Esc closes it.
 * At 1024px and wider it is a centred 520px dialog without the handle (DesktopAddTask).
 */
type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

export function BottomSheet({ open, onClose, title, children }: Props) {
  const ref = useModal<HTMLDivElement>(open, onClose);
  const titleId = useId();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-backdrop lg:items-center lg:justify-center" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full flex-col gap-4.5 overflow-y-auto rounded-t-26 bg-white px-5 pt-3 pb-7 outline-none lg:w-130 lg:rounded-24 lg:px-7 lg:pt-6"
      >
        <div aria-hidden="true" className="h-1 w-10 self-center rounded-full bg-handle lg:hidden" />
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="text-20 font-semibold">
            {title}
          </h2>
          <IconButton label="Close" size={36} onClick={onClose}>
            <CloseIcon size={16} />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}
