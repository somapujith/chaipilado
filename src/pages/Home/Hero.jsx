import { useState } from 'react';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import ClaimForm from './ClaimForm.jsx';
import { TICKER } from './data.js';

function Sparkle({ className }) {
  return (
    <svg className={className} width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M14 2c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" fill="var(--white)" stroke="var(--ink-900)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function HeroArt() {
  return (
    <div className="home-art" aria-hidden="true">
      <div className="home-art__blob" />
      <Sparkle className="home-art__spark home-art__spark--a" />
      <Sparkle className="home-art__spark home-art__spark--b" />

      <div className="home-art__cup"><ChaiCup size={320} /></div>

      <div className="home-sticker home-sticker--notif" style={{ '--rot': '-5deg', '--delay': '0s' }}>
        <div className="home-notif__app"><span className="home-notif__dot" />ChaiPilaDo <span className="home-notif__time">now</span></div>
        <div className="home-notif__title">🎉 Rahul bought you 3 chai</div>
        <div className="home-notif__row">
          <span className="home-notif__amt">₹90</span>
          <span className="home-notif__msg">“Keep writing!”</span>
        </div>
      </div>

      <div className="home-sticker home-sticker--fee" style={{ '--rot': '10deg', '--delay': '-1.2s' }}>
        <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
          <path d="M60 4l10 12 15-6 4 16 16 2-3 16 14 8-10 13 10 13-14 8 3 16-16 2-4 16-15-6-10 12-10-12-15 6-4-16-16-2 3-16-14-8 10-13-10-13 14-8-3-16 16-2 4-16 15 6z" fill="var(--kulhad-600)" stroke="var(--ink-900)" strokeWidth="3" strokeLinejoin="round" />
        </svg>
        <span className="home-fee__text"><b>0%</b><small>fees</small></span>
      </div>

      <div className="home-sticker home-sticker--apps" style={{ '--rot': '4deg', '--delay': '-2.1s' }}>
        <span>GPay</span><span>PhonePe</span><span>Paytm</span><span>BHIM</span>
      </div>

      <div className="home-sticker home-sticker--bubble" style={{ '--rot': '-7deg', '--delay': '-0.6s' }}>Shabaash! 👏</div>
    </div>
  );
}

export default function Hero() {
  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="container home-hero__grid">
        <div className="home-hero__copy">
          <p className="home-hero__deva deva" lang="hi">चाय पिला दो</p>
          <h1 id="home-hero-title" className="home-hero__title">
            Chai pila do.<br />
            Fund your <span className="home-hl">creative work.</span>
          </h1>
          <p className="home-hero__sub">
            Accept support from fans over UPI. <strong>0% fees.</strong> Set up in 2 minutes. Your supporters buy you a chai, the money goes straight to your own UPI.
          </p>
          <ClaimForm size="lg" />
        </div>
        <HeroArt />
      </div>
    </section>
  );
}

function TickerItems({ hidden }) {
  return (
    <ul className="home-marquee__track" aria-hidden={hidden ? 'true' : undefined}>
      {TICKER.map((t, i) => (
        <li key={i} className="home-marquee__item">
          <b className="home-marquee__amt">₹{t.amount}</b>
          <span>{t.who} bought {t.to} {t.chais > 1 ? `${t.chais} chai` : 'a chai'}</span>
          {t.note && <i className="home-marquee__note">“{t.note}”</i>}
          <span className="home-marquee__sep"><ChaiCup size={22} steaming={false} /></span>
        </li>
      ))}
    </ul>
  );
}

export function Marquee() {
  const [paused, setPaused] = useState(false);
  return (
    <section className="home-marquee" aria-label="Sample chai from supporters">
      <p className="sr-only">A scrolling sample of supporters buying creators a chai.</p>
      <div className={`home-marquee__inner${paused ? ' is-paused' : ''}`}>
        <TickerItems />
        <TickerItems hidden />
      </div>
      <button
        type="button"
        className="home-marquee__toggle"
        aria-pressed={paused}
        aria-label="Pause ticker"
        onClick={() => setPaused((p) => !p)}
      >
        {paused ? (
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5l9 5.5-9 5.5z" fill="currentColor" /></svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5h3v11H3zM8 1.5h3v11H8z" fill="currentColor" /></svg>
        )}
      </button>
    </section>
  );
}
