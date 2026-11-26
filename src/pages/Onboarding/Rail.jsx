import Logo from '@/components/ui/Logo.jsx';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import Avatar from '@/components/ui/Avatar.jsx';
import { formatINR } from '@/lib/upi.js';
import { STEPS, avatarFromForm } from './helpers.js';

const COPY = [
  { title: 'Grab your corner of the counter.', body: 'Your link is your address. Pick something short that your fans will remember.' },
  { title: 'Bas ek minute.', body: 'An email and a password. No card, no fees, no catch.' },
  { title: 'Let people meet you.', body: 'A face, a line and a little story: that is what makes someone want to buy you a chai.' },
  { title: 'Where should chai go?', body: 'Paste your UPI ID. Supporters pay you directly and we stay out of the way.' },
  { title: 'Shabaash! You are live.', body: 'Share your link and wait for the first "chai pila do".' },
];

/** Live mock-up of the creator's page; updates as they type. */
export function PreviewCard({ form }) {
  const name = form.name.trim() || 'Your name';
  return (
    <div className="onb-preview" aria-hidden="true">
      <div className={`onb-preview__cover cover--${form.cover}`} />
      <div className="onb-preview__body">
        <Avatar avatar={avatarFromForm(form)} size={60} className="onb-preview__avatar" />
        <p className="onb-preview__name">{name}</p>
        <p className="onb-preview__url">chaipilado.in/{form.handle || 'yourname'}</p>
        <p className={`onb-preview__tag${form.tagline ? '' : ' is-empty'}`}>{form.tagline || 'Your tagline shows up here'}</p>
        {form.about && <p className="onb-preview__about">{form.about}</p>}
        <div className="onb-preview__cta">
          <span>☕</span> Chai pila do · {formatINR(form.chaiPrice)}
        </div>
      </div>
    </div>
  );
}

/** Left yellow rail (desktop). */
export function Rail({ step, form }) {
  const copy = COPY[step - 1];
  return (
    <aside className="onb-rail" aria-label="Your progress and page preview">
      <Logo />
      <ol className="onb-steps">
        {STEPS.map((s, i) => {
          const n = i + 1;
          const state = n < step ? 'done' : n === step ? 'current' : 'todo';
          return (
            <li key={s.id} className={`onb-steps__item is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="onb-steps__dot" aria-hidden="true">{state === 'done' ? '✓' : n}</span>
              <span className="onb-steps__label">
                {s.label}
                {state === 'done' && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="onb-rail__copy">
        <div>
          <p className="onb-rail__title">{copy.title}</p>
          <p className="onb-rail__body">{copy.body}</p>
        </div>
        <ChaiCup size={84} className="onb-rail__cup" />
      </div>
      <div className="onb-rail__preview">
        <p className="eyebrow">Live preview</p>
        <PreviewCard form={form} />
      </div>
    </aside>
  );
}

/** Top progress bar (< 860px). */
export function MobileProgress({ step }) {
  return (
    <div className="onb-progress">
      <p className="onb-progress__text">
        <strong>Step {step} of {STEPS.length}</strong> · {STEPS[step - 1].label}
      </p>
      <div className="onb-progress__bar" role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step} aria-valuetext={`Step ${step} of ${STEPS.length}`}>
        {STEPS.map((s, i) => <span key={s.id} className={i < step ? 'is-on' : ''} />)}
      </div>
    </div>
  );
}
