import { useId, useRef, useState } from 'react';
import ChaiCup from '../ui/ChaiCup.jsx';
import { CHAI_PRESETS, MAX_CHAIS } from '../../lib/constants.js';
import { clampInt } from './helpers.js';
import './support.css';

const TRAY_SLOTS = 5;

/**
 * The signature "chai counter": [cup] × [1] [3] [5] [custom] + a tray of cups that spring in/out.
 * Controlled: `value` (number, 0 allowed only while the custom input is empty) / `onChange(n)`.
 */
export default function ChaiCounter({ value, onChange, presets = CHAI_PRESETS, max = MAX_CHAIS, error }) {
  const labelId = useId();
  const inputId = useId();
  const errId = useId();
  const [custom, setCustom] = useState(() => !presets.includes(value));
  const [draft, setDraft] = useState(null); // string while the user is typing in the custom input
  const radioRefs = useRef([]);
  const inputRef = useRef(null);

  const options = [...presets, 'custom'];
  const checkedIdx = custom ? presets.length : presets.indexOf(value);
  const shown = clampInt(value, 0, TRAY_SLOTS);
  const overflow = value > TRAY_SLOTS ? value - TRAY_SLOTS : 0;

  const pick = (opt) => {
    if (opt === 'custom') { setCustom(true); return; }
    setCustom(false);
    setDraft(null);
    onChange(opt);
  };

  const onKeyDown = (e, idx) => {
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % options.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + options.length) % options.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = options.length - 1;
    if (next === null) return;
    e.preventDefault();
    pick(options[next]);
    radioRefs.current[next]?.focus();
  };

  const step = (delta) => {
    setDraft(null);
    onChange(clampInt((value || 0) + delta, 1, max));
  };

  const onInput = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
    if (digits === '') { setDraft(''); onChange(0); return; }
    const n = parseInt(digits, 10);
    if (n > max) { setDraft(null); onChange(max); return; }
    setDraft(n > 0 ? String(n) : digits);
    onChange(n);
  };

  const onBlur = () => {
    setDraft(null);
    if (!(value >= 1)) onChange(1);
  };

  return (
    <div className="support-counter">
      <div id={labelId} className="support-label">How many chai?</div>

      <div className="support-counter__row">
        <ChaiCup size={64} className="support-counter__cup" />
        <span className="support-counter__x" aria-hidden="true">×</span>
        <div className="support-radios" role="radiogroup" aria-labelledby={labelId} aria-describedby={error ? errId : undefined}>
          {options.map((opt, i) => {
            const checked = i === checkedIdx;
            const isCustom = opt === 'custom';
            return (
              <button
                key={opt}
                ref={(el) => { radioRefs.current[i] = el; }}
                type="button"
                role="radio"
                aria-checked={checked}
                aria-label={isCustom ? 'Custom number of chai' : `${opt} chai`}
                tabIndex={checked || (checkedIdx < 0 && i === 0) ? 0 : -1}
                className={`support-radio${isCustom ? ' support-radio--custom' : ''}`}
                onClick={() => { pick(opt); if (isCustom) requestAnimationFrame(() => inputRef.current?.focus()); }}
                onKeyDown={(e) => onKeyDown(e, i)}
              >
                {isCustom ? 'Custom' : opt}
              </button>
            );
          })}
        </div>
      </div>

      {custom && (
        <div className="support-stepper" role="group" aria-label="Custom number of chai">
          <button type="button" className="support-stepper__btn" aria-label="One less chai" aria-disabled={value <= 1} onClick={() => step(-1)}>−</button>
          <input
            ref={inputRef}
            id={inputId}
            className="support-stepper__input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            role="spinbutton"
            aria-label="Number of chai"
            aria-valuemin={1}
            aria-valuemax={max}
            aria-valuenow={value || undefined}
            aria-invalid={error ? true : undefined}
            value={draft ?? String(value)}
            onChange={onInput}
            onBlur={onBlur}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') { e.preventDefault(); step(1); }
              if (e.key === 'ArrowDown') { e.preventDefault(); step(-1); }
            }}
          />
          <button type="button" className="support-stepper__btn" aria-label="One more chai" aria-disabled={value >= max} onClick={() => step(1)}>+</button>
          <span className="support-stepper__max">max {max}</span>
        </div>
      )}

      <div className="support-tray" aria-hidden="true">
        {Array.from({ length: TRAY_SLOTS }, (_, i) => (
          <span key={i} className="support-tray__cup" data-on={i < shown} style={{ '--i': i }}>
            <ChaiCup size={40} steaming={false} />
          </span>
        ))}
        <span className="support-tray__more" data-on={overflow > 0}>+{overflow || ''}</span>
      </div>

      {error && <div id={errId} className="field__error" role="alert">{error}</div>}
    </div>
  );
}
