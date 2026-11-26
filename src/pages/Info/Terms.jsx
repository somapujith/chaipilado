import LegalPage from './LegalPage.jsx';

const MAIL = <a href="mailto:hello@chaipilado.in">hello@chaipilado.in</a>;

const SECTIONS = [
  {
    id: 'what-this-is',
    title: 'What ChaiPilaDo is',
    body: (
      <>
        <p>ChaiPilaDo (“we”, “us”) is a website that lets creators set up a public page and lets fans send them a “chai” — a small gesture of support — using UPI. By using the site you agree to these Terms. If you don’t agree, please don’t use it.</p>
        <p>We provide the page, the message form, the supporter feed and tools like the UPI QR generator. We are <strong>not</strong> a bank, a payment processor, a payment gateway or a wallet.</p>
      </>
    ),
  },
  {
    id: 'payments',
    title: 'How payments work',
    body: (
      <>
        <p>Payments happen <strong>directly between the supporter and the creator</strong> through UPI apps and banks. ChaiPilaDo never receives, holds, routes or settles that money, and we charge <strong>no platform fee</strong> on it.</p>
        <ul>
          <li>When a supporter chooses an amount, we build a UPI payment link or QR code that points at the creator’s own UPI ID. The supporter completes the payment in their UPI app.</li>
          <li>We have no way of seeing whether a UPI payment succeeded. When a supporter taps “I’ve paid”, that is only a <strong>claim, unverified</strong> until the creator confirms it in their dashboard.</li>
          <li>Creators should confirm a chai only after seeing the money in their own bank or UPI app.</li>
          <li>Refunds, failed payments and disputes are matters between the supporter, the creator and their banks or UPI apps. We can’t reverse a UPI payment.</li>
          <li>UPI limits, availability and charges (if any) are set by banks, UPI apps and NPCI, not by us.</li>
        </ul>
        <p>Some creators on the site are marked <strong>Demo</strong>. They exist to show how the product looks; no real payment link is ever produced for them.</p>
      </>
    ),
  },
  {
    id: 'accounts',
    title: 'Your account',
    body: (
      <>
        <p>Creators need an account: an email address, a password, a handle (your page address, like <code>chaipilado.in/yourhandle</code>) and a name. Supporters don’t need an account.</p>
        <ul>
          <li>You must give accurate information and keep your password private. You’re responsible for what happens under your account.</li>
          <li>You must be old enough to enter a binding contract where you live, or have a parent or guardian’s permission.</li>
          <li>Handles are first come, first served. We may reserve or reclaim handles that are misleading, impersonate someone, or are inactive for a long time.</li>
          <li>You can change your details, or delete your account, from your dashboard at any time.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'creators',
    title: 'What creators agree to',
    body: (
      <>
        <ul>
          <li>The UPI ID you add is yours (or you’re authorised to use it), and it’s correct. A wrong UPI ID sends supporters’ money to the wrong person, and we can’t get it back.</li>
          <li>You’ll confirm or reject supports honestly, and only count a chai once the money has actually reached you.</li>
          <li>You are responsible for any taxes, licences and legal obligations that apply to the support you receive. We don’t give tax or legal advice.</li>
          <li>Support is a voluntary gesture. Don’t promise goods, services or returns in exchange unless you intend to deliver them — that is between you and your supporter.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'supporters',
    title: 'What supporters should know',
    body: (
      <>
        <ul>
          <li>A chai is a voluntary gift, not a purchase, and not an investment.</li>
          <li>The name and message you add may be shown publicly on the creator’s page. You can choose to appear as “Someone” or keep a message private to the creator.</li>
          <li>Check the payee name in your UPI app before you pay. If something looks wrong, don’t pay and tell us.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'content-rules',
    title: 'Content rules',
    body: (
      <>
        <p>Keep ChaiPilaDo friendly. You must not post or send content, or use the site, to:</p>
        <ul>
          <li>break the law, or help someone else do so;</li>
          <li>harass, threaten, hate on, or doxx anyone;</li>
          <li>post sexual content involving minors, or other illegal material;</li>
          <li>impersonate a person or organisation, or run a scam, fake fundraiser or misleading page;</li>
          <li>infringe someone’s copyright, trademark or privacy;</li>
          <li>spam, or try to break, overload or probe the service.</li>
        </ul>
        <p>You keep ownership of what you post. You give us permission to display it on the site as part of running the service. We may hide or remove content, or suspend a page or account, that breaks these rules or the law.</p>
      </>
    ),
  },
  {
    id: 'deleting',
    title: 'Deleting your account',
    body: (
      <>
        <p>You can delete your account from the dashboard settings. Deleting it removes your creator profile, the supports recorded on your page and your login sessions from our database. Public copies elsewhere (for example in a search engine cache or a screenshot) aren’t in our control. Your UPI transactions stay in your bank and UPI app records — they were never ours.</p>
        <p>We may also suspend or close accounts that break these Terms. If we do, we’ll try to tell you why.</p>
      </>
    ),
  },
  {
    id: 'liability',
    title: 'Service, warranties and liability',
    body: (
      <>
        <p>ChaiPilaDo is provided “as is”, and we work to keep it available and accurate, but we can’t promise it will always be error-free or online. To the extent allowed by law, we’re not liable for losses arising from UPI payments, banks, third-party apps, wrong UPI IDs, supporters’ or creators’ conduct, downtime, or content posted by others.</p>
        <p>Nothing in these Terms limits liability that can’t be limited under applicable law.</p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these Terms',
    body: (
      <>
        <p>We may update these Terms as the product changes. We’ll change the “last updated” date at the top, and for significant changes we’ll show a notice on the site. Using ChaiPilaDo after a change means you accept the new Terms.</p>
      </>
    ),
  },
  {
    id: 'law',
    title: 'Governing law',
    body: (
      <>
        <p>These Terms are governed by the laws of India. Courts in <em>[city — to be completed before launch]</em> will have jurisdiction, subject to any mandatory consumer rights you have.</p>
      </>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <>
        <p>Questions, abuse reports or takedown requests: {MAIL}.</p>
      </>
    ),
  },
];

export default function Terms() {
  return (
    <LegalPage
      docTitle="Terms of Service"
      kicker="Legal · Terms"
      title="Terms of Service"
      summary="The ground rules for using ChaiPilaDo, in plain language. The short version: payments go straight from supporter to creator over UPI, we charge no fee, and we’re not a bank."
      sections={SECTIONS}
    />
  );
}
