import { useState } from 'react';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import Button from '@/components/ui/Button.jsx';
import { copyText } from '@/components/ui/toast.jsx';
import { api } from '@/lib/api.js';

const STEPS = [
  { t: 'Type your UPI ID', d: 'Add the ID your customers should pay, like yourname@okaxis. Add your name so people see who they are paying.' },
  { t: 'Pick a look, then download', d: 'Choose a style, drop in your logo if you like, and save a PNG for screens or an SVG for print shops.' },
  { t: 'Test it, then put it everywhere', d: 'Scan it with a second phone and check the name. Then print it, paste it, share it.' },
];

const PLACES = [
  { t: 'Shop counter', d: 'Print the A5 poster, slip it into a stand next to the till. Customers pay without asking for your number.' },
  { t: 'Invoices and bills', d: 'Download the SVG and place it in your invoice template. Add the amount to make it a pay-this-bill code.' },
  { t: 'Instagram bio and stories', d: 'Share the PNG in a story highlight, or link to this tool with your details filled in.' },
  { t: 'Wedding cards', d: 'Let guests send shagun by scan. Keep the amount empty so each person chooses.' },
  { t: 'Tip jar', d: 'Stick a small print on the jar, a cab seat back or a stall. Add a note like "Chai tip".' },
];

const FAQ = [
  { q: 'Is this safe to use?', a: 'Yes. The QR code only contains a standard UPI payment link: your UPI ID, your name and an optional amount. It cannot take money from you, it can only be used to pay you. Anyone who scans it sees the name you typed before paying.' },
  { q: 'Do you see my UPI ID?', a: 'No, not when you use this page. The code is drawn in your browser and what you type is saved only in your browser\'s local storage. The only time we see a UPI ID is if you use the image URL below, because that asks our server to draw the QR for you.' },
  { q: 'Static or dynamic QR: what is this?', a: 'This is a static QR: the same code works for every payment. Each payer enters (or confirms) the amount in their app. A dynamic QR is created per transaction by a payment gateway and comes with a payment callback. We do not touch money, so there is no callback.' },
  { q: 'Does it work with every UPI app?', a: 'It follows the NPCI UPI linking format, so GPay, PhonePe, Paytm, BHIM, Amazon Pay, bank apps and others can read it. Test with the app your customers use most.' },
  { q: 'Is there a payment limit?', a: 'Most UPI apps cap a person-to-person payment at ₹1,00,000 per transaction, and your bank may set a lower daily limit. We stop you from encoding an amount above ₹1 lakh.' },
  { q: 'Can I add a fixed amount?', a: 'Yes. Some apps let the payer edit it, others lock it. Leave it empty if you want the payer to choose, for example for tips or donations.' },
  { q: 'What does it cost?', a: 'Nothing, and it will stay that way. No sign-up, no watermark, no fee on the payments you receive.' },
];

export function HowTo() {
  return (
    <section className="upiqr-block" aria-labelledby="upiqr-how-h">
      <h2 id="upiqr-how-h">How to use your QR</h2>
      <ol className="upiqr-steps">
        {STEPS.map((s, i) => (
          <li key={s.t} className="card upiqr-step">
            <span className="upiqr-step__n" aria-hidden="true">{i + 1}</span>
            <h3>{s.t}</h3>
            <p className="muted">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Where() {
  return (
    <section className="upiqr-block" aria-labelledby="upiqr-where-h">
      <h2 id="upiqr-where-h">Where to put it</h2>
      <ul className="upiqr-places">
        {PLACES.map((p) => (
          <li key={p.t} className="card card--flat upiqr-place">
            <h3>{p.t}</h3>
            <p className="muted">{p.d}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Snippet({ label, text }) {
  return (
    <div className="upiqr-code">
      <div className="upiqr-code__head">
        <span className="field__label">{label}</span>
        <button type="button" className="btn btn--sm btn--white" onClick={() => copyText(text, `${label} copied`)}>Copy</button>
      </div>
      <pre className="upiqr-code__box" tabIndex={0} role="region" aria-label={label}><code>{text}</code></pre>
    </div>
  );
}

const SAMPLE = { pa: 'yourname@okaxis', pn: 'Your Name' };

export function Embed({ analysis, form }) {
  const [useMine, setUseMine] = useState(false);
  const [failed, setFailed] = useState(false);
  const mine = analysis.ready ? { pa: analysis.pa, pn: form.pn.trim(), am: analysis.amount, tn: form.tn.trim() } : null;

  const snippetUrl = `${window.location.origin}${api.qrUrl({ ...(mine || SAMPLE), format: 'png', size: 512 })}`;
  const imgSrc = api.qrUrl({ ...(useMine && mine ? mine : SAMPLE), format: 'png', size: 256 });

  return (
    <section className="upiqr-block" aria-labelledby="upiqr-embed-h">
      <div className="card upiqr-embed">
        <div className="upiqr-embed__text">
          <h2 id="upiqr-embed-h">Embed via URL</h2>
          <p className="muted">
            Need the QR inside a website, README, email or invoice template? Point an image at our endpoint. The pattern is
            {' '}<code>/api/qr.png?pa=&amp;pn=&amp;am=&amp;tn=&amp;size=</code> (also <code>.svg</code>; optional <code>fg</code>, <code>bg</code>, <code>ecl</code>).
          </p>
          <Snippet label="Markdown" text={`![Pay via UPI](${snippetUrl})`} />
          <Snippet label="HTML" text={`<img src="${snippetUrl}" alt="Pay via UPI" width="256" height="256">`} />
          <p className="field__hint">
            {mine ? 'These snippets use your details above.' : 'Fill in a UPI ID above and these snippets use it. Showing a sample for now.'}
          </p>
        </div>
        <div className="upiqr-embed__demo">
          <div className="upiqr-embed__frame">
            {failed ? (
              <p className="muted upiqr-embed__fail">The image server is not reachable right now.</p>
            ) : (
              <img key={imgSrc} src={imgSrc} alt="Live example of the server-drawn QR code" width="256" height="256" onError={() => setFailed(true)} onLoad={() => setFailed(false)} />
            )}
          </div>
          <label className="upiqr-check">
            <input type="checkbox" checked={useMine && !!mine} disabled={!mine} onChange={(e) => { setUseMine(e.target.checked); setFailed(false); }} />
            <span>Preview with my details</span>
          </label>
          <p className="field__hint">Off by default, because the image URL sends the UPI ID to our server. Everything above this section stays in your browser.</p>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className="upiqr-block" aria-labelledby="upiqr-faq-h">
      <h2 id="upiqr-faq-h">Questions people ask</h2>
      <div className="upiqr-faq">
        {FAQ.map((f) => (
          <details key={f.q} className="upiqr-faq__item">
            <summary>{f.q}</summary>
            <p className="muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Cta() {
  return (
    <section className="upiqr-block" aria-labelledby="upiqr-cta-h">
      <div className="card card--yellow upiqr-cta">
        <div>
          <p className="deva upiqr-cta__deva" lang="hi">चाय पिला दो</p>
          <h2 id="upiqr-cta-h">Want supporters to chai you online?</h2>
          <p>Make a ChaiPilaDo page. Fans scan or tap, pay you straight on UPI, and leave a message. Free, with 0% fee, forever.</p>
          <Button to="/signup" variant="dark" size="lg">Make my page, it&apos;s free</Button>
        </div>
        <ChaiCup size={140} className="upiqr-cta__cup" />
      </div>
    </section>
  );
}
