// Demo data: ~14 fictional creators (isDemo) with realistic supports. No UPI ids, emails or passwords on demo rows.
// CLI: node server/seed.js [--reset]
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDb } from './db.js';
import { sha256 } from './lib/crypto.js';
import { newSupportId } from './lib/supports.js';

const DAY = 86_400_000;
const bg = { y: '#FFC72C', k: '#D9532B', g: '#2F7D5B', p: '#F6A5A0', b: '#9CC5E8', c: '#EADFCE' };

// links use example.com on purpose: demo people are fictional, so we never point at real accounts.
const L = (h, ...labels) => labels.map((label) => ({ label, url: `https://example.com/${h}/${label.toLowerCase().replace(/\W+/g, '-')}` }));

export const DEMO_CREATORS = [
  { handle: 'asha_writes', name: 'Asha Menon', tagline: 'Essays on small-town India, one chai at a time.', category: 'Writers & Bloggers', cover: 'marigold', price: 30, emoji: '✍️', bg: bg.y, featured: 1,
    about: 'I write long-ish essays about growing up in Kochi, trains that run late, and the people who make a city feel like home.\n\nEvery Sunday there is a new post, free for everyone. If a story made your chai taste better, you can buy me one.',
    thankYou: 'Shukriya! Aapki chai se agla essay likhne ki himmat milti hai.', links: L('asha_writes', 'Blog', 'Newsletter', 'Instagram') },
  { handle: 'devraj_codes', name: 'Devraj Patil', tagline: 'Tiny open-source tools, built in Pune after office hours.', category: 'Developers & Open Source', cover: 'dusk', price: 50, emoji: '💻', bg: bg.b, featured: 1,
    about: 'I maintain a handful of small developer tools used by a few thousand people: a GST invoice generator, a Marathi calendar library, and a CLI that tells you which port is hogging your laptop.\n\nAll MIT licensed. Chai money goes straight into server bills and caffeine.',
    thankYou: 'Thanks a ton! Your chai just fixed at least one bug. Probably.', links: L('devraj_codes', 'GitHub', 'Docs', 'Twitter') },
  { handle: 'kavya_art', name: 'Kavya Iyer', tagline: 'Gouache paintings of everyday Indian life.', category: 'Artists & Illustrators', cover: 'masala', price: 40, emoji: '🎨', bg: bg.p, featured: 1,
    about: 'Chai stalls, auto-rickshaws, marigold markets, grandma\'s kitchen. I paint the small scenes we stop noticing.\n\nSupporters get early access to every new print drop and a thank-you doodle on request.',
    thankYou: 'Dil se thanks! Ek chhota doodle aapke naam ka zaroor banega.', links: L('kavya_art', 'Portfolio', 'Prints', 'Instagram') },
  { handle: 'raga_rohan', name: 'Rohan Deshmukh', tagline: 'Sitar meets lo-fi. A new raga every Sunday.', category: 'Musicians', cover: 'cardamom', price: 30, emoji: '🎸', bg: bg.g, featured: 1,
    about: 'Classically trained sitarist from Nagpur turned bedroom producer. I post one short raga-inspired track every Sunday evening, ideal for studying or a rainy day.\n\nYour chai keeps the mics and the practice room going.',
    thankYou: 'Waah! Aapki chai ke liye ek taan aapke naam.', links: L('raga_rohan', 'YouTube', 'Spotify', 'Instagram') },
  { handle: 'tinku_tech', name: 'Tinku Sharma', tagline: 'Honest phone reviews in Hinglish. No paid fluff.', category: 'Video Creators', cover: 'kulhad', price: 20, emoji: '🎬', bg: bg.k, featured: 1,
    about: 'Phones under 25k, tested like a normal person uses them: battery, camera at night, and whether it hangs while scrolling reels.\n\nNo brand deals that change my verdict. Tumhari chai hi meri sponsorship hai.',
    thankYou: 'Bhai, tu legend hai! Next video mein shout-out pakka.', links: L('tinku_tech', 'YouTube', 'Telegram') },
  { handle: 'podcast_priya', name: 'Priya Nair', tagline: '"Chai Pe Charcha" - careers and startups, no jargon.', category: 'Podcasters', cover: 'sugar', price: 30, emoji: '🎙️', bg: bg.c, featured: 1,
    about: 'Weekly conversations with first-time founders, hostel-room coders and people who quit their jobs to make pickles.\n\nNew episode every Thursday on all podcast apps.',
    thankYou: 'Thank you so much! Aapki chai se mic ki battery bhi charge ho gayi.', links: L('podcast_priya', 'Episodes', 'Spotify', 'LinkedIn') },
  { handle: 'gully_gamer', name: 'Arjun Rathore', tagline: 'BGMI and indie games, live every night at 9.', category: 'Gamers & Streamers', cover: 'marigold', price: 20, emoji: '🎮', bg: bg.y, featured: 0,
    about: 'Jaipur-based streamer. Squad games, clutch moments and a chat that is mostly memes. Drop by if you want to learn the game without the toxicity.',
    thankYou: 'GG! Tumhari chai se stream aur lambi chalegi.', links: L('gully_gamer', 'YouTube', 'Discord') },
  { handle: 'lens_by_imran', name: 'Imran Qureshi', tagline: 'Street photography, Old Delhi to Kochi.', category: 'Photographers', cover: 'dusk', price: 50, emoji: '📷', bg: bg.b, featured: 0,
    about: 'A decade of walking cities with a second-hand camera. I share one photo story a week with the backstory of how I got the shot.',
    thankYou: 'Bahut shukriya! Agli photo walk mein ek frame aapke naam.', links: L('lens_by_imran', 'Gallery', 'Instagram') },
  { handle: 'maths_with_meera', name: 'Meera Krishnan', tagline: 'Making maths less scary for Class 9-12.', category: 'Educators', cover: 'cardamom', price: 30, emoji: '📚', bg: bg.g, featured: 0,
    about: 'Ex-teacher from Chennai. Free worksheets, step-by-step solutions and a weekly doubt-clearing live session. No coaching-class pressure, just clear explanations.',
    thankYou: 'Thank you, beta! Aapki chai se aur worksheets banengi.', links: L('maths_with_meera', 'YouTube', 'Worksheets', 'Telegram') },
  { handle: 'bengal_bites', name: 'Sourav Dutta', tagline: 'Kolkata street-food trails, one gully at a time.', category: 'Video Creators', cover: 'kulhad', price: 30, emoji: '🌶️', bg: bg.k, featured: 0,
    about: 'Phuchka, kathi rolls, jhalmuri and the uncle who has been making them for forty years. I film the food and the people behind it.',
    thankYou: 'Darun! Ek plate phuchka aapke naam, next trip mein.', links: L('bengal_bites', 'YouTube', 'Instagram') },
  { handle: 'tanvi_sketches', name: 'Tanvi Joshi', tagline: 'Urban sketching and watercolour journals.', category: 'Artists & Illustrators', cover: 'sugar', price: 30, emoji: '🎨', bg: bg.p, featured: 0,
    about: 'I carry a tiny sketchbook everywhere. Local trains, cafes and neighbourhood temples all end up in it. Free brush tutorials every month.',
    thankYou: 'Thanks a lot! Ek sketch toh banta hi hai.', links: L('tanvi_sketches', 'Sketchbook', 'Instagram') },
  { handle: 'nikhil_rusts', name: 'Nikhil Verma', tagline: 'Rust tutorials for Indian developers.', category: 'Developers & Open Source', cover: 'masala', price: 50, emoji: '💻', bg: bg.b, featured: 0,
    about: 'Learn Rust without the jargon overload. Short, practical videos and a free handbook, with examples from things we actually build: UPI parsers, log tools and small web servers.',
    thankYou: 'Dhanyavaad! Compiler error kam, chai zyada.', links: L('nikhil_rusts', 'YouTube', 'Handbook', 'GitHub') },
  { handle: 'zindagi_diaries', name: 'Fatima Sheikh', tagline: 'Shayari and short stories in Hindi-Urdu.', category: 'Writers & Bloggers', cover: 'cardamom', price: 20, emoji: '✍️', bg: bg.c, featured: 0,
    about: 'Lines written on the back of metro tickets, on rainy afternoons and after long phone calls with home. A new piece every few days.',
    thankYou: 'Shukriya dost. Aapki chai meri agli nazm ka mausam bana degi.', links: L('zindagi_diaries', 'Read', 'Instagram') },
  { handle: 'karthik_keys', name: 'Karthik Subramanian', tagline: 'Carnatic fusion on keys, from my Bengaluru living room.', category: 'Musicians', cover: 'marigold', price: 40, emoji: '🎸', bg: bg.y, featured: 0,
    about: 'Carnatic ragas reimagined with piano, synth and a little jazz. Short covers every Friday and an original once a month.',
    thankYou: 'Nandri! Aapki chai ke liye ek aalap.', links: L('karthik_keys', 'YouTube', 'Spotify', 'Instagram') },
];

