// GET /embed/:handle/button.svg?theme=yellow|black|white (mounted under /api)
// A self-contained "Chai pila do" badge for READMEs and blogs. All user text is XML-escaped.
import { Router } from 'express';
import { PALETTE, SVG_FONT, escapeXml, truncate, kulhadIcon } from '../lib/svgbits.js';

const THEMES = {
  yellow: { bg: PALETTE.marigold, border: PALETTE.ink, shadow: PALETTE.ink, text: PALETTE.ink, sub: PALETTE.ink, cup: PALETTE.kulhad, cupInk: PALETTE.ink, steam: PALETTE.ink },
  black: { bg: PALETTE.ink, border: PALETTE.ink, shadow: PALETTE.marigold, text: PALETTE.marigold, sub: PALETTE.milk, cup: PALETTE.kulhad, cupInk: PALETTE.milk, steam: PALETTE.milk },
  white: { bg: PALETTE.white, border: PALETTE.ink, shadow: PALETTE.marigold, text: PALETTE.ink, sub: PALETTE.ink, cup: PALETTE.kulhad, cupInk: PALETTE.ink, steam: PALETTE.ink },
};

const W = 260;
const H = 56;
const NAME_MAX = 18;

function svgDoc(title, body) {
  const t = escapeXml(title);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t}">` +
    `<title>${t}</title>${body}</svg>`
  );
}

export function renderButton({ theme = 'yellow', name = '' } = {}) {
  const c = THEMES[theme] ?? THEMES.yellow;
  const label = truncate(name, NAME_MAX);
  const title = label ? `Chai pila do - ${label}` : 'Chai pila do';
  const mainY = label ? 27 : 34;
  const body =
    `<rect x="6" y="6" width="250" height="46" rx="23" fill="${c.shadow}"/>` +
    `<rect x="3" y="3" width="250" height="46" rx="23" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>` +
    kulhadIcon({ x: 15, y: 10, scale: 1, cup: c.cup, ink: c.cupInk, steam: c.steam }) +
    `<text x="58" y="${mainY}" font-family="${escapeXml(SVG_FONT)}" font-size="20" font-weight="700" fill="${c.text}">Chai pila do</text>` +
    (label
      ? `<text x="59" y="42" font-family="${escapeXml(SVG_FONT)}" font-size="11" font-weight="700" fill="${c.sub}" opacity="0.8">${escapeXml(label)}</text>`
      : '');
  return svgDoc(title, body);
}

export function renderNotFound() {
  const body =
    `<rect x="6" y="6" width="250" height="46" rx="23" fill="${PALETTE.ink}"/>` +
    `<rect x="3" y="3" width="250" height="46" rx="23" fill="${PALETTE.white}" stroke="${PALETTE.ink}" stroke-width="2" stroke-dasharray="6 4"/>` +
    `<text x="128" y="33" text-anchor="middle" font-family="${escapeXml(SVG_FONT)}" font-size="16" font-weight="700" fill="${PALETTE.ink}">Creator not found</text>`;
  return svgDoc('Creator not found', body);
}

function send(res, status, svg, maxAge) {
  res
    .status(status)
    .set({
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': `public, max-age=${maxAge}`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      'Cross-Origin-Resource-Policy': 'cross-origin',
    })
    .send(svg);
}

export function createEmbedRouter({ getCreator } = {}) {
  const router = Router();

  router.get('/embed/:handle/button.svg', async (req, res, next) => {
    try {
      const handle = String(req.params.handle ?? '').toLowerCase();
      const creator = typeof getCreator === 'function' ? await getCreator(handle) : null;
      if (!creator) return send(res, 404, renderNotFound(), 60);
      const theme = typeof req.query.theme === 'string' && THEMES[req.query.theme] ? req.query.theme : 'yellow';
      send(res, 200, renderButton({ theme, name: creator.name }), 300);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export default createEmbedRouter;
