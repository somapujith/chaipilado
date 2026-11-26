import { Link } from 'react-router-dom';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import QrCode from '@/components/ui/QrCode.jsx';
import Avatar from '@/components/ui/Avatar.jsx';
import { COVER_THEMES } from '@/lib/constants.js';
import { api } from '@/lib/api.js';
import { useAsync } from '@/lib/useAsync.js';
import ClaimForm from './ClaimForm.jsx';
import { STEPS, FAQ, COMPARE_ROWS } from './data.js';

const DEMO_UPI = 'upi://pay?pa=yourname@upi&pn=You&cu=INR';

/* ------------------------------------------------------------------ How it works */

const INK = 'var(--ink-900)';

function StepArt({ n }) {
  const common = { viewBox: '0 0 220 160', width: 220, height: 160, 'aria-hidden': true, className: 'home-step__svg', fill: 'none', stroke: INK, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (n === 1) {
    return (
      <svg {...common}>
        <rect x="26" y="20" width="168" height="124" rx="14" fill={INK} />
        <rect x="18" y="12" width="168" height="124" rx="14" fill="var(--white)" />
        <path d="M18 56V26q0-14 14-14h140q14 0 14 14v30z" fill="var(--marigold-500)" />
        <circle cx="52" cy="60" r="20" fill="var(--kulhad-500)" />
        <path d="M44 56h16l-2 12h-12z" fill="var(--ink-50)" strokeWidth="2.5" />
        <path d="M82 58h60M82 72h88" stroke="var(--ink-300)" strokeWidth="5" />
        <path d="M36 98h60M36 110h40" stroke="var(--ink-300)" strokeWidth="4" />
        <rect x="108" y="96" width="62" height="26" rx="13" fill="var(--marigold-500)" />
        <path d="M128 109h22" strokeWidth="3" />
      </svg>
    );
  }
  if (n === 2) {
    return (
      <svg {...common}>
        <rect x="18" y="26" width="190" height="46" rx="23" fill={INK} />
        <rect x="10" y="18" width="190" height="46" rx="23" fill="var(--white)" />
        <path d="M40 41h12M56 41h12" stroke="var(--ink-500)" />
        <text x="76" y="46" fontSize="13" fontWeight="800" fill={INK} stroke="none" style={{ fontFamily: 'var(--font-body)' }}>chaipilado.in/you</text>
        <g>
          <circle cx="50" cy="112" r="24" fill="var(--cardamom-500)" />
          <path d="M40 106q0-7 10-7t10 7-10 7l-5 6v-6q-5-1-5-6z" fill="var(--white)" strokeWidth="2.5" />
          <circle cx="110" cy="112" r="24" fill="var(--rose-500)" />
          <rect x="99" y="101" width="22" height="22" rx="7" stroke="var(--white)" />
          <circle cx="110" cy="112" r="5" stroke="var(--white)" />
          <circle cx="170" cy="112" r="24" fill="var(--sky-300)" />
          <path d="M159 112l22-9-6 20-6-8z" fill="var(--white)" strokeWidth="2.5" />
        </g>
        <path d="M128 70l8 18" strokeDasharray="1 7" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="60" y="14" width="92" height="140" rx="16" fill={INK} />
      <rect x="52" y="6" width="92" height="140" rx="16" fill="var(--white)" />
      <path d="M86 15h24" stroke={INK} />
      <rect x="62" y="28" width="72" height="92" rx="8" fill="var(--marigold-100)" strokeWidth="2" />
      <text x="98" y="62" fontSize="24" fontWeight="900" textAnchor="middle" fill={INK} stroke="none" style={{ fontFamily: 'var(--font-display)' }}>+₹90</text>
      <path d="M78 78h40M82 90h32" stroke="var(--ink-300)" strokeWidth="4" />
      <circle cx="98" cy="108" r="7" fill="var(--cardamom-500)" strokeWidth="2.5" />
      <path d="M94.5 108l2.5 2.5 4.5-5" stroke="var(--white)" strokeWidth="2.5" />
      <g>
        <circle cx="180" cy="46" r="20" fill="var(--marigold-500)" />
        <text x="180" y="54" fontSize="22" fontWeight="900" textAnchor="middle" fill={INK} stroke="none" style={{ fontFamily: 'var(--font-display)' }}>₹</text>
        <path d="M156 70q-6 6-10 18" strokeDasharray="1 7" />
        <circle cx="30" cy="106" r="14" fill="var(--marigold-300)" />
        <text x="30" y="112" fontSize="15" fontWeight="900" textAnchor="middle" fill={INK} stroke="none" style={{ fontFamily: 'var(--font-display)' }}>₹</text>
      </g>
    </svg>
  );
}

export function HowItWorks() {
  return (
    <section className="home-section home-how" aria-labelledby="home-how-title">
      <div className="container">
        <header className="home-head home-head--center">
          <p className="home-pill">How it works</p>
          <h2 id="home-how-title">Three steps. Chai’s getting cold.</h2>
          <p className="home-lede">No developer, no GST paperwork, no payout waiting room. If you can share a link, you can get paid for your work.</p>
        </header>
        <ol className="home-steps">
          {STEPS.map((s) => (
            <li key={s.n} className={`home-step home-step--${s.n}`}>
              <span className="home-step__n" aria-hidden="true">{s.n}</span>
              <div className="home-step__art"><StepArt n={s.n} /></div>
              <div className="home-step__text">
                <h3><span className="sr-only">Step {s.n}: </span>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Features */

export function Features() {
  return (
    <section className="home-section home-features" aria-labelledby="home-features-title">
      <div className="container">
        <header className="home-head home-head--split">
          <div>
            <p className="home-pill">Why creators stay</p>
            <h2 id="home-features-title">Everything a chai stall has.<br />Nothing it doesn’t.</h2>
          </div>
          <p className="home-lede">A simple page, a simple button, and money that moves the way you already move money in India.</p>
        </header>

        <div className="home-bento">
          <article className="home-tile home-tile--fees">
            <div className="home-tile__body">
              <h3>Zero fees. Actually zero.</h3>
              <p>Other platforms take 5–10% and then the payment processor takes its cut. We take nothing, because we never touch the money. Every rupee your fan sends is a rupee in your UPI.</p>
            </div>
            <div className="home-fees-art" aria-hidden="true">
              <span className="home-fees-art__big">₹0</span>
              <span className="home-fees-art__stamp">0% forever</span>
            </div>
          </article>

          <article className="home-tile home-tile--upi">
            <h3>UPI native</h3>
            <p>Opens GPay, PhonePe, Paytm or BHIM with the amount filled in. Fans don’t type a single digit.</p>
            <ul className="home-upi-apps" aria-label="Works with">
              <li>GPay</li><li>PhonePe</li><li>Paytm</li><li>BHIM</li><li>Any bank app</li>
            </ul>
          </article>

          <article className="home-tile home-tile--msg">
            <h3>Messages that make your day</h3>
            <p>Every chai comes with an optional note. Read them, confirm them, screenshot the nice ones.</p>
            <div className="home-bubbles" aria-hidden="true">
              <div className="home-bubble home-bubble--a"><b>Priya · ₹30</b>Your newsletter is the best part of my Mondays.</div>
              <div className="home-bubble home-bubble--b"><b>Someone · ₹90</b>Shabaash! Keep going.</div>
            </div>
          </article>

          <article className="home-tile home-tile--colours">
            <div className="home-tile__body">
              <h3>Your page, your colours</h3>
              <p>Choose a cover, an avatar or your own photo, set your chai price and say thanks in your own words. It looks like you, not like a template.</p>
            </div>
            <div className="home-swatches" aria-hidden="true">
              {COVER_THEMES.map((c, i) => <span key={c} className={`home-swatch cover--${c}`} style={{ '--i': i }} />)}
            </div>
          </article>

          <article className="home-tile home-tile--embed">
            <div className="home-tile__body">
              <h3>Share anywhere: link, QR, button</h3>
              <p>Get a shareable QR for your page and a ready-made “Chai pila do” button you can paste in a README, blog or newsletter.</p>
            </div>
            <div className="home-embed-art" aria-hidden="true">
              <span className="home-embed-btn"><ChaiCup size={22} steaming={false} /> Chai pila do</span>
              <span className="home-embed-btn home-embed-btn--dark"><ChaiCup size={22} steaming={false} /> Chai pila do</span>
              <QrCode value="https://chaipilado.in/yourname" size={84} label="" className="home-embed-qr" />
            </div>
          </article>

          <article className="home-tile home-tile--tool">
            <p className="home-pill home-pill--ink">Free tool</p>
            <h3>UPI QR generator</h3>
            <p>Not a creator? Turn any UPI ID into a styled QR and a printable “Scan &amp; Pay” poster for your shop.</p>
            <Link to="/tools/upi-qr" className="btn btn--dark btn--sm">Make a QR free</Link>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Featured creators */

const coverOf = (c) => (COVER_THEMES.includes(c) ? c : 'marigold');

function CreatorCard({ c }) {
  const n = c.stats?.supporters ?? 0;
  return (
    <li className="home-creator">
      <div className={`home-creator__cover cover--${coverOf(c.cover)}`} aria-hidden="true" />
      <Avatar decorative avatar={c.avatar} name={c.name} size={64} className="home-creator__avatar" />
      <div className="home-creator__body">
        <h3 className="home-creator__name">{c.name}</h3>
        <p className="home-creator__tag">{c.tagline}</p>
        <div className="home-creator__meta">
          {c.category && <span className="chip chip--yellow">{c.category}</span>}
          <span className="home-creator__count">{n > 0 ? `${n.toLocaleString('en-IN')} supporter${n === 1 ? '' : 's'}` : 'New on ChaiPilaDo'}</span>
        </div>
      </div>
      <Link to={`/${c.handle}`} className="btn btn--sm home-creator__cta">
        Buy a chai<span className="sr-only"> for {c.name}</span>
      </Link>
    </li>
  );
}

function CreatorSkeleton() {
  return (
    <li className="home-creator home-creator--skeleton" aria-hidden="true">
      <div className="home-creator__cover skeleton" />
      <div className="skeleton home-creator__avatar-sk" />
      <div className="home-creator__body">
        <div className="skeleton home-sk home-sk--title" />
        <div className="skeleton home-sk home-sk--line" />
        <div className="skeleton home-sk home-sk--line home-sk--short" />
      </div>
    </li>
  );
}

export function Featured() {
  const { data, error, loading, reload } = useAsync((signal) => api.creators.featured(signal), []);
  const items = data?.items || [];
  if (!loading && !error && items.length === 0) return null; // hide silently

  return (
    <section className="home-section home-featured" aria-labelledby="home-featured-title" aria-busy={loading}>
      <div className="container">
        <header className="home-head home-head--row">
          <div>
            <p className="home-pill">Fresh off the stove</p>
            <h2 id="home-featured-title">Creators getting chai right now</h2>
          </div>
          <Link to="/explore" className="home-arrowlink">Explore all creators <span aria-hidden="true">→</span></Link>
        </header>

        {error ? (
          <div className="home-error card" role="alert">
            <ChaiCup size={72} steaming={false} />
            <div>
              <h3>Chai spilled on the way here</h3>
              <p className="muted">We couldn’t load the featured creators. Check your connection and try again.</p>
              <button type="button" className="btn btn--sm" onClick={reload}>Try again</button>
            </div>
          </div>
        ) : (
          <ul className="home-creators">
            {loading ? [0, 1, 2, 3].map((i) => <CreatorSkeleton key={i} />) : items.map((c) => <CreatorCard key={c.handle} c={c} />)}
          </ul>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Compare */

export function Compare() {
  return (
    <section className="home-section home-compare" aria-labelledby="home-compare-title">
      <div className="container">
        <header className="home-head">
          <p className="home-pill">Why ChaiPilaDo</p>
          <h2 id="home-compare-title">Built for rupees,<br />not for dollars.</h2>
          <p className="home-lede">Most big tipping platforms were built for cards in the US. Here’s what that typically means for an Indian creator, next to what happens here.</p>
        </header>

        <div className="home-vs-wrap">
          <table className="home-vs">
            <caption className="sr-only">Typical international platform compared with ChaiPilaDo</caption>
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">What you care about</span></th>
                <th scope="col" className="home-vs__them">Typical international platform</th>
                <th scope="col" className="home-vs__us">ChaiPilaDo <span aria-hidden="true">☕</span></th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  <td className="home-vs__them" data-label="Typical platform">{r.typical}</td>
                  <td className="home-vs__us" data-label="ChaiPilaDo">{r.us}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="home-example">
          <p className="home-example__q">Out of ₹1,000 of chai</p>
          <div className="home-example__cols">
            <p><span className="home-example__label">Typical platform</span><strong className="home-example__num home-example__num--them">~₹870–920</strong><span className="muted">before payout delays</span></p>
            <p><span className="home-example__label">ChaiPilaDo</span><strong className="home-example__num">₹1,000</strong><span className="muted">straight to your UPI</span></p>
          </div>
        </div>
        <p className="home-fineprint">Figures for typical international platforms are illustrative; actual fees vary by platform and plan.</p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ UPI QR promo */

export function QrPromo() {
  return (
    <section className="home-qrpromo" aria-labelledby="home-qr-title">
      <div className="container home-qrpromo__grid">
        <div className="home-qrpromo__copy">
          <p className="home-pill home-pill--yellow">Free tool · no sign-up</p>
          <h2 id="home-qr-title">Got a UPI ID?<br />Get a QR that looks like <em>you</em>.</h2>
          <p>Type your UPI ID, pick colours and shapes, drop in a logo, and download a scannable QR as PNG or SVG. We’ll even lay out a printable “Scan &amp; Pay” poster for your counter.</p>
          <ul className="home-checks">
            <li>Rounded, dotted or diamond modules</li>
            <li>Scannability check before you print</li>
            <li>PNG, SVG and A5 poster</li>
          </ul>
          <Link to="/tools/upi-qr" className="btn btn--lg">Open the QR generator</Link>
        </div>
        <div className="home-qrpromo__art" aria-hidden="true">
          <div className="home-qrcard">
            <div className="home-qrcard__qr"><QrCode value={DEMO_UPI} size={190} centerMark label="" /></div>
            <p className="home-qrcard__cap">Scan &amp; Pay</p>
            <p className="home-qrcard__sub">yourname@upi</p>
          </div>
          <span className="home-qrpromo__tag">Free!</span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ FAQ */

export function Faq() {
  return (
    <section className="home-section home-faq" aria-labelledby="home-faq-title">
      <div className="container home-faq__grid">
        <header className="home-faq__head">
          <p className="home-pill">Questions</p>
          <h2 id="home-faq-title">Sab kuch poochh lo.</h2>
          <p className="home-lede">Straight answers, including the ones where UPI makes things a little less magical.</p>
          <ChaiCup size={110} className="home-faq__cup" />
        </header>
        <div className="home-faq__list">
          {FAQ.map((f) => (
            <details key={f.q} className="home-faq__item">
              <summary>{f.q}</summary>
              <div className="home-faq__a">{f.a.map((p, i) => <p key={i}>{p}</p>)}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Final CTA */

export function FinalCta() {
  return (
    <section className="home-final" aria-labelledby="home-final-title">
      <div className="container home-final__inner">
        <ChaiCup size={120} className="home-final__cup" />
        <h2 id="home-final-title">Your first chai is one link away.</h2>
        <p className="home-final__sub">Claim your handle before someone else does. It takes two minutes and costs nothing, ever.</p>
        <ClaimForm size="lg" />
      </div>
    </section>
  );
}
