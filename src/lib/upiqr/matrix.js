// QR matrix wrapper around the `qrcode` package. Pure: no DOM.
import QRCode from 'qrcode';

const ECLS = ['L', 'M', 'Q', 'H'];

/** Centres of the alignment patterns (QR spec table, same maths as the qrcode package). */
function alignmentCenters(version, size) {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = size === 145 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
  const pos = [size - 7];
  for (let i = 1; i < count - 1; i++) pos[i] = pos[i - 1] - step;
  pos.push(6);
  pos.reverse();
  const out = [];
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue;
      out.push([pos[i], pos[j]]);
    }
  }
  return out;
}

/**
 * Encode `text` and expose the module matrix.
 * Throws if the text is too long to fit in a QR code at the requested ECL.
 * `isFinder` is true for the three 7x7 finder patterns (the light separators around them
 * are never dark, so they never need drawing).
 * @returns {{ size:number, version:number, ecl:string, get:(x:number,y:number)=>boolean, isFinder:(x:number,y:number)=>boolean, isAlignment:(x:number,y:number)=>boolean }}
 */
export function createMatrix(text, ecl = 'M') {
  const level = ECLS.includes(ecl) ? ecl : 'M';
  const qr = QRCode.create(String(text), { errorCorrectionLevel: level });
  const size = qr.modules.size;
  const data = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) data[y * size + x] = qr.modules.get(y, x) ? 1 : 0; // qrcode's get is (row, col)
  }
  const inRange = (x, y) => x >= 0 && y >= 0 && x < size && y < size;
  const centers = alignmentCenters(qr.version, size);
  return {
    size,
    version: qr.version,
    ecl: level,
    get: (x, y) => inRange(x, y) && data[y * size + x] === 1,
    /** True inside a 5x5 alignment pattern (versions 2+). */
    isAlignment: (x, y) => centers.some(([cx, cy]) => Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2),
    isFinder: (x, y) => {
      if (!inRange(x, y)) return false;
      return (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
    },
  };
}
