import { useEffect, useMemo, useRef, useState } from 'react';
import { formatINR } from '@/lib/upi.js';
import { formatDay, niceTicks } from './helpers.js';

const H = 240;
const PAD = { top: 16, right: 12, bottom: 30 };
const MIN_BAR_PX = 3; // keep tiny non-zero days visible

/** Hand-rolled SVG bar chart of the last 30 days. viewBox tracks the real width so text stays 12px. */
export default function EarningsChart({ data }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState(null); // index of hovered / focused day
  const [tabStop, setTabStop] = useState(data.length - 1); // roving tabindex

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const measure = () => setWidth(Math.max(260, Math.round(el.getBoundingClientRect().width)));
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => {
    const max = Math.max(...data.map((d) => d.amount), 0);
    const ticks = niceTicks(max);
    const top = ticks[2];
    const labels = ticks.map((t) => formatINR(t));
    const left = Math.max(...labels.map((l) => l.length)) * 7.4 + 14;
    const plotW = width - left - PAD.right;
    const plotH = H - PAD.top - PAD.bottom;
    const band = plotW / data.length;
    const barW = Math.max(3, band * 0.66);
    return { max, ticks, top, labels, left, plotW, plotH, band, barW };
  }, [data, width]);

  const { ticks, top, labels, left, plotH, band, barW } = layout;
  const y = (v) => PAD.top + plotH - (v / top) * plotH;
  const xCenter = (i) => left + band * i + band / 2;
  const total = data.reduce((s, d) => s + d.amount, 0);

  const focusDay = (i) => {
    const next = Math.min(data.length - 1, Math.max(0, i));
    setTabStop(next);
    wrapRef.current?.querySelector(`[data-day="${next}"]`)?.focus();
  };
  const onKey = (e, i) => {
    const map = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: data.length - 1 };
    if (e.key in map) { e.preventDefault(); focusDay(map[e.key]); }
  };

  const tickDays = data.map((_, i) => i).filter((i) => (data.length - 1 - i) % 7 === 0 && i > 0);
  const act = active != null ? data[active] : null;
  // keep tooltip inside the wrapper
  const tipLeft = act ? Math.min(Math.max(xCenter(active), 64), width - 64) : 0;
  const tipTop = act ? Math.max(y(act.amount) - 8, 36) : 0;

  return (
    <div className="dash-chart" ref={wrapRef}>
      <svg
        viewBox={`0 0 ${width} ${H}`}
        width="100%"
        height={H}
        role="group"
        aria-label={`Bar chart of confirmed earnings per day for the last ${data.length} days, ${formatINR(total)} in total. Use arrow keys to move between days.`}
        onMouseLeave={() => setActive(null)}
      >
        {ticks.map((t, i) => (
          <g key={t}>
            <line className={i === 0 ? 'dash-chart__axis' : 'dash-chart__grid'} x1={left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="dash-chart__ylab" x={left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">{labels[i]}</text>
          </g>
        ))}
        {tickDays.map((i) => (
          <text key={i} className="dash-chart__xlab" x={xCenter(i)} y={H - 8} textAnchor="middle">{formatDay(data[i].date)}</text>
        ))}
        {data.map((d, i) => {
          const h = d.amount > 0 ? Math.max(MIN_BAR_PX, plotH - (y(d.amount) - PAD.top)) : 0;
          const label = `${formatDay(d.date)}: ${formatINR(d.amount)}`;
          return (
            <g key={d.date}>
              {d.amount > 0 && (
                <rect
                  className={`dash-chart__bar${active === i ? ' is-active' : ''}`}
                  x={xCenter(i) - barW / 2}
                  y={PAD.top + plotH - h}
                  width={barW}
                  height={h}
                  rx="2"
                />
              )}
              {/* full-height hit target = hover + focus stop for every day (zero days included) */}
              <rect
                className="dash-chart__hit"
                data-day={i}
                x={left + band * i}
                y={PAD.top}
                width={band}
                height={plotH}
                tabIndex={tabStop === i ? 0 : -1}
                role="img"
                aria-label={label}
                onMouseEnter={() => setActive(i)}
                onFocus={() => { setActive(i); setTabStop(i); }}
                onBlur={() => setActive((a) => (a === i ? null : a))}
                onKeyDown={(e) => onKey(e, i)}
              />
            </g>
          );
        })}
      </svg>
      {act && (
        <div className="dash-chart__tip" style={{ left: tipLeft, top: tipTop }} aria-hidden="true">
          <strong>{formatINR(act.amount)}</strong>
          <span>{formatDay(act.date)}</span>
        </div>
      )}
      <table className="sr-only">
        <caption>Confirmed earnings per day, last {data.length} days</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Amount</th></tr></thead>
        <tbody>
          {data.map((d) => <tr key={d.date}><th scope="row">{formatDay(d.date)}</th><td>{formatINR(d.amount)}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
