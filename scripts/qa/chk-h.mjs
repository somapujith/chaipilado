import { launch, makeCreator, BASE } from './chk-lib.mjs';
const c = await makeCreator();
const { b, p } = await launch({ width: 1280, height: 1400 });
await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
console.log(await p.evaluate(() => { const a = document.querySelector('.creator-aside'); return { client: a.clientHeight, scroll: a.scrollHeight, card: document.querySelector('.support-card').getBoundingClientRect().height, nav: getComputedStyle(document.documentElement).getPropertyValue('--nav-h') }; }));
await b.close();
