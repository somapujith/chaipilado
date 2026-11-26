import { useMemo, useRef, useState } from 'react';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import { STYLE_PRESETS, sanitizeStyle } from '@/lib/upiqr/index.js';
import { RadioGroup, ColorField, Range, Check, ModuleIcon, FinderIcon } from './Controls.jsx';
import { fileToLogoDataUrl } from './hooks.js';

const MODULE_SHAPES = ['square', 'rounded', 'dots', 'diamond'];
const FINDER_SHAPES = ['square', 'rounded', 'circle'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const lower = (s) => (s ? String(s).toLowerCase() : null);

const keyOf = (s) =>
  JSON.stringify([
    lower(s.fg), lower(s.bg), s.moduleShape, s.finderShape, lower(s.finderColor),
    s.gradient ? [lower(s.gradient.from), lower(s.gradient.to), s.gradient.angle] : null,
  ]);

const gradientCss = (g) => `linear-gradient(${g.angle ?? 45}deg, ${g.from}, ${g.to})`;

export default function StylePanel({ style, patch, applyPreset, lastImage, setLastImage }) {
  const fileRef = useRef(null);
  const [wantImage, setWantImage] = useState(false);
  const [logoError, setLogoError] = useState('');

  const presets = useMemo(() => STYLE_PRESETS.map((p) => ({ ...p, full: sanitizeStyle(p.style) })), []);
  const presetKeys = useMemo(() => presets.map((p) => keyOf(p.full)), [presets]);
  const activePreset = presets[presetKeys.indexOf(keyOf(style))]?.id ?? '';

  const logoMode = style.logo ? style.logo.kind : wantImage ? 'image' : 'none';
  const hasLogo = !!style.logo;

  function pickLogo(mode) {
    setLogoError('');
    if (mode === 'none') {
      setWantImage(false);
      patch({ logo: null });
    } else if (mode === 'chai') {
      setWantImage(false);
      patch({ logo: { kind: 'chai' } });
    } else if (lastImage) {
      setWantImage(true);
      patch({ logo: { kind: 'image', dataUrl: lastImage } });
    } else {
      setWantImage(true);
      patch({ logo: null });
      fileRef.current?.click();
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await fileToLogoDataUrl(file, 256);
      setLastImage(dataUrl);
      setWantImage(true);
      setLogoError('');
      patch({ logo: { kind: 'image', dataUrl } });
    } catch (err) {
      setLogoError(err.message);
    }
  }

  const g = style.gradient;

  return (
    <section className="card upiqr-card" aria-labelledby="upiqr-style-h">
      <h2 id="upiqr-style-h" className="upiqr-card__title">Make it yours</h2>

      <RadioGroup
        legend="Style presets"
        value={activePreset}
        onChange={(id) => applyPreset(presets.find((p) => p.id === id))}
        minWidth="6.75rem"
        options={presets.map((p) => ({
          value: p.id,
          label: p.name,
          icon: (
            <span className="upiqr-swatch" style={{ background: p.full.bg }} aria-hidden="true">
              <span className="upiqr-swatch__dot" style={{ background: p.full.gradient ? gradientCss(p.full.gradient) : p.full.fg }} />
            </span>
          ),
        }))}
      />

      <div className="upiqr-split upiqr-split--stack">
        <RadioGroup
          legend="Dot shape"
          value={style.moduleShape}
          onChange={(v) => patch({ moduleShape: v })}
          minWidth="6rem"
          options={MODULE_SHAPES.map((s) => ({ value: s, label: cap(s), icon: <ModuleIcon shape={s} /> }))}
        />
        <RadioGroup
          legend="Corner eye shape"
          value={style.finderShape}
          onChange={(v) => patch({ finderShape: v })}
          minWidth="6rem"
          options={FINDER_SHAPES.map((s) => ({ value: s, label: cap(s), icon: <FinderIcon shape={s} /> }))}
        />
      </div>

      <fieldset className="upiqr-fieldset">
        <legend className="upiqr-legend">Colours</legend>
        <div className="upiqr-colors">
          <ColorField label={g ? 'Gradient start' : 'Code colour'} value={g ? g.from : style.fg} onChange={(v) => (g ? patch({ gradient: { ...g, from: v } }) : patch({ fg: v }))} />
          {g && <ColorField label="Gradient end" value={g.to} onChange={(v) => patch({ gradient: { ...g, to: v } })} />}
          <ColorField label="Background" value={style.bg} onChange={(v) => patch({ bg: v })} />
        </div>
        <div className="upiqr-checks">
          <Check checked={!!g} onChange={(on) => patch({ gradient: on ? { from: style.fg, to: '#c2431e', angle: 45 } : null })}>Use a gradient</Check>
          <Check checked={!style.finderColor} onChange={(same) => patch({ finderColor: same ? null : style.fg })}>Corner eyes match the code colour</Check>
        </div>
        {style.finderColor && <ColorField label="Corner eye colour" value={style.finderColor} onChange={(v) => patch({ finderColor: v })} />}
        {g && (
          <Range label="Gradient angle" value={g.angle ?? 45} min={0} max={360} step={15} format={(v) => `${v}°`} onChange={(a) => patch({ gradient: { ...g, angle: a } })} />
        )}
      </fieldset>

      <RadioGroup
        legend="Centre logo"
        value={logoMode}
        onChange={pickLogo}
        minWidth="6.5rem"
        options={[
          { value: 'none', label: 'None', icon: <span className="upiqr-logo-ico" aria-hidden="true">∅</span> },
          { value: 'chai', label: 'Chai cup', icon: <ChaiCup size={28} steaming={false} /> },
          { value: 'image', label: 'Your image', icon: <span className="upiqr-logo-ico" aria-hidden="true">⬆</span> },
        ]}
      />
      <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={onFile} aria-label="Upload a centre logo image" />
      {logoMode === 'image' && (
        <div className="upiqr-upload">
          {style.logo?.dataUrl && <img src={style.logo.dataUrl} alt="Your logo" className="upiqr-upload__thumb" width="48" height="48" />}
          <button type="button" className="btn btn--sm btn--white" onClick={() => fileRef.current?.click()}>
            {style.logo?.dataUrl ? 'Change image' : 'Choose image'}
          </button>
          <span className="field__hint">Stays in your browser. Shrunk to 256px.</span>
        </div>
      )}
      <div aria-live="polite">{logoError && <p className="field__error">{logoError}</p>}</div>
      <Range
        label="Logo size"
        value={style.logoScale}
        min={0.1}
        max={0.25}
        step={0.01}
        disabled={!hasLogo}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => patch({ logoScale: v })}
        hint={hasLogo ? 'Bigger logos hide more of the code. Keep it small and test-scan.' : undefined}
      />

      <div className="upiqr-split upiqr-split--tight">
        <div className="field">
          <label className="field__label" htmlFor="upiqr-ecl">Error correction</label>
          <select id="upiqr-ecl" className="select" value={hasLogo ? 'H' : style.ecl} disabled={hasLogo} onChange={(e) => patch({ ecl: e.target.value })} aria-describedby="upiqr-ecl-note">
            <option value="L">L - smallest, 7% repair</option>
            <option value="M">M - balanced, 15% repair</option>
            <option value="Q">Q - sturdy, 25% repair</option>
            <option value="H">H - strongest, 30% repair</option>
          </select>
          <span id="upiqr-ecl-note" className="field__hint">{hasLogo ? 'Locked to H while a logo covers the centre.' : 'Higher survives smudges and print wear.'}</span>
        </div>
        <Range label="Quiet border" value={style.margin} min={0} max={8} step={1} format={(v) => `${v} modules`} onChange={(v) => patch({ margin: v })} hint="Phones need 4 or more to scan reliably." />
      </div>
    </section>
  );
}
