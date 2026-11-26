import { Link } from 'react-router-dom';

/** The kulhad-with-steam mark. Steam animates only when `animated`. */
export function LogoMark({ className = 'logo__mark', animated = false, title }) {
  return (
    <svg className={className} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="var(--marigold-500)" stroke="var(--ink-900)" strokeWidth="3" />
      <g className={animated ? 'steam' : undefined} fill="none" stroke="var(--ink-900)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 21c-4-4 3-6-1-12" />
        <path d="M32 21c-4-4 3-6-1-13" />
        <path d="M40 21c-4-4 3-6-1-12" />
      </g>
      <path d="M14 26h36l-6 28q-.5 2-2.5 2H22.5q-2 0-2.5-2z" fill="var(--kulhad-500)" stroke="var(--ink-900)" strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="32" cy="26" rx="18" ry="4.5" fill="#b8742f" stroke="var(--ink-900)" strokeWidth="3" />
      <path d="M32 50c-6-4.5-8-7-8-9.5a4 4 0 0 1 8-.8 4 4 0 0 1 8 .8c0 2.5-2 5-8 9.5z" fill="var(--ink-50)" stroke="var(--ink-900)" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ size, to = '/', animated = false }) {
  return (
    <Link to={to} className={`logo${size === 'lg' ? ' logo--lg' : ''}`} aria-label="ChaiPilaDo home">
      <LogoMark animated={animated} />
      <span>ChaiPilaDo</span>
    </Link>
  );
}
