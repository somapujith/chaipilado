import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from '@/components/ui/toast.jsx';
import Icon from './Icons.jsx';

const R = 26;
const C = 2 * Math.PI * R;

function Ring({ done, total }) {
  const pct = total ? done / total : 0;
  return (
    <span className="dash-ring" role="img" aria-label={`${done} of ${total} steps done`}>
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <circle className="dash-ring__track" cx="32" cy="32" r={R} />
        <circle className="dash-ring__bar" cx="32" cy="32" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 32 32)" />
      </svg>
      <span className="dash-ring__text" aria-hidden="true">{done}/{total}</span>
    </span>
  );
}

export default function Checklist({ creator, updateProfile }) {
  const [busy, setBusy] = useState(false);
  const c = creator.onboarding?.checklist || {};
  const steps = [
    { key: 'profile', title: 'Make your page yours', body: 'Add a tagline, a few lines about you and a photo.', done: !!c.profile, action: <Link className="btn btn--white btn--sm" to="/dashboard/page">Edit page</Link> },
    { key: 'upi', title: 'Add your UPI ID', body: 'This is where chai lands, straight in your bank.', done: !!c.upi, action: <Link className="btn btn--white btn--sm" to="/dashboard/upi">Add UPI ID</Link> },
    {
      key: 'shared',
      title: 'Share your link',
      body: 'Put it in your bio, WhatsApp status, GitHub README.',
      done: !!c.shared,
      action: (
        <button
          type="button"
          className="btn btn--white btn--sm"
          aria-disabled={busy || undefined}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            try {
              await updateProfile({ markShared: true });
              toast('Nice! Now go get that chai.', 'success');
              // this button disappears once the step is done: park focus on the card heading
              setTimeout(() => { const h = document.querySelector('#dash-check-h, .dash-allset .dash-card__title'); if (h) { h.tabIndex = -1; h.focus(); } }, 60);
            }
            catch (e) { toast(e.message, 'error'); }
            finally { setBusy(false); }
          }}
        >
          I've shared it
        </button>
      ),
    },
    { key: 'firstSupport', title: 'Get your first chai', body: 'It happens faster once people see your link.', done: !!c.firstSupport, action: <a className="btn btn--white btn--sm" href="#dash-share">Open share kit</a> },
  ];
  const done = steps.filter((s) => s.done).length;

  if (done === steps.length) {
    return (
      <section className="card dash-card dash-allset" aria-label="Get started checklist">
        <Ring done={done} total={steps.length} />
        <div>
          <h2 className="dash-card__title">All set. Shabaash!</h2>
          <p className="muted dash-nomargin">Your page is live, UPI is connected and chai is flowing.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="card dash-card" aria-labelledby="dash-check-h">
      <div className="dash-card__head">
        <div>
          <h2 id="dash-check-h" className="dash-card__title">Get started</h2>
          <p className="muted dash-nomargin">A few quick steps to your first chai.</p>
        </div>
        <Ring done={done} total={steps.length} />
      </div>
      <ol className="dash-steps">
        {steps.map((s) => (
          <li key={s.key} className={`dash-step${s.done ? ' is-done' : ''}`}>
            <span className="dash-step__mark" aria-hidden="true">{s.done ? <Icon name="check" size={16} /> : null}</span>
            <div className="dash-step__text">
              <strong>{s.title}<span className="sr-only">{s.done ? ' (done)' : ' (to do)'}</span></strong>
              {!s.done && <span className="muted">{s.body}</span>}
            </div>
            {!s.done && <div className="dash-step__act">{s.action}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}
