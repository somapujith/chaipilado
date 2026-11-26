import { useEffect, useId, useState } from 'react';

/** Native radio group dressed as pick-cards (arrow keys work out of the box; visible focus ring). */
export function RadioGroup({ legend, value, onChange, options, minWidth, className = '' }) {
  const name = useId();
  return (
    <fieldset className={`upiqr-fieldset ${className}`}>
      <legend className="upiqr-legend">{legend}</legend>
      <div className="upiqr-radios" style={minWidth ? { '--upiqr-min': minWidth } : undefined}>
        {options.map((o) => (
          <label key={o.value} className="upiqr-radio">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} disabled={o.disabled} />
            <span className="upiqr-radio__box">
              {o.icon}
              <span className="upiqr-radio__label">{o.label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const expandHex = (h) => (h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h).toLowerCase();

/** Native colour picker + hex text box that stay in sync. */
export function ColorField({ label, value, onChange }) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const picker = HEX_RE.test(value || '') ? expandHex(value) : '#000000';
  return (
    <div className="upiqr-color">
      <label className="field__label" htmlFor={id}>{label}</label>
      <div className="upiqr-color__row">
        <input type="color" className="upiqr-color__picker" value={picker} onChange={(e) => onChange(e.target.value)} aria-label={`${label} picker`} />
        <input
          id={id}
          className="input upiqr-color__hex"
          type="text"
          value={draft}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => {
            let v = e.target.value.trim();
            if (v && !v.startsWith('#')) v = `#${v}`;
            setDraft(v);
            if (HEX_RE.test(v)) onChange(expandHex(v));
          }}
          onBlur={() => setDraft(value)}
        />
      </div>
    </div>
  );
}

export function Range({ label, value, min, max, step, onChange, format = (v) => v, disabled, hint }) {
  const id = useId();
  return (
    <div className="upiqr-range">
      <div className="upiqr-range__head">
        <label className="field__label" htmlFor={id}>{label}</label>
        <output htmlFor={id} className="upiqr-range__out">{format(value)}</output>
      </div>
      <input
        id={id}
        type="range"
        className="upiqr-range__input"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={String(format(value))}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  );
}

export function Check({ checked, onChange, children, disabled }) {
  return (
    <label className="upiqr-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span>{children}</span>
    </label>
  );
}

/* tiny inline icons for the shape pickers */
const ico = { width: 28, height: 28, viewBox: '0 0 28 28', fill: 'currentColor', 'aria-hidden': true, className: 'upiqr-ico' };

export function ModuleIcon({ shape }) {
  const cells = [[4, 4], [16, 16], [16, 4], [4, 16]];
  return (
    <svg {...ico}>
      {cells.map(([x, y]) => {
        if (shape === 'dots') return <circle key={`${x}${y}`} cx={x + 4} cy={y + 4} r="4" />;
        if (shape === 'diamond') return <rect key={`${x}${y}`} x={x + 0.5} y={y + 0.5} width="7" height="7" transform={`rotate(45 ${x + 4} ${y + 4})`} />;
        return <rect key={`${x}${y}`} x={x} y={y} width="8" height="8" rx={shape === 'rounded' ? 3 : 0} />;
      })}
    </svg>
  );
}

export function FinderIcon({ shape }) {
  const r = shape === 'circle' ? 12 : shape === 'rounded' ? 6 : 0;
  const ri = shape === 'circle' ? 5 : shape === 'rounded' ? 2 : 0;
  return (
    <svg {...ico}>
      <rect x="3" y="3" width="22" height="22" rx={r} fill="none" stroke="currentColor" strokeWidth="4" />
      <rect x="10" y="10" width="8" height="8" rx={ri} />
    </svg>
  );
}
