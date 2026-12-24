import { ReactNode, useEffect, useId, useRef } from 'react';

export function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={bold ? 'row row-bold' : 'row'}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

export function SliderRow({ label, value, min, max, step, suffix, decimals = 0, onChange }: {
  label: string; value: number; min: number; max: number; step: number;
  suffix: string; decimals?: number; onChange: (v: number) => void;
}) {
  const id = useId();
  const text = `${value.toFixed(decimals)} ${suffix}`;
  return (
    <div className="slider-row">
      <div className="slider-label">
        <label htmlFor={id}>{label}</label>
        <span className="slider-value">{text}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text}
        onChange={e => onChange(parseFloat(e.target.value))} />
    </div>
  );
}

export function Collapsible({ title, open, onToggle, children }: {
  title: string; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  return (
    <section className="card collapsible">
      <h2>
        <button className="collapsible-header" onClick={onToggle} aria-expanded={open}>
          <span>{title}</span>
          <span className={open ? 'chevron open' : 'chevron'} aria-hidden="true" />
        </button>
      </h2>
      {open && <div className="collapsible-body">{children}</div>}
    </section>
  );
}

export function Segmented<T extends string | number>({ label, hideLabel, options, value, onChange }: {
  label: string; hideLabel?: boolean; options: { value: T; label: string }[];
  value: T; onChange: (v: T) => void;
}) {
  return (
    <>
      {!hideLabel && <span className="card-label">{label}</span>}
      <div className="segmented" role="group" aria-label={label}>
        {options.map(o => (
          <button
            key={o.value}
            className={value === o.value ? 'seg active' : 'seg'}
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
          >{o.label}</button>
        ))}
      </div>
    </>
  );
}

export function Stepper({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}
        aria-label={`Decrease ${label.toLowerCase()}`}>−</button>
      <span aria-live="polite">{value}</span>
      <button onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}
        aria-label={`Increase ${label.toLowerCase()}`}>+</button>
    </div>
  );
}

/** Native dialog: traps focus, closes on Escape and gives focus back afterwards. */
export function Modal({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      // React has already removed the dialog, so the browser can't do this itself
      opener?.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="modal-content">
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
