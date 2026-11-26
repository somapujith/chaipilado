import { useMemo } from 'react';
import QRCode from 'qrcode';

/**
 * Basic, dependency-light SVG QR renderer (square modules). Good for small in-page QR codes.
 * The advanced styled generator lives in src/lib/upiqr (UPI QR tool).
 *   <QrCode value="upi://pay?…" size={220} />
 * `centerMark` overlays the ChaiPilaDo cup in the middle and forces error-correction level H.
 */
export default function QrCode({ value, size = 220, ecl = 'M', fg = '#1f1410', bg = '#ffffff', margin = 2, centerMark = false, label = 'QR code', className = '' }) {
  const { n, d } = useMemo(() => {
    const qr = QRCode.create(value || ' ', { errorCorrectionLevel: centerMark ? 'H' : ecl });
    const n = qr.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) if (qr.modules.data[y * n + x]) d += `M${x + margin} ${y + margin}h1v1h-1z`;
    }
    return { n, d };
  }, [value, ecl, centerMark, margin]);
  const total = n + margin * 2;
  const mark = Math.round(total * 0.2);
  return (
    <svg className={className} width={size} height={size} viewBox={`0 0 ${total} ${total}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={total} height={total} fill={bg} />
      <path d={d} fill={fg} />
      {centerMark && (
        <g transform={`translate(${(total - mark) / 2} ${(total - mark) / 2}) scale(${mark / 64})`}>
          <rect x="-4" y="-4" width="72" height="72" rx="18" fill={bg} />
          <rect x="2" y="2" width="60" height="60" rx="16" fill="#ffc72c" stroke="#1f1410" strokeWidth="4" />
          <path d="M14 26h36l-6 28q-.5 2-2.5 2H22.5q-2 0-2.500-2z" fill="#d9532b" stroke="#1f1410" strokeWidth="4" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}
