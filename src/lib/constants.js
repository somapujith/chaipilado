// Pure module: shared by the React app AND the Node server (no DOM, no React).

export const BRAND = {
  name: 'ChaiPilaDo',
  hindi: 'चाय पिला दो',
  tagline: 'Chai pila do. Support your favourite creators.',
};

export const CATEGORIES = [
  'Writers & Bloggers',
  'Developers & Open Source',
  'Artists & Illustrators',
  'Musicians',
  'Video Creators',
  'Podcasters',
  'Educators',
  'Gamers & Streamers',
  'Photographers',
  'Other',
];

// Handle rules: lowercase letters, digits, underscore. 3-24 chars. Used in the URL: /handle
export const HANDLE_RE = /^[a-z][a-z0-9_]{2,23}$/;

export const RESERVED_HANDLES = [
  'about', 'admin', 'api', 'assets', 'dashboard', 'explore', 'help', 'login', 'logout',
  'pricing', 'privacy', 'settings', 'signup', 'support', 'terms', 'tools', 'upi', 'static',
  'chaipilado', 'chai', 'root', 'www', 'blog', 'contact', 'onboarding', 'welcome', 'new',
];

export const CHAI_PRESETS = [1, 3, 5];
export const MAX_CHAIS = 100;
export const MIN_CHAI_PRICE = 10; // INR
export const MAX_CHAI_PRICE = 500; // INR
export const DEFAULT_CHAI_PRICE = 30; // INR

export const LIMITS = {
  name: 60,
  tagline: 90,
  about: 2000,
  message: 280,
  supporterName: 40,
  thankYou: 280,
  links: 6,
  avatarDataUrl: 60_000, // chars (~44KB image); avatars are inlined in list responses so keep them small
};

// Cover themes are CSS-only (see src/styles/ui.css .cover--<id>)
export const COVER_THEMES = ['marigold', 'kulhad', 'cardamom', 'masala', 'dusk', 'sugar'];

// Avatar backgrounds for emoji avatars (token-aligned colours)
export const AVATAR_BGS = ['#FFC72C', '#D9532B', '#2F7D5B', '#F6A5A0', '#9CC5E8', '#EADFCE'];
export const AVATAR_EMOJIS = ['☕', '🫖', '🎨', '🎸', '💻', '📚', '🎙️', '📷', '🎮', '✍️', '🎬', '🌶️'];

export const SUPPORT_STATUS = {
  PENDING: 'pending', // created, supporter has not said "I've paid"
  CLAIMED: 'claimed', // supporter says they paid, creator not yet confirmed
  CONFIRMED: 'confirmed', // creator confirmed money received
  REJECTED: 'rejected', // creator rejected / spam
};
