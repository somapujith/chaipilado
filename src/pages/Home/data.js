// Static copy + sample data for the marketing homepage.

// Illustrative sample lines for the ticker (not real transactions).
export const TICKER = [
  { amount: 30, who: 'Priya', to: 'Devraj', chais: 1 },
  { amount: 90, who: 'Rahul', to: 'Meera', chais: 3, note: 'Keep writing!' },
  { amount: 50, who: 'Ananya', to: 'Kabir', chais: 1, note: 'Your tutorial saved my weekend' },
  { amount: 150, who: 'Vikram', to: 'Zoya', chais: 5 },
  { amount: 30, who: 'Someone', to: 'Aarav', chais: 1, note: 'Shabaash!' },
  { amount: 60, who: 'Nisha', to: 'Tanmay', chais: 2 },
  { amount: 100, who: 'Imran', to: 'Sneha', chais: 2, note: 'Loved the new episode' },
  { amount: 30, who: 'Karthik', to: 'Lakshmi', chais: 1 },
  { amount: 90, who: 'Ritika', to: 'Harsh', chais: 3, note: 'Cutting chai on me' },
  { amount: 20, who: 'Someone', to: 'Dev', chais: 1, note: 'Thanks for the open-source lib' },
  { amount: 250, who: 'Gauri', to: 'Rohan', chais: 5 },
  { amount: 30, who: 'Arjun', to: 'Pooja', chais: 1, note: 'More sketches please' },
];

export const STEPS = [
  {
    n: 1,
    title: 'Create your page',
    body: 'Pick your @handle, add a photo, a line about what you make and your UPI ID. Two minutes, no paperwork, no bank onboarding.',
  },
  {
    n: 2,
    title: 'Share your link',
    body: 'Drop chaipilado.in/you in your bio, your video descriptions, your README or your WhatsApp status. Or print the QR.',
  },
  {
    n: 3,
    title: 'Get chai straight in your UPI',
    body: 'Fans pick how many chai, pay in their own UPI app, and the money lands in your account. We never hold a rupee.',
  },
];

export const FAQ = [
  {
    q: 'Is it really free?',
    a: [
      'Yes. ChaiPilaDo takes 0% of what your supporters send you, and that is not a launch offer. There is no premium tier hiding behind the page.',
      'Supporters pay your UPI ID directly, so the money never passes through us. Normal UPI limits of the supporter’s bank and app still apply.',
    ],
  },
  {
    q: 'How do I get paid?',
    a: [
      'You add your UPI ID once. When someone buys you a chai, we build a payment link and QR for that exact amount, and they pay from their own UPI app. The rupees go from their bank account to yours, instantly, with no payout cycle and no minimum balance.',
    ],
  },
  {
    q: 'Do supporters need an account?',
    a: [
      'No. A supporter picks the number of chai, optionally adds a name and a message (or stays anonymous), and pays. No sign-up, no card, no password.',
    ],
  },
  {
    q: 'Which UPI apps work?',
    a: [
      'Any of them: Google Pay, PhonePe, Paytm, BHIM and your bank’s own app. On a phone the chai button opens the app straight away. On a laptop, scan the QR with your phone.',
    ],
  },
  {
    q: 'How do I know someone actually paid?',
    a: [
      'Honest answer: UPI does not send us a receipt, so we cannot see payments ourselves. After paying, the supporter taps “I’ve paid” and their message shows up on your page as claimed. You check your UPI app or bank statement, then confirm it in your dashboard. Confirmed chai count towards your totals. If something looks off, reject it.',
    ],
  },
  {
    q: 'Is my UPI ID public?',
    a: [
      'Your page never prints it. Your UPI ID only appears inside the payment link or QR that opens a supporter’s UPI app at checkout, exactly like any other UPI payment. It is never shown in your profile, the explore page or the API responses for public pages.',
    ],
  },
];

export const COMPARE_ROWS = [
  { label: 'Platform fee', typical: '5–10% of every contribution', us: '₹0, forever' },
  { label: 'Payment processing', typical: 'Another ~3–4% plus a fixed fee per payment', us: '₹0. We never touch the payment' },
  { label: 'Currency', typical: 'USD cards, forex mark-up, supporters need an international card', us: 'Rupees over UPI, the way India already pays' },
  { label: 'Payout', typical: 'Days to weeks, minimum thresholds, bank-account setup', us: 'Instant, straight into your own UPI' },
];
