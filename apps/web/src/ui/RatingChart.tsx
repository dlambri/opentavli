import type { RatingHistory } from '@opentavli/protocol';
import { use, useLayoutEffect, useRef, useState } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { chartScale } from './chart.ts';
import { formatDate } from './texts.ts';

const HEIGHT = 192;
const MARGIN = { left: 40, right: 12, top: 30, bottom: 24 };

/** The rating after each rated match, evenly spaced. Needs at least two points. */
export function RatingChart({ points }: { points: RatingHistory['points'] }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setWidth(element.clientWidth);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const { min, max, ticks } = chartScale(points.map(({ value }) => value));
  const right = Math.max(MARGIN.left + 1, width - MARGIN.right);
  const bottom = HEIGHT - MARGIN.bottom;
  const last = points.length - 1;
  const x = (i: number) => MARGIN.left + (i / last) * (right - MARGIN.left);
  const y = (value: number) => bottom - ((value - min) / (max - min)) * (bottom - MARGIN.top);
  const shown = points[active ?? last];
  const first = points[0];
  const end = points[last];
  if (!first || !end || !shown) return null;
  const at = active ?? last;

  return (
    <div
      ref={box}
      className="chart"
      onPointerMove={({ clientX, currentTarget }) => {
        const offset = clientX - currentTarget.getBoundingClientRect().left - MARGIN.left;
        const nearest = Math.round((offset / (right - MARGIN.left)) * last);
        setActive(Math.min(last, Math.max(0, nearest)));
      }}
      onPointerLeave={() => {
        setActive(null);
      }}
    >
      {width > 0 && (
        <>
          <svg role="img" aria-label={t.ratingChart(first.value, end.value, points.length)}>
            {ticks.map((tick) => (
              <g key={tick}>
                <line className="grid" x1={MARGIN.left} x2={right} y1={y(tick)} y2={y(tick)} />
                <text x={MARGIN.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle">
                  {tick}
                </text>
              </g>
            ))}
            <text x={MARGIN.left} y={HEIGHT - 6}>
              {formatDate(locale, first.at)}
            </text>
            <text x={right} y={HEIGHT - 6} textAnchor="end">
              {formatDate(locale, end.at)}
            </text>
            {active !== null && (
              <line className="cursor" x1={x(at)} x2={x(at)} y1={MARGIN.top} y2={bottom} />
            )}
            <polyline
              className="line"
              points={points.map(({ value }, i) => `${x(i)},${y(value)}`).join(' ')}
            />
            <circle cx={x(at)} cy={y(shown.value)} r={5} />
          </svg>
          <output
            aria-hidden="true"
            style={x(at) < width / 2 ? { left: x(at) } : { right: width - x(at) }}
          >
            <strong>{shown.value}</strong> {active !== null && formatDate(locale, shown.at)}
          </output>
        </>
      )}
    </div>
  );
}
