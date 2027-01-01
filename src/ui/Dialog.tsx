import { type ReactNode, useEffect, useRef } from 'react';

export const Dialog = ({ open, onClose, className, label, children }: {
  open: boolean; onClose: () => void; className?: string; label: string; children: ReactNode;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  // A drag that starts inside (the slider, selecting text) and ends outside also counts as a click
  // on the backdrop, so only close if the press started there too.
  const pressedOutside = useRef(false);
  useEffect(() => {
    if (open && ref.current && !ref.current.open) {
      // The browser focuses something inside, and may put a focus ring on it even if the dialog was
      // opened with the mouse. Hide that ring until the keyboard is used.
      ref.current.toggleAttribute('data-quiet', !document.activeElement?.matches(':focus-visible'));
      ref.current.showModal();
    }
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} className={className} aria-label={label}
      // Also fires when it was closed from outside, by `open`. Whoever did that knows already.
      onClose={() => { if (open) onClose(); }}
      onKeyDown={(e) => e.currentTarget.removeAttribute('data-quiet')}
      onPointerDown={(e) => { pressedOutside.current = e.target === ref.current; }}
      onClick={(e) => { if (e.target === ref.current && pressedOutside.current) onClose(); }}>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
};
