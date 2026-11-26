import LegalPage from './LegalPage.jsx';

const MAIL = <a href="mailto:hello@chaipilado.in">hello@chaipilado.in</a>;

const SECTIONS = [
  {
    id: 'short-version',
    title: 'The short version',
    body: (
      <>
        <ul>
          <li>We collect only what we need to run your page and show supports.</li>
          <li>No ads. No tracking pixels. No selling or renting your data.</li>
          <li>We use one session cookie to keep you logged in — nothing for analytics or advertising.</li>
          <li>We never handle the money. Payments go directly through UPI, between supporter and creator.</li>
          <li>Delete your account and your data goes with it.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'what-we-collect',
    title: 'What we collect',
    body: (
      <>
        <h3>From creators</h3>
        <ul>
          <li><strong>Account details:</strong> email address, a password (stored only as a salted hash, never in readable form), handle and name.</li>
          <li><strong>Profile:</strong> tagline, about text, avatar, cover, category, links, thank-you message and chai price — whatever you choose to add.</li>
          <li><strong>UPI ID:</strong> used to build the payment link and QR for your page. It is never listed in our public profile data; see “Who can see what” below for how UPI itself works.</li>
        </ul>
        <h3>From supporters</h3>
        <ul>
          <li>When you send a chai: the <strong>name</strong> you enter (optional), your <strong>message</strong> (optional), the number of chais and the amount, a timestamp, whether you marked the message private, and the status of the support (pending, claimed, confirmed or rejected). We also keep a hashed one-time token that lets your browser mark the support as “I’ve paid”.</li>
          <li>You don’t need an account, and we don’t ask for your email, phone number or UPI ID.</li>
        </ul>
        <h3>Technical</h3>
        <ul>
          <li>A session cookie when a creator logs in (see Cookies below).</li>
          <li>Your IP address is used briefly, in memory, to limit abuse such as too many requests or login attempts.</li>
        </ul>
        <p>We do not collect your bank account number, card details, UPI PIN or payment app credentials. We never could — payments don’t pass through us.</p>
      </>
    ),
  },
  {
    id: 'how-we-use',
    title: 'How we use it',
    body: (
      <>
        <ul>
          <li>To run your creator page, show the supporter feed and let you confirm payments in your dashboard.</li>
          <li>To build UPI payment links and QR codes for your UPI ID.</li>
          <li>To log you in, keep your account secure and prevent abuse.</li>
          <li>To reply to you if you contact us.</li>
        </ul>
        <p>We don’t use your data to build advertising profiles, and we don’t sell it.</p>
      </>
    ),
  },
  {
    id: 'who-can-see',
    title: 'Who can see what',
    body: (
      <>
        <ul>
          <li><strong>Public:</strong> your page — name, handle, avatar, tagline, about, links, category, chai price, aggregate stats, and the supporter feed (a chai shows up there once the supporter taps “I’ve paid”). In the feed, supporters appear with the name they entered, or as “Someone” if they chose to be anonymous.</li>
          <li><strong>Private to the creator:</strong> messages a supporter marked private; your email; your dashboard and stats.</li>
          <li><strong>Your UPI ID:</strong> not shown on your profile. But UPI works by sending money to a payee address, so when a supporter starts a payment, the payment link or QR contains your UPI ID and their UPI app will show it (usually with the payee name). The same is true if you share a QR from the UPI QR tool.</li>
          <li><strong>Us:</strong> we can technically access our own database to run and secure the service. We only do so when needed for that purpose.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and tracking',
    body: (
      <>
        <p>We set a single <strong>session cookie</strong>, which is HttpOnly (page scripts can’t read it), so you stay logged in for up to 30 days or until you log out. It is strictly necessary for logging in.</p>
        <p>We don’t use advertising cookies, analytics cookies, tracking pixels or third-party trackers. Because of that there is no cookie banner.</p>
        <p>Your browser may also keep a little data on your own device so the site works smoothly: sign-up progress (never your password) while you’re registering, and your last few entries in the UPI QR tool (including any UPI ID you typed there). This stays in your browser; it is not sent to us, and you can clear it from your browser settings. If that ever changes, we’ll update this page first and ask for consent where the law requires it.</p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Sharing',
    body: (
      <>
        <p>We don’t sell, rent or trade personal data. We may share data only:</p>
        <ul>
          <li>with service providers that help us run the site (for example hosting), under confidentiality obligations and only for that purpose;</li>
          <li>if required by law, a court order or a valid legal request;</li>
          <li>to protect the rights, safety or property of ChaiPilaDo, our users or the public, for instance to investigate fraud.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'Keeping and deleting data',
    body: (
      <>
        <p>We keep your account and supports for as long as your account exists. When you delete your account from the dashboard, we delete your creator profile, the supports on your page and your login sessions. Backups, if any, are overwritten on their regular cycle.</p>
        <p>If you’re a supporter and want a message or name removed from a creator’s page, write to {MAIL} with the creator’s handle and what you’d like removed.</p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: (
      <>
        <p>Passwords are hashed with a slow, salted algorithm. Login sessions use random tokens that we store only in hashed form. We limit how fast requests can be made to guard against abuse. No system is perfectly secure, so please use a strong, unique password.</p>
      </>
    ),
  },
  {
    id: 'your-rights',
    title: 'Your choices and rights',
    body: (
      <>
        <p>You can view and edit your profile and UPI ID in your dashboard, and delete your account at any time. You can also ask us to access, correct or delete personal data we hold about you, or raise a concern, by writing to {MAIL}. Under Indian data-protection law you may have further rights; we’ll honour them as the law requires.</p>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <>
        <p>ChaiPilaDo isn’t meant for children. To create a creator account you must be old enough to enter a binding contract where you live, or have a parent or guardian’s permission (see our Terms). If you think a child has given us personal data, tell us and we’ll remove it.</p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: (
      <>
        <p>If we change this policy, we’ll update the date at the top, and tell you on the site if the change is significant.</p>
      </>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <>
        <p>Privacy questions or requests: {MAIL}.</p>
      </>
    ),
  },
];

export default function Privacy() {
  return (
    <LegalPage
      docTitle="Privacy Policy"
      kicker="Legal · Privacy"
      title="Privacy Policy"
      summary="What we collect, why, and what we don’t do. Short version: no ads, no trackers, no selling your data, and we never touch the money."
      sections={SECTIONS}
    />
  );
}
