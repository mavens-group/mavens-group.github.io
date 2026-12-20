import { useEffect, useRef, useState } from "react";
import { LABS } from "../labs/registry";

/** Go straight from one lab to another. Closes on Escape, on a click elsewhere and after a choice. */
export default function LabsMenu({ current }: { current?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={box} className="fw-labs" onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={button} type="button" aria-expanded={open} aria-controls="fw-labs-list" onClick={() => setOpen(!open)}>
        Labs
        <svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg>
      </button>
      {open && (
        <nav id="fw-labs-list" aria-label="Labs">
          {LABS.map((lab) => (
            <a key={lab.id} href={`#${lab.id}`} aria-current={lab.id === current ? "page" : undefined} onClick={() => setOpen(false)}>{lab.name}</a>
          ))}
        </nav>
      )}
    </div>
  );
}
