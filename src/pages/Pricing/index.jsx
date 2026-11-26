import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import ChaiCup from '../../components/ui/ChaiCup.jsx';
import Button from '../../components/ui/Button.jsx';
import './Pricing.css';

const FEATURES = [
  ['Unlimited supporters', 'No caps on chais, supporters or page views.'],
  ['Your own UPI ID', 'Money lands in your account, not ours.'],
  ['Custom page & cover', 'Avatar, tagline, story, links, thank-you note.'],
  ['Messages from fans', 'Supporters can leave a note with every chai.'],
  ['Shareable QR + embed button', 'Print it, pin it, drop it in your README.'],
  ['Free UPI QR generator', 'Styled QR codes and a printable Scan & Pay poster.'],
  ['Supporter feed', 'A warm wall of every chai you have received.'],
  ['Dashboard & stats', 'Confirm payments, see the month at a glance.'],
  ['No hidden fees', 'Not now, not after 1,000 supporters, not ever.'],
];

const COMPARE = [
  ['Platform fee', '0%', '5–10%'],
  ['Payment processing fee', '₹0', '2.9% + fixed fee per payment'],
  ['Currency', 'INR via UPI', 'USD via cards, with forex markup'],
  ['Payout', 'Instant, to your UPI', 'Scheduled payouts, minimum thresholds'],
  ['Bank / PayPal onboarding', 'None', 'Required'],
];

const FAQ = [
  {
    q: 'Is it really free?',
    a: (
      <>
        <p>Yes. Creating a page, getting supporters and using the tools costs ₹0 — and ChaiPilaDo takes no cut of any chai, so a ₹30 chai means ₹30 in your UPI app.</p>
        <p>Your supporter’s bank or UPI app may have its own rules, but UPI payments between people are generally free of charge in India.</p>
      </>
    ),
  },
  {
    q: 'How will ChaiPilaDo stay free?',
    a: (
      <>
        <p>Because payments are peer-to-peer over UPI, we never process, hold or settle money — so there are no payment-handling costs for us to pass on to you. Running a small website is cheap.</p>
        <p>We won’t make promises about the future that we can’t keep, but one thing is a commitment: there will be no fees on your chai.</p>
      </>
    ),
  },
  {
    q: 'Are there UPI limits?',
    a: <p>UPI has per-transaction and daily limits that are set by banks and NPCI — commonly ₹1 lakh per transaction, but it varies by bank and app. Those limits apply to your supporter’s account; ChaiPilaDo doesn’t add any of its own.</p>,
  },
  {
    q: 'Do I pay tax?',
    a: <p>Support you receive may be taxable income in India, depending on your situation. Please talk to a chartered accountant. We don’t give tax advice.</p>,
  },
  {
    q: 'How do I know someone really paid?',
    a: <p>You check your own UPI app. A supporter can tell us “I’ve paid”, but that claim is unverified until you look at your bank or UPI history and tap <strong>Confirm</strong> in your dashboard. Only confirmed chai counts toward your earnings.</p>,
  },
];

function Tick() {
  return (
    <svg className="pricing-tick" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="var(--cardamom-500)" stroke="var(--ink-900)" strokeWidth="2" />
      <path d="m7 12.5 3.3 3.3L17 9" fill="none" stroke="var(--white)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PersonIcon() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
      <circle cx="28" cy="28" r="26" fill="var(--sky-300)" stroke="var(--ink-900)" strokeWidth="2.5" />
      <circle cx="28" cy="22" r="8" fill="var(--milk)" stroke="var(--ink-900)" strokeWidth="2.5" />
      <path d="M12 46c2-9 8-13 16-13s14 4 16 13" fill="var(--milk)" stroke="var(--ink-900)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true">
      <rect x="3" y="2" width="28" height="40" rx="6" fill="var(--milk)" stroke="var(--ink-900)" strokeWidth="2.5" />
      <rect x="9" y="9" width="16" height="16" rx="2" fill="var(--marigold-500)" stroke="var(--ink-900)" strokeWidth="2" />
      <path d="M12 17h10M17 12v10" stroke="var(--ink-900)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="17" cy="34" r="2.5" fill="var(--ink-900)" />
    </svg>
  );
}

function RupeeCoin({ className = '' }) {
  return (
    <svg className={className} width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <circle cx="17" cy="17" r="15" fill="var(--marigold-500)" stroke="var(--ink-900)" strokeWidth="2.5" />
      <text x="17" y="23.5" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="900" fontSize="19" fill="var(--ink-900)">₹</text>
    </svg>
  );
}

