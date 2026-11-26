import { launch, newPage, shot, overflow, log, BASE, stripOrigin } from './onb-lib.mjs';
const [handle, W = '390'] = process.argv.slice(2);
const PW = 'Chai-Pila-Do-42!';
const width = +W;
const email = `${handle}@example.com`;
const b = await launch();
const { ctx, p } = await newPage(b, { width });
await stripOrigin(ctx);
const J = { 'Content-Type': 'application/json' };

// log in via UI (also tests login)
await p.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
log('login title', await p.title());
await p.fill('input[autocomplete=username]', email);
await p.fill('input[autocomplete=current-password]', PW);
await p.click('button[type=submit]');
await p.waitForURL(/\/dashboard/);
await p.waitForTimeout(800);
log('dash title', await p.title());

// zero state at this width
await shot(p, `onb3-home-zero-${W}`, false);
log('overflow zero', await overflow(p));
await p.screenshot({ path: `.qa-shots/onb3-home-zero-full-${W}.png`, fullPage: true });

// seed supports via API (node fetch has no Origin header)
const seed = async (n, claim = true) => {
  const ids = [];
  for (let i = 0; i < n; i++) {
    const r = await fetch(`${BASE}/api/creators/${handle}/supports`, { method: 'POST', headers: J, body: JSON.stringify({ name: i % 5 === 4 ? '' : `Fan ${i}`, message: i % 3 === 0 ? `Great work ${i}! `.repeat(i % 2 ? 1 : 12) : '', chais: 1 + (i % 5), isPrivate: i % 7 === 6 }) });
    const d = await r.json();
    if (!d.claimToken) { console.log('seed fail', JSON.stringify(d)); break; }
    if (claim) await fetch(`${BASE}/api/supports/${d.support.id}/claim`, { method: 'POST', headers: J, body: JSON.stringify({ claimToken: d.claimToken }) });
    ids.push(d.support.id);
  }
  return ids;
};
const ids = await seed(26);
await seed(2, false);
// confirm 4 via the page's session cookie
const confirmed = await p.evaluate(async (ids) => {
  const out = [];
  for (const id of ids.slice(0, 4)) { const r = await fetch(`/api/me/supports/${id}/confirm`, { method: 'POST' }); out.push(r.status); }
  return out;
}, ids);
log('confirm statuses (via browser, origin stripped)', confirmed);

await p.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
await p.waitForTimeout(600);
await p.screenshot({ path: `.qa-shots/onb3-home-${W}.png`, fullPage: true });
log('stat cards', JSON.stringify(await p.locator('.dash-stat').allInnerTexts()));
log('overflow home', await overflow(p));

// chart hover + keyboard
const chart = p.locator('.dash-chart svg');
log('chart present', await chart.count());
await p.locator('.dash-chart').scrollIntoViewIfNeeded();
const hits = p.locator('.dash-chart__hit');
log('hit count', await hits.count());
const lastBox = await hits.nth(29).boundingBox();
if (width >= 700) await p.mouse.move(lastBox.x + lastBox.width / 2, lastBox.y + lastBox.height / 2);
else await hits.nth(29).focus();
await p.waitForTimeout(200);
log('tooltip', await p.locator('.dash-chart__tip').allInnerTexts());
await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft');
await p.waitForTimeout(100);
log('after 2x ArrowLeft', await p.locator('.dash-chart__tip').allInnerTexts(), 'active', await p.evaluate(() => document.activeElement?.getAttribute('aria-label')));
await p.keyboard.press('Home');
log('after Home', await p.locator('.dash-chart__tip').allInnerTexts());
await p.keyboard.press('End');
const card = p.locator('#dash-earn-h').locator('xpath=ancestor::section');
await card.screenshot({ path: `.qa-shots/onb3-chart-${W}.png` });
log('tip within chart bounds', await p.evaluate(() => { const t = document.querySelector('.dash-chart__tip')?.getBoundingClientRect(); const c = document.querySelector('.dash-chart').getBoundingClientRect(); return t && { l: t.left - c.left, r: c.right - t.right }; }));

// checklist & share
log('checklist', JSON.stringify(await p.locator('.dash-step').allInnerTexts()));
await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
await p.click('#dash-share button:has-text("Copy")');
await p.waitForTimeout(300);
log('copied', await p.evaluate(() => navigator.clipboard.readText()), '| toast', await p.locator('.toast').allInnerTexts());
await p.screenshot({ path: `.qa-shots/onb3-toast-${W}.png`, fullPage: false });
log('toast vs tabbar', await p.evaluate(() => { const t = document.querySelector('.toast')?.getBoundingClientRect(); const tb = document.querySelector('.dash-tabs')?.getBoundingClientRect(); return { toast: t && [t.top, t.bottom], tabs: tb && [tb.top, tb.bottom], vh: innerHeight, tabsDisplay: getComputedStyle(document.querySelector('.dash-tabs')).display }; }));
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Download QR")')]);
log('download', dl.suggestedFilename());
await dl.saveAs(`.qa-shots/${dl.suggestedFilename()}`);
const svgTxt = require_fs().readFileSync(`.qa-shots/${dl.suggestedFilename()}`, 'utf8');
log('svg head', svgTxt.slice(0, 120));
// embed img loads
const imgOk = await p.evaluate(() => { const i = document.querySelector('.dash-embed-preview img'); return i && { complete: i.complete, w: i.naturalWidth, src: i.src }; });
log('embed img', JSON.stringify(imgOk));
for (const t of ['Black', 'White']) { await p.click(`.dash-theme:has-text("${t}")`); await p.waitForTimeout(400); log('embed', t, await p.evaluate(() => document.querySelector('.dash-embed-preview img')?.naturalWidth)); }
await p.click('.dash-snippet:has-text("Markdown") button'); await p.waitForTimeout(200);
log('md copied', await p.evaluate(() => navigator.clipboard.readText()));
await p.click('.dash-snippet:has-text("HTML") button'); await p.waitForTimeout(200);
log('html copied', await p.evaluate(() => navigator.clipboard.readText()));
log('issues', p.issues);
console.log('IDS', ids.length);
await b.close();

function require_fs() { return globalThis.__fs ??= (await_import_fs()); }
function await_import_fs() { return process.getBuiltinModule('fs'); }
