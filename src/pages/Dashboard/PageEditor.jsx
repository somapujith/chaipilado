import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '@/lib/api.js';
import { useAuth } from '@/lib/auth.jsx';
import { formatINR } from '@/lib/upi.js';
import {
  AVATAR_BGS, AVATAR_EMOJIS, CATEGORIES, COVER_THEMES, LIMITS, MAX_CHAI_PRICE, MIN_CHAI_PRICE,
} from '@/lib/constants.js';
import Avatar from '@/components/ui/Avatar.jsx';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import Field from '@/components/ui/Field.jsx';
import { toast } from '@/components/ui/toast.jsx';
import Icon from './Icons.jsx';
import { useDash } from './ctx.js';
import { imageToAvatarDataUrl } from './helpers.js';

const PRICE_PRESETS = [10, 20, 30, 50, 100];
// Real colour names for AVATAR_BGS (same order), so the swatches don't read as "Background 1..6".
const BG_NAMES = ['Marigold', 'Kulhad', 'Cardamom', 'Gulabi', 'Aasmani', 'Malai'];

/** Arrow / Home / End navigation for a roving-tabindex radiogroup; selection follows focus. */
function rovingKeys(e, i, count, pick, refs) {
  let next = null;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % count;
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + count) % count;
  else if (e.key === 'Home') next = 0;
  else if (e.key === 'End') next = count - 1;
  if (next === null) return;
  e.preventDefault();
  pick(next);
  refs.current[next]?.focus();
}
const DEFAULT_EMOJI_AVATAR = { kind: 'emoji', emoji: AVATAR_EMOJIS[0], bg: AVATAR_BGS[0] };

const fromCreator = (c) => ({
  name: c.name || '',
  tagline: c.tagline || '',
  about: c.about || '',
  category: c.category || '',
  cover: c.cover || COVER_THEMES[0],
  avatar: c.avatar || DEFAULT_EMOJI_AVATAR,
  links: (c.links || []).map((l) => ({ label: l.label || '', url: l.url || '' })),
  thankYou: c.thankYou || '',
  chaiPrice: String(c.chaiPrice ?? ''),
});

const normalizeUrl = (u) => {
  const v = u.trim();
  return v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v;
};
const isHttpUrl = (u) => {
  if (/\s/.test(u)) return false; // Chrome would silently percent-encode spaces in the host
  try { const x = new URL(u); return (x.protocol === 'http:' || x.protocol === 'https:') && x.hostname.includes('.'); } catch { return false; }
};

function validate(f) {
  const e = {};
  if (!f.name.trim()) e.name = 'Your page needs a name.';
  else if (f.name.length > LIMITS.name) e.name = `Keep it under ${LIMITS.name} characters.`;
  if (f.tagline.length > LIMITS.tagline) e.tagline = `Keep it under ${LIMITS.tagline} characters.`;
  if (f.about.length > LIMITS.about) e.about = `Keep it under ${LIMITS.about} characters.`;
  if (f.thankYou.length > LIMITS.thankYou) e.thankYou = `Keep it under ${LIMITS.thankYou} characters.`;
  const price = Number(f.chaiPrice);
  if (!Number.isInteger(price) || price < MIN_CHAI_PRICE || price > MAX_CHAI_PRICE) e.chaiPrice = `Pick a whole number from ${formatINR(MIN_CHAI_PRICE)} to ${formatINR(MAX_CHAI_PRICE)}.`;
  const linkErrs = f.links.map((l) => {
    const le = {};
    const empty = !l.label.trim() && !l.url.trim();
    if (empty) return le;
    if (!l.label.trim()) le.label = 'Add a label.';
    else if (l.label.length > 40) le.label = 'Max 40 characters.';
    if (!l.url.trim()) le.url = 'Add a URL.';
    else if (!isHttpUrl(normalizeUrl(l.url))) le.url = 'Enter a valid web address.';
    return le;
  });
  if (linkErrs.some((x) => x.label || x.url)) e.linkRows = linkErrs;
  return e;
}

function Count({ value, max }) {
  const n = value.length;
  return <span className={`dash-count${n > max ? ' is-over' : n > max * 0.9 ? ' is-near' : ''}`} aria-hidden="true">{n}/{max}</span>;
}

