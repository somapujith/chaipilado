import { renderSvg, createMatrix } from '../../src/lib/upiqr/index.js';
import { decodeSvg } from './qr-lib.mjs';
const payloads = [
  'upi://pay?pa=asha%40okaxis&pn=Asha%20Chai&am=50&cu=INR&tn=Chai',
  'upi://pay?pa=asha%40okaxis&cu=INR',
  'upi://pay?pa=asha%40okaxis&pn=Maharaja%20Bhaiyya%20Ji%20Ki%20Famous%20Original%20Chai&am=250.50&cu=INR&tn=Thanks%20for%20the%20wonderful%20chai%20and%20samosa',
];
for (const p of payloads) {
  const m = createMatrix(p, 'H');
  const row = [];
  for (const s of [0.1, 0.15, 0.2, 0.22, 0.25]) {
    for (const kind of ['chai']) {
      const svg = renderSvg(p, { logo: { kind }, logoScale: s, ecl: 'H' }, { size: 800 });
      row.push(s + ':' + ((await decodeSvg(Buffer.from(svg), 800)) === p ? 'ok' : 'FAIL'));
    }
  }
  console.log('size', m.size, 'len', p.length, row.join(' '));
}
