import { useRef, useState } from 'react';
import Field from '@/components/ui/Field.jsx';
import Button from '@/components/ui/Button.jsx';
import Avatar from '@/components/ui/Avatar.jsx';
import { useAuth } from '@/lib/auth.jsx';
import { AVATAR_BGS, AVATAR_EMOJIS, CATEGORIES, COVER_THEMES, LIMITS } from '@/lib/constants.js';
import { ACCEPTED_IMAGES, avatarFromForm, errorMessage, focusFirstInvalid, processAvatarFile, useBannerFocus } from '../helpers.js';

const BG_NAMES = ['Marigold', 'Kulhad', 'Cardamom', 'Gulabi', 'Aasmani', 'Malai'];
const COVER_NAMES = { marigold: 'Marigold', kulhad: 'Kulhad', cardamom: 'Cardamom', masala: 'Masala', dusk: 'Dusk', sugar: 'Sugar' };

export default function StoryStep({ form, update, onNext }) {
  const { updateProfile } = useAuth();
  const fileRef = useRef(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const formRef = useRef(null);
  const bannerRef = useBannerFocus(banner);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    setPhotoBusy(true);
    try {
      update({ photo: await processAvatarFile(file) });
    } catch (err) {
      setPhotoError(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setBanner('');
    setErrors({});
    try {
      const patch = {
        avatar: avatarFromForm(form),
        tagline: form.tagline.trim(),
        about: form.about.trim(),
        cover: form.cover,
      };
      if (form.category) patch.category = form.category;
      await updateProfile(patch);
      onNext();
    } catch (err) {
      setErrors(err.fields || {});
      setBanner(err.fields ? 'Please fix the highlighted bits and try again.' : errorMessage(err));
      setBusy(false);
      if (err.fields) focusFirstInvalid(formRef);
    }
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <p className="eyebrow onb-eyebrow">Step 3 of 5</p>
      <h1 className="onb-title" tabIndex={-1} data-step-heading>Tell your story</h1>
      <p className="onb-lead">Thoda apne baare mein batao. You can change all of this later from your dashboard.</p>

      {banner && <div className="onb-banner" role="alert" tabIndex={-1} ref={bannerRef}>{banner}</div>}

      <fieldset className="onb-fieldset">
        <legend className="field__label">Your avatar</legend>
        <div className="onb-avatar-row">
          <Avatar avatar={avatarFromForm(form)} name={form.name || 'You'} size={84} />
          <div className="onb-avatar-actions">
            <input ref={fileRef} type="file" accept={ACCEPTED_IMAGES.join(',')} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
            <Button size="sm" variant="white" onClick={() => { if (!photoBusy) fileRef.current?.click(); }} aria-disabled={photoBusy || undefined}>
              {photoBusy ? 'Preparing…' : form.photo ? 'Change photo' : 'Upload a photo'}
            </Button>
            {form.photo && <Button size="sm" variant="ghost" onClick={() => { setPhotoError(''); update({ photo: null }); }}>Remove photo</Button>}
            <span className="field__hint">PNG, JPG or WebP, up to 5 MB.</span>
          </div>
        </div>
        {photoError && <p className="field__error" role="alert">{photoError}</p>}
        {errors.avatar && <p className="field__error" role="alert">{errors.avatar}</p>}
      </fieldset>

      <fieldset className="onb-fieldset">
        <legend className="field__label">{form.photo ? 'Or pick an emoji instead' : 'Pick an emoji'}</legend>
        <div className="onb-emoji-grid">
          {AVATAR_EMOJIS.map((em) => (
            <label key={em} className="onb-opt">
              <input type="radio" name="onb-emoji" className="sr-only" checked={!form.photo && form.emoji === em} onChange={() => update({ emoji: em, photo: null })} />
              <span className="onb-opt__face onb-opt__face--emoji" aria-hidden="true">{em}</span>
              <span className="sr-only">Emoji {em}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="onb-fieldset">
        <legend className="field__label">Background colour</legend>
        <div className="onb-swatches">
          {AVATAR_BGS.map((bg, i) => (
            <label key={bg} className="onb-opt">
              <input type="radio" name="onb-bg" className="sr-only" checked={!form.photo && form.bg === bg} onChange={() => update({ bg, photo: null })} />
              <span className="onb-opt__face onb-opt__face--round" style={{ background: bg }} aria-hidden="true" />
              <span className="sr-only">{BG_NAMES[i] || `Colour ${i + 1}`}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Field label="Tagline" hint={`One line about what you do. ${form.tagline.length}/${LIMITS.tagline}`} error={errors.tagline}>
        {(p) => (
          <input {...p} className="input" value={form.tagline} maxLength={LIMITS.tagline} placeholder="Illustrator drawing tiny cities, one chai at a time" onChange={(e) => update({ tagline: e.target.value.slice(0, LIMITS.tagline) })} />
        )}
      </Field>

      <Field label="About you" hint={`${form.about.length}/${LIMITS.about}`} error={errors.about}>
        {(p) => (
          <textarea
            {...p}
            className="textarea"
            rows={5}
            value={form.about}
            maxLength={LIMITS.about}
            placeholder={'Hi, I’m Asha! I draw little Indian cities and share the sketches for free. Your chai keeps my pens full and my late-night sessions going. Thank you for being here ☕'}
            onChange={(e) => update({ about: e.target.value.slice(0, LIMITS.about) })}
          />
        )}
      </Field>

      <Field label="Category" error={errors.category}>
        {(p) => (
          <select {...p} className="select" value={form.category} onChange={(e) => update({ category: e.target.value })}>
            <option value="">Choose what you create…</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </Field>

      <fieldset className="onb-fieldset">
        <legend className="field__label">Cover style</legend>
        <div className="onb-covers">
          {COVER_THEMES.map((c) => (
            <label key={c} className="onb-opt">
              <input type="radio" name="onb-cover" className="sr-only" checked={form.cover === c} onChange={() => update({ cover: c })} />
              <span className={`onb-opt__face onb-opt__face--cover cover--${c}`} aria-hidden="true" />
              <span className="sr-only">{COVER_NAMES[c] || c}</span>
            </label>
          ))}
        </div>
        {errors.cover && <p className="field__error" role="alert">{errors.cover}</p>}
      </fieldset>

      <div className="onb-actions">
        <Button type="submit" size="lg" aria-disabled={busy || undefined}>{busy ? 'Saving…' : 'Continue'}</Button>
      </div>
    </form>
  );
}