function Preview({ form, handle }) {
  const price = Number(form.chaiPrice) || 0;
  const first = (form.name || handle).split(' ')[0];
  return (
    <aside className="dash-preview" aria-label="Live preview of your page">
      <p className="eyebrow dash-preview__eyebrow">Live preview</p>
      <div className="dash-pv card">
        <div className={`dash-pv__cover cover--${form.cover}`} />
        <div className="dash-pv__head">
          <Avatar avatar={form.avatar} name={form.name} size={72} className="dash-pv__ava" />
          <h2 className="dash-pv__name">{form.name || 'Your name'}</h2>
          <p className="dash-pv__tag">{form.tagline || 'Your tagline appears here'}</p>
          {form.category && <span className="chip chip--yellow dash-pv__cat">{form.category}</span>}
        </div>
        {form.about && <p className="dash-pv__about">{form.about}</p>}
        <div className="dash-pv__widget" aria-hidden="true">
          <div className="dash-pv__widget-title"><ChaiCup size={36} steaming={false} /> Buy {first} a chai</div>
          <div className="dash-pv__prices">
            {[1, 3, 5].map((n) => <span key={n} className={`dash-pv__price${n === 1 ? ' is-on' : ''}`}>{n} × {formatINR(price)}</span>)}
          </div>
          <span className="btn btn--sm dash-pv__cta">Support {formatINR(price)}</span>
        </div>
        {form.links.some((l) => l.label.trim()) && (
          <ul className="dash-pv__links" aria-hidden="true">
            {form.links.filter((l) => l.label.trim()).map((l, i) => <li key={i}>{l.label}</li>)}
          </ul>
        )}
      </div>
    </aside>
  );
}

