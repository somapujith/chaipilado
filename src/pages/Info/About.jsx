import { useEffect } from 'react';
import ChaiCup from '../../components/ui/ChaiCup.jsx';
import Button from '../../components/ui/Button.jsx';
import './info.css';

const VALUES = [
  {
    n: '01',
    title: 'Zero means zero',
    body: 'No platform fee, no processing fee, no “pro” tier that unlocks the good stuff. If a supporter sends ₹30, you get ₹30. We would rather stay small and honest than get clever with percentages.',
  },
  {
    n: '02',
    title: 'Your money never stops with us',
    body: 'Every chai goes from the supporter’s UPI app to your UPI ID. We never hold it, route it or delay it — which is exactly why we have nothing to take a cut of.',
  },
  {
    n: '03',
    title: 'Warm, not pushy',
    body: 'A chai is a small, friendly “keep going”. No guilt-trip popups, no dark patterns, no ads, no trackers. Just a page, a cup and a kind word.',
  },
];

const STEPS = [
  ['Claim your page', 'Pick a handle, add a photo and a line about what you make.'],
  ['Add your UPI ID', 'This is where the chai lands. Only you control it.'],
  ['Share your link', 'Post it, print the QR, or drop the button in your README.'],
  ['Get chai, say thanks', 'Supporters pay in their own UPI app. You confirm it in your dashboard.'],
];

export default function About() {
  useEffect(() => { document.title = 'About · ChaiPilaDo'; }, []);

  return (
    <div className="info-about">
      {/* ---------- statement ---------- */}
      <header className="info-about__hero">
        <div className="container info-about__hero-inner">
          <div>
            <p className="eyebrow"><span className="deva info-about__deva" lang="hi">चाय पिला दो</span> · About</p>
            <h1 className="info-about__title">India runs on chai and UPI — creators deserve both.</h1>
          </div>
          <ChaiCup size={200} className="info-about__cup" />
        </div>
      </header>

      {/* ---------- story ---------- */}
      <section className="container info-about__story" aria-labelledby="about-story-h">
        <h2 id="about-story-h" className="info-about__story-h">Why we’re making this</h2>
        <div className="info-about__story-body">
          <p className="info-about__lead">Somewhere right now, a student is writing a free tutorial at midnight, a musician is uploading a song, an illustrator is giving away wallpapers. Someone who loves it wants to say thanks — and a chai is exactly the size of that feeling.</p>
          <p>Tools for tipping creators exist, but most are built for dollars, cards and international payouts. Fans in India end up fighting forex markups; creators lose a slice to fees before they see a rupee. Meanwhile every Indian already carries the best small-payments system in the world in their pocket.</p>
          <blockquote className="info-about__quote">
            <p>So we built the simplest thing: a page, a UPI ID, and a button that says “chai pila do”.</p>
          </blockquote>
          <p>ChaiPilaDo is a thin layer on top of UPI. We give creators a page worth sharing and give fans a friendly way to say thanks. The payment itself is between the two of them, in the apps they already trust.</p>
        </div>
      </section>

      {/* ---------- facts strip ---------- */}
      <section className="info-about__facts" aria-label="ChaiPilaDo at a glance">
        <ul className="container info-about__facts-list">
          <li><strong>0%</strong><span>platform fee, forever</span></li>
          <li><strong>₹0</strong><span>held by us — we never touch it</span></li>
          <li><strong>UPI</strong><span>peer to peer, straight to your ID</span></li>
        </ul>
      </section>

      {/* ---------- values ---------- */}
      <section className="container info-about__values" aria-labelledby="about-values-h">
        <h2 id="about-values-h">What we believe</h2>
        <ol className="info-values">
          {VALUES.map((v) => (
            <li key={v.n} className="info-value">
              <span className="info-value__n" aria-hidden="true">{v.n}</span>
              <div>
                <h3>{v.title}</h3>
                <p>{v.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- how it works ---------- */}
      <section className="info-about__how" aria-labelledby="about-how-h">
        <div className="container">
          <h2 id="about-how-h">How it works, in four sips</h2>
          <ol className="info-steps">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="info-step">
                <span className="info-step__n" aria-hidden="true">{i + 1}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="container info-about__cta" aria-labelledby="about-cta-h">
        <h2 id="about-cta-h">Chai pila do?</h2>
        <p className="muted">Start your page in a couple of minutes — it’s free, and it always will be.</p>
        <div className="row info-about__cta-actions">
          <Button to="/signup" size="lg">Start my page</Button>
          <Button to="/explore" variant="white" size="lg">Explore creators</Button>
        </div>
      </section>
    </div>
  );
}