export default function Pricing() {
  useEffect(() => { document.title = 'Pricing — one plan, ₹0 forever · ChaiPilaDo'; }, []);

  return (
    <div className="pricing">
      {/* ---------- hero ---------- */}
      <header className="pricing-hero">
        <div className="container pricing-hero__inner">
          <p className="eyebrow"><span className="deva pricing-hero__deva" lang="hi">मुफ़्त, हमेशा</span> · Pricing</p>
          <h1 className="pricing-hero__title">
            One plan.<br />
            <span className="pricing-hero__zero">₹0.</span>{' '}
            <span className="pricing-hero__forever">Forever.</span>
          </h1>
          <span className="badge-free pricing-hero__sticker" aria-hidden="true">0% platform fee</span>
          <p className="pricing-hero__lede">No tiers, no trial, no “pro” upgrade. Every creator gets everything — and keeps every rupee.</p>
        </div>
      </header>

      {/* ---------- the plan ---------- */}
      <section className="container pricing-plan-wrap" aria-labelledby="pricing-plan-h">
        <div className="pricing-plan">
          <div className="pricing-plan__price">
            <p className="eyebrow">Creator plan</p>
            <h2 id="pricing-plan-h" className="sr-only">The creator plan</h2>
            <p className="pricing-plan__amount">
              <span className="sr-only">0 rupees, forever</span>
              <span className="pricing-plan__rupee" aria-hidden="true">₹</span><span aria-hidden="true">0</span>
            </p>
            <p className="pricing-plan__per">per month. per chai. per everything.</p>
            <Button to="/signup" variant="dark" size="lg" block>Start my page — it’s free</Button>
            <p className="pricing-plan__fine">No card. No bank details. Just your UPI ID.</p>
            <ChaiCup size={120} className="pricing-plan__cup" />
          </div>
          <ul className="pricing-plan__list">
            {FEATURES.map(([title, desc]) => (
              <li key={title} className="pricing-plan__feat">
                <Tick />
                <span><strong>{title}</strong><span className="pricing-plan__desc">{desc}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- where does the money go ---------- */}
      <section className="pricing-flow-section" aria-labelledby="pricing-flow-h">
        <div className="container">
          <div className="pricing-flow-head">
            <p className="eyebrow pricing-flow-head__eyebrow">The honest bit</p>
            <h2 id="pricing-flow-h">Where does the money go?</h2>
            <p className="pricing-flow-head__lede">Straight from your supporter’s UPI app to your UPI ID. ChaiPilaDo shows your page and builds the payment link — we are never in the middle.</p>
          </div>

          <figure className="pricing-flow" aria-labelledby="pricing-flow-cap">
            <ol className="pricing-flow__grid">
              <li className="pricing-node pricing-node--from">
                <PersonIcon />
                <span className="pricing-node__title">Supporter</span>
                <span className="pricing-node__sub">taps “Buy a chai”</span>
              </li>

              <li className="pricing-pipe">
                <span className="pricing-pipe__label"><PhoneIcon /> <span>Their own UPI app</span></span>
                <span className="pricing-pipe__track" aria-hidden="true">
                  <span className="pricing-pipe__line" />
                  <svg className="pricing-pipe__head" width="28" height="28" viewBox="0 0 28 28"><path d="M4 3 25 14 4 25z" fill="var(--marigold-500)" stroke="var(--ink-900)" strokeWidth="2.5" strokeLinejoin="round" /></svg>
                </span>
                <span className="pricing-pipe__coin"><RupeeCoin /> <span>100% of the chai</span></span>
              </li>

              <li className="pricing-node pricing-node--to">
                <span className="pricing-node__upi" aria-hidden="true">@upi</span>
                <span className="pricing-node__title">Your UPI ID</span>
                <span className="pricing-node__sub">your bank, your money</span>
              </li>

              <li className="pricing-aside">
                <span className="pricing-aside__wire" aria-hidden="true" />
                <span className="pricing-aside__box">
                  <ChaiCup size={44} steaming={false} />
                  <span>
                    <strong>ChaiPilaDo</strong>
                    <span className="pricing-aside__tag">not in the money path</span>
                  </span>
                </span>
                <span className="pricing-aside__note">We never touch it.</span>
              </li>
            </ol>
            <figcaption id="pricing-flow-cap" className="pricing-flow__cap">
              How a chai travels: supporter, then their UPI app, then your UPI ID. ChaiPilaDo only builds the link and records the message — it never holds, routes or delays the money.
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ---------- comparison ---------- */}
      <section className="container pricing-compare" aria-labelledby="pricing-compare-h">
        <div className="pricing-compare__head">
          <h2 id="pricing-compare-h">Why ₹0 is possible</h2>
          <p className="muted">Card-based platforms pay for payment processing, currency conversion and payouts — and pass that on to creators. UPI skips all of it.</p>
        </div>
        <div className="pricing-table-wrap" role="region" aria-labelledby="pricing-table-cap" tabIndex={0}>
          <table className="pricing-table">
            <caption id="pricing-table-cap" className="pricing-table__caption">ChaiPilaDo compared with typical international creator-support platforms</caption>
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">What you pay or need</span></th>
                <th scope="col" className="pricing-table__us">ChaiPilaDo</th>
                <th scope="col">Typical international platforms</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([row, us, them]) => (
                <tr key={row}>
                  <th scope="row">{row}</th>
                  <td className="pricing-table__us" data-label="ChaiPilaDo">{us}</td>
                  <td data-label="Typical platform">{them}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="pricing-table__foot">Illustrative, typical values for comparison only — actual fees vary by platform and change over time. Check any platform’s current terms before you decide.</p>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="container pricing-faq" aria-labelledby="pricing-faq-h">
        <div className="pricing-faq__aside">
          <h2 id="pricing-faq-h">Questions, answered</h2>
          <p className="muted">Short, plain answers. Still curious? Write to <a href="mailto:hello@chaipilado.in">hello@chaipilado.in</a>.</p>
        </div>
        <div className="pricing-faq__list">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="pricing-qa">
              <summary className="pricing-qa__q">
                <span>{q}</span>
                <span className="pricing-qa__icon" aria-hidden="true" />
              </summary>
              <div className="pricing-qa__a">{a}</div>
            </details>
          ))}
        </div>
      </section>

      {/* ---------- closing ---------- */}
      <section className="container pricing-close">
        <p className="pricing-close__line">Your first chai is two minutes away.</p>
        <div className="row pricing-close__actions">
          <Button to="/signup" size="lg">Start my page</Button>
          <Link className="pricing-close__link" to="/explore">or see who’s already here →</Link>
        </div>
      </section>
    </div>
  );
}