const NAMES = ['Aarav', 'Ananya', 'Vivaan', 'Diya', 'Rahul', 'Sneha', 'Karan', 'Pooja', 'Rohit', 'Neha', 'Aditya', 'Ishita', 'Siddharth',
  'Meera', 'Vikram', 'Anjali', 'Harsh', 'Kritika', 'Manish', 'Tanya', 'Gaurav', 'Riya', 'Nikhil', 'Swati', 'Arnav', 'Shreya', 'Yash',
  'Divya', 'Amit', 'Simran', 'Farhan', 'Zoya', 'Gurpreet', 'Lakshmi', 'Suresh', 'Pallavi', 'Tushar', 'Aisha', 'Dev', 'Bhavna'];
const SUFFIX = ['', '', '', ' S.', ' K.', ' from Pune', ' from Delhi', ' (Bengaluru)', ' M.', ' P.'];

const MESSAGES = [
  'Bahut badhiya kaam! Chai meri taraf se ☕',
  'Aapka last post padh ke din ban gaya. Keep going!',
  'Thoda sa support, bahut sara pyaar.',
  'Cutting chai on me, bhai!',
  'Loved the latest one. Agla kab aa raha hai?',
  'Free mein itna quality content milna rare hai. Thank you!',
  'Shabaash! Keep it up 🙌',
  'Isne meri job interview mein help ki. Dil se thanks.',
  'Chai pe charcha jaari rakho!',
  'Subah ki chai aapke naam 😄',
  'Small token, big respect.',
  'Aise hi banate raho, yaar.',
  'Aaj ka kaam mast tha, ek chai toh banti hai.',
  'From a fan in Bengaluru, thank you!',
  'Bas itna hi budget tha, but dil bada hai ❤️',
  'Padhai ke saath chai bhi zaroori hai - thanks!',
  'Your work deserves way more reach.',
  'Mummy ne bhi dekha, bol rahi thi aur banao!',
  'Ek hafte se binge kar raha hoon. Ek kulhad toh banta hai.',
  'Mere dost ne recommend kiya tha. Ab main bhi fan.',
];

