// Heuristic scannability check for a QR style. Pure.
import { sanitizeStyle } from './style.js';
import { contrastRatio, luminance } from './color.js';

const r1 = (n) => Math.round(n * 10) / 10;

/**
 * @returns {{ ok:boolean, level:'good'|'risky'|'bad', warnings:string[], contrast:number }}
 * `contrast` is the WORST ratio among the module colour(s) and the background.
 * `ok` is false only for level 'bad' (a 'risky' code usually scans but may fail on some phones).
 */
export function checkScannability(style) {
  const s = sanitizeStyle(style, { maxLogoScale: 1 });
  const warnings = [];
  let level = 'good';
  const bump = (to) => {
    if (to === 'bad' || (to === 'risky' && level === 'good')) level = to;
  };

  const fgs = [s.fg];
  if (s.gradient) fgs.push(s.gradient.from, s.gradient.to);
  const ratios = fgs.map((c) => contrastRatio(c, s.bg));
  const contrast = Math.min(...ratios);

  if (contrast < 3) {
    bump('bad');
    warnings.push(`Colour contrast is too low (${r1(contrast)}:1). Phones will struggle to read this - use a much darker colour on a lighter background.`);
  } else if (contrast < 4.5) {
    bump('risky');
    warnings.push(`Colour contrast is on the low side (${r1(contrast)}:1). Aim for 4.5:1 or more.`);
  }

  const bgL = luminance(s.bg);
  if (fgs.some((c) => luminance(c) > bgL)) {
    bump('risky');
    warnings.push('The code is lighter than its background (inverted). Many scanners cannot read inverted QR codes - keep the dots darker than the background.');
  }

  if (s.finderColor) {
    const fc = contrastRatio(s.finderColor, s.bg);
    if (fc < 3) {
      bump('bad');
      warnings.push(`The corner squares barely stand out from the background (${r1(fc)}:1). Scanners find the code by these - make them darker.`);
    } else if (fc < 4.5) {
      bump('risky');
      warnings.push(`The corner squares have lowish contrast (${r1(fc)}:1).`);
    }
    if (luminance(s.finderColor) > bgL) {
      bump('risky');
      warnings.push('The corner squares are lighter than the background (inverted).');
    }
  }

  if (s.margin < 2) {
    bump('risky');
    warnings.push('The quiet zone (margin) is too thin. Use at least 2 modules, ideally 4.');
  }

  if (s.logo) {
    if (s.logoScale > 0.25) {
      bump('bad');
      warnings.push('The logo covers too much of the code (over 25%). Shrink it.');
    } else if (s.logoScale > 0.2) {
      bump('risky');
      warnings.push('The logo is large (over 20%). It should still scan, but test it with a few phones.');
    }
  }

  if ((s.moduleShape === 'dots' || s.moduleShape === 'diamond') && s.ecl === 'L') {
    bump('risky');
    warnings.push(`${s.moduleShape === 'dots' ? 'Dot' : 'Diamond'} modules carry less ink - use error correction M or higher.`);
  }

  return { ok: level !== 'bad', level, warnings, contrast: r1(contrast) };
}
