const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const L = (h) => { const [r, g, b] = hex(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
const cr = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// alpha blend fg over bg
const mix = (fg, bg, a) => '#' + hex(fg).map((c, i) => Math.round(c * a + hex(bg)[i] * (1 - a)).toString(16).padStart(2, '0')).join('');
const T = {
  ink900: '#1f1410', ink800: '#33241c', ink700: '#5a463a', ink500: '#8b7468', ink300: '#d8cabb', ink200: '#eadfce', ink100: '#f6eedf', ink50: '#fff9ec', milk: '#fffdf6', white: '#ffffff',
  mari500: '#ffc72c', mari400: '#ffd966', mari300: '#ffe699', mari100: '#fff3c7', kul600: '#c2431e', kul500: '#d9532b', kul100: '#fbe0d6', car700: '#236148', car500: '#2f7d5b', car100: '#d8efe3', rose500: '#e8467c', sky300: '#9cc5e8', focus: '#1b5fd9',
};
const rows = [
  ['ink900 on marigold500 (btn, nav)', T.ink900, T.mari500, 4.5],
  ['ink900 on bg ink50', T.ink900, T.ink50, 4.5],
  ['ink700 (text-muted) on bg ink50', T.ink700, T.ink50, 4.5],
  ['ink700 on milk (surface)', T.ink700, T.milk, 4.5],
  ['ink700 on ink100 (card--soft)', T.ink700, T.ink100, 4.5],
  ['ink700 on marigold500 (muted text on yellow?)', T.ink700, T.mari500, 4.5],
  ['ink500 on white (placeholder / ink-500 text)', T.ink500, T.white, 4.5],
  ['ink500 on ink50', T.ink500, T.ink50, 4.5],
  ['white on kulhad600 (btn--kulhad, badge-free, toast--error)', T.white, T.kul600, 4.5],
  ['white on kulhad500', T.white, T.kul500, 4.5],
  ['kulhad600 on ink50 (danger text .field__error)', T.kul600, T.ink50, 4.5],
  ['kulhad600 on kulhad100 (error text on error bg)', T.kul600, T.kul100, 4.5],
  ['kulhad600 on white', T.kul600, T.white, 4.5],
  ['kulhad600 on milk', T.kul600, T.milk, 4.5],
  ['white on cardamom700 (toast--success)', T.white, T.car700, 4.5],
  ['cardamom700 on ink50 (success text)', T.car700, T.ink50, 4.5],
  ['cardamom700 on cardamom100 (chip--green)', T.car700, T.car100, 4.5],
  ['ink900 on cardamom100 (chip--green)', T.ink900, T.car100, 4.5],
  ['ink900 on kulhad100 (chip--red)', T.ink900, T.kul100, 4.5],
  ['ink900 on marigold300 (chip--yellow)', T.ink900, T.mari300, 4.5],
  ['marigold500 on ink900 (btn--dark, footer h4)', T.mari500, T.ink900, 4.5],
  ['ink100 on ink900 (footer text)', T.ink100, T.ink900, 4.5],
  ['ink300 on ink900 (footer muted)', T.ink300, T.ink900, 4.5],
  ['ink700 on ink900 (footer border only)', T.ink700, T.ink900, 3],
  ['white on ink900 (toast, skip link)', T.white, T.ink900, 4.5],
  ['focus ring #1b5fd9 on ink50 bg (3:1)', T.focus, T.ink50, 3],
  ['focus ring on marigold500 (3:1)', T.focus, T.mari500, 3],
  ['focus ring on marigold100 (input focus bg)', T.focus, T.mari100, 3],
  ['focus ring on white', T.focus, T.white, 3],
  ['focus ring on ink900 (dark footer/ink sections)', T.focus, T.ink900, 3],
  ['focus ring on kulhad500 (cover)', T.focus, T.kul500, 3],
  ['focus ring on cardamom500 (cover)', T.focus, T.car500, 3],
  ['focus ring on rose500', T.focus, T.rose500, 3],
  ['marigold300 outline (marquee toggle focus) on ink900', T.mari300, T.ink900, 3],
  ['ink900 border on ink50 (UI component 3:1)', T.ink900, T.ink50, 3],
  ['ink300 border (border-soft/ink-300) on ink50 (non-text 3:1?)', T.ink300, T.ink50, 3],
  ['ink200 border-soft on ink50', T.ink200, T.ink50, 3],
  ['ink500 on ink100', T.ink500, T.ink100, 4.5],
  ['marigold500 on ink50 (yellow text/graphic on cream)', T.mari500, T.ink50, 3],
  ['marigold500 on white', T.mari500, T.white, 3],
  ['ink-100 hover bg w/ ink900 text', T.ink900, T.ink100, 4.5],
  ['marigold500 on white (nav__panel current link: BUG case)', T.mari500, T.white, 4.5],
  ['ink200 (#eadfce) on marigold500 (home-pill--yellow BUG)', T.ink200, T.mari500, 4.5],
  ['disabled .btn opacity .55 ink900 on mari500 over bg (exempt, info)', mix(T.ink900, T.ink50, 0.55), mix(T.mari500, T.ink50, 0.55), 4.5],
  ['marigold300 on ink900 (code box)', T.mari300, T.ink900, 4.5],
];
for (const [n, a, b, min] of rows) { const r = cr(a, b); console.log(`${r >= min ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(5)}  (need ${min})  ${n}`); }