// Small deterministic PRNG so reseeding gives the same shape of data.
function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353) << 13 | h >>> 19;
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];

export function seedDemo(db, { now = Date.now() } = {}) {
  const insertCreator = db.prepare(
    `INSERT INTO creators (handle, name, tagline, about, avatar_json, cover, category, chai_price, links_json, thank_you,
       featured, is_demo, onboarding_completed, shared_marked, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, ?)`);
  const insertSupport = db.prepare(
    `INSERT INTO supports (id, creator_id, supporter_name, message, chais, amount, status, is_private, claim_hash, created_at, confirmed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const exists = db.prepare('SELECT 1 FROM creators WHERE handle = ?');

  let creators = 0;
  let supports = 0;
  db.exec('BEGIN');
  try {
    DEMO_CREATORS.forEach((c, idx) => {
      if (exists.get(c.handle)) return;
      const rand = rng(c.handle);
      const created = new Date(now - (95 - idx * 4) * DAY).toISOString();
      const id = Number(insertCreator.run(
        c.handle, c.name, c.tagline, c.about, JSON.stringify({ kind: 'emoji', emoji: c.emoji, bg: c.bg }), c.cover, c.category,
        c.price, JSON.stringify(c.links), c.thankYou, c.featured, created,
      ).lastInsertRowid);
      creators++;

      const count = 5 + Math.floor(rand() * 21); // 5-25
      for (let i = 0; i < count; i++) {
        const ageDays = Math.pow(rand(), 1.6) * 60; // skewed towards recent
        const at = now - ageDays * DAY - Math.floor(rand() * DAY / 3);
        const chais = pick(rand, [1, 1, 1, 1, 2, 2, 3, 3, 5, 5, 10]);
        const anonymous = rand() < 0.25;
        const isPrivate = rand() < 0.12;
        const hasMessage = isPrivate || rand() < 0.7;
        const recent = ageDays < 2.5;
        const status = recent && rand() < 0.6 ? 'claimed' : 'confirmed';
        const createdAt = new Date(at).toISOString();
        insertSupport.run(
          newSupportId(), id,
          anonymous ? null : pick(rand, NAMES) + pick(rand, SUFFIX),
          hasMessage ? pick(rand, MESSAGES) : null,
          chais, chais * c.price, status, isPrivate ? 1 : 0, sha256(`${c.handle}:${i}:${at}`), createdAt,
          status === 'confirmed' ? new Date(at + (10 + Math.floor(rand() * 600)) * 60_000).toISOString() : null,
        );
        supports++;
      }
    });
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return { creators, supports };
}

export function resetDemo(db) {
  return db.prepare('DELETE FROM creators WHERE is_demo = 1').run().changes; // supports cascade
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const db = openDb();
  if (process.argv.includes('--reset')) console.log(`Removed ${resetDemo(db)} demo creators.`);
  const r = seedDemo(db);
  console.log(`Seeded ${r.creators} demo creators with ${r.supports} supports.`);
  db.close();
}
