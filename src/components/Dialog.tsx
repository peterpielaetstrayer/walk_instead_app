"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Keep keyboard focus within the active modal. aria-modal alone does not trap focus. */
function handleDialogKey(
  event: KeyboardEvent,
  panel: HTMLDivElement | null,
  close: () => void,
) {
  if (event.key === "Escape") {
    event.preventDefault();
    close();
    return;
  }
  if (event.key !== "Tab" || !panel) return;

  const focusables = Array.from(
    panel.querySelectorAll<HTMLElement>(
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.hidden && element.getAttribute("aria-hidden") !== "true");

  if (focusables.length === 0) {
    event.preventDefault();
    panel.focus();
    return;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;

  if (event.shiftKey && (active === first || !panel.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
    event.preventDefault();
    first.focus();
  }
}

type DialogProps = {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
};

function Modal({ open, title, children, onClose, sheet = false }: DialogProps & { sheet?: boolean }) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Safari's on-screen keyboard can shrink only the visual viewport.
    const viewport = window.visualViewport;
    const resize = () => {
      if (!panel?.parentElement || !viewport) return;
      panel.parentElement.style.height = viewport.height + "px";
      panel.parentElement.style.top = viewport.offsetTop + "px";
    };
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    panel?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) =>
      handleDialogKey(event, panel, () => closeRef.current());
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      document.removeEventListener("keydown", onKey);
      previous?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className={`modal-backdrop fixed inset-x-0 top-0 z-50 flex h-dvh items-end justify-center bg-[#10271f]/45 ${sheet ? "" : "p-4 sm:items-center"}`}
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`w-full max-w-[var(--max-app-width)] max-h-full overflow-y-auto overscroll-contain bg-[var(--color-surface)] p-5 pb-[max(1.25rem,var(--safe-bottom))] shadow-lg outline-none ${sheet ? "rounded-t-3xl" : "rounded-3xl"}`}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={titleId} className="editorial-heading text-2xl tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} className="nav-icon shrink-0" aria-label="Close dialog">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmationDialog({ children, actions, ...props }: DialogProps & { actions: ReactNode }) {
  return <Modal {...props}>
    <div className="mb-5 text-[15px] leading-relaxed text-[var(--color-text-secondary)]">{children}</div>
    <div className="flex flex-col gap-2">{actions}</div>
  </Modal>;
}

export function BottomSheet(props: DialogProps) {
  return <Modal {...props} sheet />;
}