export default function PageEditor() {
  const { creator } = useDash();
  const { updateProfile } = useAuth();
  const base = useMemo(() => fromCreator(creator), [creator]);
  const [form, setForm] = useState(base);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [avatarErr, setAvatarErr] = useState('');
  const [emojiAv, setEmojiAv] = useState(creator.avatar?.kind === 'emoji' ? creator.avatar : DEFAULT_EMOJI_AVATAR);
  const emojiRefs = useRef([]);
  const bgRefs = useRef([]);
  const linksRef = useRef(null);
  const addLinkRef = useRef(null);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(base), [form, base]);

  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };
  const onText = (k) => (e) => set(k)(e.target.value);

  const setLink = (i, patch) => {
    setForm((f) => ({ ...f, links: f.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
    setErrors((e) => (e.linkRows || e.links ? { ...e, linkRows: undefined, links: undefined } : e));
  };
  const addLink = () => setForm((f) => (f.links.length >= LIMITS.links ? f : { ...f, links: [...f.links, { label: '', url: '' }] }));
  const removeLink = (i) => {
    setForm((f) => ({ ...f, links: f.links.filter((_, j) => j !== i) }));
    // the focused remove button disappears: land on the next row's first field, else the previous one, else "Add link"
    requestAnimationFrame(() => {
      const rows = linksRef.current?.querySelectorAll('.dash-linkrow input') || [];
      const firsts = Array.from(rows).filter((_, k) => k % 2 === 0);
      (firsts[i] || firsts[i - 1] || addLinkRef.current)?.focus();
    });
  };

  const pickEmoji = (patch) => {
    const next = { ...emojiAv, ...patch, kind: 'emoji' };
    setEmojiAv(next);
    set('avatar')(next);
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarErr('');
    setUploading(true);
    try {
      const dataUrl = await imageToAvatarDataUrl(file, LIMITS.avatarDataUrl);
      set('avatar')({ kind: 'image', dataUrl });
    } catch (err) {
      setAvatarErr(err.message);
    } finally {
      setUploading(false);
    }
  };

  const discard = () => { if (saving || !dirty) return; setForm(base); setErrors({}); setAvatarErr(''); };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (saving || !dirty) return;
    const links = form.links.map((l) => ({ label: l.label.trim(), url: normalizeUrl(l.url) }));
    const clean = { ...form, links };
    const v = validate({ ...clean, links: form.links });
    if (Object.keys(v).length) {
      setErrors(v);
      toast('Fix the highlighted fields first.', 'error');
      requestAnimationFrame(() => document.querySelector('.dash-editor [aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true);
    try {
      const patch = {
        name: form.name.trim(),
        tagline: form.tagline.trim(),
        about: form.about,
        cover: form.cover,
        avatar: form.avatar,
        links: links.filter((l) => l.label && l.url),
        thankYou: form.thankYou.trim(),
        chaiPrice: Number(form.chaiPrice),
      };
      if (form.category) patch.category = form.category;
      const updated = await updateProfile(patch);
      setForm(fromCreator(updated));
      setErrors({});
      toast('Page saved. Looking good!', 'success');
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors(err.fields);
        toast('Some fields need attention.', 'error');
        requestAnimationFrame(() => document.querySelector('.dash-editor [aria-invalid="true"]')?.focus());
      } else {
        toast(err.message || "Couldn't save. Please try again.", 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const e = errors;
  const rowErrs = e.linkRows || [];

  return (
    <form className="dash-page dash-editor" onSubmit={onSubmit} noValidate>
      <div className="dash-editor__grid">
        <div className="dash-editor__form">
          <section className="card dash-card" aria-labelledby="ed-id">
            <h2 id="ed-id" className="dash-card__title">About you</h2>
            <Field label="Page name" error={e.name}>
              {(p) => (<><input className="input" {...p} value={form.name} onChange={onText('name')} maxLength={LIMITS.name + 20} autoComplete="name" /><Count value={form.name} max={LIMITS.name} /></>)}
            </Field>
            <Field label="Tagline" hint="One line that says what you make." error={e.tagline}>
              {(p) => (<><input className="input" {...p} value={form.tagline} onChange={onText('tagline')} placeholder="Writing about chai, code & cities" /><Count value={form.tagline} max={LIMITS.tagline} /></>)}
            </Field>
            <Field label="About" hint="Tell supporters your story. Plain text; blank lines make paragraphs." error={e.about}>
              {(p) => (<><textarea className="textarea dash-about" {...p} value={form.about} onChange={onText('about')} rows={6} /><Count value={form.about} max={LIMITS.about} /></>)}
            </Field>
            <Field label="Category" error={e.category}>
              {(p) => (
                <select className="select" {...p} value={form.category} onChange={onText('category')}>
                  <option value="">Choose a category</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
            </Field>
          </section>

          <section className="card dash-card" aria-labelledby="ed-look">
            <h2 id="ed-look" className="dash-card__title">Look and feel</h2>

            <fieldset className="dash-fieldset">
              <legend className="field__label">Cover</legend>
              <div className="dash-swatches" role="radiogroup" aria-label="Cover theme">
                {COVER_THEMES.map((c) => (
                  <label key={c} className={`dash-swatch cover--${c}${form.cover === c ? ' is-on' : ''}`}>
                    <input type="radio" name="cover" value={c} checked={form.cover === c} onChange={() => set('cover')(c)} />
                    <span className="sr-only">{c}</span>
                    {form.cover === c && <Icon name="check" size={18} />}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="dash-fieldset">
              <legend className="field__label">Avatar</legend>
              <div className="dash-avatar-ed">
                <Avatar avatar={form.avatar} name={form.name} size={72} />
                <div className="dash-avatar-ed__ctrl">
                  <div className="dash-seg" role="group" aria-label="Avatar type">
                    <button type="button" aria-pressed={form.avatar.kind === 'emoji'} onClick={() => pickEmoji({})}>Emoji</button>
                    <label className={`dash-seg__file${form.avatar.kind === 'image' ? ' is-on' : ''}`}>
                      <input type="file" accept="image/*" onChange={onFile} disabled={uploading} />
                      <Icon name="upload" size={16} /> {uploading ? 'Resizing…' : form.avatar.kind === 'image' ? 'Replace photo' : 'Upload photo'}
                    </label>
                  </div>
                  {form.avatar.kind === 'emoji' && (
                    <>
                      <div className="dash-emojis" role="radiogroup" aria-label="Avatar emoji">
                        {AVATAR_EMOJIS.map((em, i) => {
                          const checked = emojiAv.emoji === em;
                          const cur = AVATAR_EMOJIS.indexOf(emojiAv.emoji);
                          return (
                            <button
                              key={em}
                              ref={(el) => { emojiRefs.current[i] = el; }}
                              type="button"
                              role="radio"
                              aria-checked={checked}
                              aria-label={em}
                              tabIndex={checked || (cur < 0 && i === 0) ? 0 : -1}
                              className={checked ? 'is-on' : ''}
                              onClick={() => pickEmoji({ emoji: em })}
                              onKeyDown={(ev) => rovingKeys(ev, i, AVATAR_EMOJIS.length, (n) => pickEmoji({ emoji: AVATAR_EMOJIS[n] }), emojiRefs)}
                            >{em}</button>
                          );
                        })}
                      </div>
                      <div className="dash-bgs" role="radiogroup" aria-label="Avatar background colour">
                        {AVATAR_BGS.map((bg, i) => {
                          const checked = emojiAv.bg === bg;
                          const cur = AVATAR_BGS.indexOf(emojiAv.bg);
                          return (
                            <button
                              key={bg}
                              ref={(el) => { bgRefs.current[i] = el; }}
                              type="button"
                              role="radio"
                              aria-checked={checked}
                              aria-label={BG_NAMES[i] || `Colour ${i + 1}`}
                              tabIndex={checked || (cur < 0 && i === 0) ? 0 : -1}
                              className={checked ? 'is-on' : ''}
                              style={{ background: bg }}
                              onClick={() => pickEmoji({ bg })}
                              onKeyDown={(ev) => rovingKeys(ev, i, AVATAR_BGS.length, (n) => pickEmoji({ bg: AVATAR_BGS[n] }), bgRefs)}
                            />
                          );
                        })}
                      </div>
                    </>
                  )}
                  {form.avatar.kind === 'image' && (
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => pickEmoji({})}>Use an emoji instead</button>
                  )}
                  <p className="field__hint">Photos are cropped square and shrunk to 256px for you.</p>
                  {(avatarErr || e.avatar) && <p className="field__error" role="alert">{avatarErr || e.avatar}</p>}
                </div>
              </div>
            </fieldset>
          </section>

          <section className="card dash-card" aria-labelledby="ed-links">
            <h2 id="ed-links" className="dash-card__title">Links</h2>
            <p className="muted">Your website, GitHub, Instagram. Up to {LIMITS.links}.</p>
            {form.links.length === 0 && <p className="dash-empty-line">No links yet.</p>}
            <ul className="dash-links" ref={linksRef}>
              {form.links.map((l, i) => (
                <li key={i} className="dash-linkrow">
                  <div className="dash-linkrow__f">
                    <Field label={`Link ${i + 1} label`} error={rowErrs[i]?.label}>
                      {(p) => <input className="input" {...p} value={l.label} onChange={(ev) => setLink(i, { label: ev.target.value })} placeholder="My blog" maxLength={60} />}
                    </Field>
                    <Field label={`Link ${i + 1} URL`} error={rowErrs[i]?.url}>
                      {(p) => <input className="input" {...p} type="url" inputMode="url" value={l.url} onChange={(ev) => setLink(i, { url: ev.target.value })} onBlur={() => l.url.trim() && setLink(i, { url: normalizeUrl(l.url) })} placeholder="https://example.com" />}
                    </Field>
                  </div>
                  <button type="button" className="btn btn--white btn--sm dash-iconbtn" onClick={() => removeLink(i)} aria-label={`Remove link ${i + 1}`}><Icon name="trash" size={18} /></button>
                </li>
              ))}
            </ul>
            {typeof e.links === 'string' && <p className="field__error" role="alert">{e.links}</p>}
            <button type="button" ref={addLinkRef} className="btn btn--white btn--sm" aria-disabled={form.links.length >= LIMITS.links || undefined} onClick={addLink}>
              <Icon name="plus" size={18} /> Add link
            </button>
          </section>

          <section className="card dash-card" aria-labelledby="ed-thanks">
            <h2 id="ed-thanks" className="dash-card__title">Thank-you &amp; price</h2>
            <Field label="Thank-you message" hint="Shown to supporters right after they pay." error={e.thankYou}>
              {(p) => (<><textarea className="textarea" {...p} rows={3} value={form.thankYou} onChange={onText('thankYou')} placeholder="Shabaash! Your chai keeps me writing." /><Count value={form.thankYou} max={LIMITS.thankYou} /></>)}
            </Field>
            <Field label="Price of one chai" hint={`Between ${formatINR(MIN_CHAI_PRICE)} and ${formatINR(MAX_CHAI_PRICE)}. Supporters can buy several.`} error={e.chaiPrice}>
              {(p) => (
                <>
                  <div className="input-group dash-price">
                    <span className="input-group__affix">₹</span>
                    <input className="input" {...p} type="number" inputMode="numeric" min={MIN_CHAI_PRICE} max={MAX_CHAI_PRICE} step="1" value={form.chaiPrice} onChange={onText('chaiPrice')} />
                  </div>
                  <div className="dash-presets" role="group" aria-label="Price presets">
                    {PRICE_PRESETS.map((n) => (
                      <button key={n} type="button" className="dash-preset" aria-pressed={Number(form.chaiPrice) === n} onClick={() => set('chaiPrice')(String(n))}>{formatINR(n)}</button>
                    ))}
                  </div>
                </>
              )}
            </Field>
          </section>
        </div>

        <Preview form={form} handle={creator.handle} />
      </div>

      <div className={`dash-savebar${dirty ? ' is-dirty' : ''}`} role="region" aria-label="Save changes">
        <span className="dash-savebar__msg" aria-live="polite">{dirty ? 'You have unsaved changes' : 'All changes saved'}</span>
        <button type="button" className="btn btn--ghost btn--sm" aria-disabled={!dirty || saving || undefined} onClick={discard}>Discard</button>
        <button type="submit" className="btn btn--dark" aria-disabled={!dirty || saving || undefined}>{saving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  );
}
