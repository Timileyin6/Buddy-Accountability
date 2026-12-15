"use client";

import { useId, type ReactNode } from "react";
import { IconButton } from "./IconButton";
import { BackIcon } from "./icons";
import { useModal } from "./useModal";

/**
 * Full-screen layer with a back button (the phone AI chat).
 * Header: back + title + subtitle, divider. Body scrolls. Footer stays at the bottom.
 */
type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function FullScreenModal({ open, onClose, title, subtitle, children, footer }: Props) {
  const ref = useModal<HTMLDivElement>(open, onClose);
  const titleId = useId();
  if (!open) return null;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="fixed inset-0 z-40 flex flex-col bg-white outline-none"
    >
      <div className="flex items-center gap-3 border-b border-divider p-5">
        <IconButton label="Back" size={40} onClick={onClose}>
          <BackIcon size={18} />
        </IconButton>
        <div>
          <h2 id={titleId} className="text-16 font-semibold">
            {title}
          </h2>
          {subtitle && <p className="text-12 text-muted">{subtitle}</p>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-5">{children}</div>
      {footer && <div className="flex flex-col gap-2.5 px-5 pt-3 pb-6">{footer}</div>}
    </div>
  );
}
