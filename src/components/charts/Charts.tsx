import React, { useMemo, useState } from 'react';
import { formatCompactTick } from '../../utils/calculations';

const GRID_STROKE = 'rgba(111,100,128,0.14)';

export function VerticalBarChart({
  labels,
  values,
  height = 190,
  color = '#7b5ea7',
  suffix = '',
}: {
  labels: string[];
  values: number[];
  height?: number;
  color?: string;
  suffix?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...values);
  const w = 520;
  const h = height;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const count = Math.max(1, labels.length);
  const slotW = innerW / count;
  const barW = Math.min(44, slotW * 0.62);

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative select-none" style={{ height }}>
      <svg viewBox={`0 0 ${w} ${h}`} className="size-full overflow-visible">
        {ticks.map((t) => {
          const y = padT + innerH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={GRID_STROKE} strokeWidth={1} />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-mist text-[10px] tabular-nums"
              >
                {formatCompactTick(maxVal * t)}
              </text>
            </g>
          );
        })}

        {labels.map((label, idx) => {
          const val = values[idx] ?? 0;
          const barH = Math.max(val > 0 ? 4 : 0, (val / maxVal) * innerH);
          const x = padL + slotW * idx + (slotW - barW) / 2;
          const y = padT + innerH - barH;
          const isLast = idx === labels.length - 1;
          const isHovered = hoverIdx === idx;
          const fill = isHovered ? '#563d78' : isLast ? color : `${color}99`;

          return (
            <g
              key={`${label}-${idx}`}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={padL + slotW * idx}
                y={padT}
                width={slotW}
                height={innerH}
                fill="transparent"
              />
              <path
                d={`
                  M ${x},${y + Math.min(8, barH)}
                  Q ${x},${y} ${x + Math.min(8, barW / 2)},${y}
                  L ${x + barW - Math.min(8, barW / 2)},${y}
                  Q ${x + barW},${y} ${x + barW},${y + Math.min(8, barH)}
                  L ${x + barW},${padT + innerH}
                  L ${x},${padT + innerH}
                  Z
                `}
                fill={fill}
                className="transition-colors duration-200"
              />
              <text
                x={x + barW / 2}
                y={h - 8}
                textAnchor="middle"
                className="fill-mist text-[10px]"
              >
                {label.length > 10 ? `${label.slice(0, 9)}…` : label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && labels[hoverIdx] !== undefined && (
        <div
          className="pointer-events-none absolute top-2 z-10 max-w-[calc(100%-1rem)] rounded-xl bg-ink px-3 py-2 text-[0.72rem] shadow-lg"
          style={{
            left: `${Math.min(88, Math.max(12, ((hoverIdx + 0.5) / count) * 100))}%`,
            transform: hoverIdx >= count / 2 ? 'translateX(-85%)' : 'translateX(-15%)',
          }}
        >
          <p className="font-semibold text-shell">{labels[hoverIdx]}</p>
          <p className="text-lilac-soft tabular-nums">
            {Math.round(values[hoverIdx] ?? 0).toLocaleString('en-US')}
            {suffix}
          </p>
        </div>
      )}
    </div>
  );
}

interface LineSeries {
  name: string;
  values: number[];
  color: string;
  fill?: boolean;
  dashed?: boolean;
}

export function LineAreaChart({
  labels,
  series,
  height = 200,
}: {
  labels: string[];
  series: LineSeries[];
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 540;
  const h = height;
  const padL = 46;
  const padR = 16;
  const padT = series.length > 1 ? 26 : 14;
  const padB = 28;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const maxVal = useMemo(() => {
    const all = series.flatMap((s) => s.values);
    return Math.max(1, ...all);
  }, [series]);

  const count = Math.max(1, labels.length);
  const getX = (idx: number) =>
    count === 1 ? padL + innerW / 2 : padL + (idx / (count - 1)) * innerW;
  const getY = (val: number) => padT + innerH - (val / maxVal) * innerH;

  const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative select-none" style={{ height }}>
      {series.length > 1 && (
        <div className="mb-1 flex flex-wrap items-center justify-center gap-4 text-[0.7rem] text-mist">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}

      <svg viewBox={`0 0 ${w} ${h}`} className="size-full overflow-visible">
        <defs>
          {series.map((s, idx) => (
            <linearGradient key={s.name} id={`line-grad-${idx}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.34" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {ticks.map((t) => {
          const y = padT + innerH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={GRID_STROKE} strokeWidth={1} />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-mist text-[10px] tabular-nums"
              >
                {formatCompactTick(maxVal * t)}
              </text>
            </g>
          );
        })}

        {series.map((s, idx) => {
          const pts = labels.map((_, i) => ({ x: getX(i), y: getY(s.values[i] ?? 0) }));
          const linePath = buildSmoothPath(pts);
          const areaPath =
            pts.length > 0
              ? `${linePath} L ${pts[pts.length - 1].x} ${padT + innerH} L ${pts[0].x} ${padT + innerH} Z`
              : '';

          return (
            <g key={s.name}>
              {s.fill && pts.length > 1 && (
                <path d={areaPath} fill={`url(#line-grad-${idx})`} />
              )}
              <path
                d={linePath}
                fill="none"
                stroke={s.color}
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeDasharray={s.dashed ? '5 4' : undefined}
              />
              {hoverIdx !== null && pts[hoverIdx] && (
                <circle
                  cx={pts[hoverIdx].x}
                  cy={pts[hoverIdx].y}
                  r={4.5}
                  fill={s.color}
                  stroke="#fbf6ef"
                  strokeWidth={2}
                />
              )}
            </g>
          );
        })}

        {hoverIdx !== null && (
          <line
            x1={getX(hoverIdx)}
            x2={getX(hoverIdx)}
            y1={padT}
            y2={padT + innerH}
            stroke="rgba(123,94,167,0.35)"
            strokeDasharray="3 3"
          />
        )}

        {labels.map((label, idx) => {
          const colW = innerW / count;
          return (
            <g
              key={`${label}-${idx}`}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={getX(idx) - colW / 2}
                y={padT}
                width={colW}
                height={innerH}
                fill="transparent"
              />
              <text x={getX(idx)} y={h - 6} textAnchor="middle" className="fill-mist text-[10px]">
                {label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && labels[hoverIdx] !== undefined && (
        <div
          className="pointer-events-none absolute top-4 z-10 max-w-[calc(100%-1rem)] rounded-xl bg-ink px-3 py-2 text-[0.72rem] shadow-lg"
          style={{
            left: `${Math.min(88, Math.max(12, (hoverIdx / Math.max(1, count - 1)) * 100))}%`,
            transform: hoverIdx >= count / 2 ? 'translateX(-85%)' : 'translateX(-15%)',
          }}
        >
          <p className="mb-1 font-semibold text-shell">{labels[hoverIdx]}</p>
          {series.map((s) => (
            <p key={s.name} className="flex items-center gap-1.5 text-lilac-soft tabular-nums">
              <span className="size-2 rounded-full" style={{ background: s.color }} />
              {s.name}: {Math.round(s.values[hoverIdx] ?? 0).toLocaleString('en-US')}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function DonutChart({
  labels,
  values,
  colors,
  height = 210,
  center,
}: {
  labels: string[];
  values: number[];
  colors: string[];
  height?: number;
  center?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const total = Math.max(
    1,
    values.reduce((sum, v) => sum + v, 0),
  );
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const segments = labels.map((label, idx) => {
    const val = values[idx] ?? 0;
    const length = (val / total) * circumference;
    const seg = {
      label,
      val,
      color: colors[idx % colors.length],
      length,
      offset,
    };
    offset += length;
    return seg;
  });

  const ringSize = Math.min(150, height - 48);

  return (
    <div className="flex flex-col items-center justify-between gap-3" style={{ minHeight: height }}>
      <div className="relative" style={{ width: ringSize, height: ringSize }}>
        <svg viewBox="0 0 140 140" className="size-full -rotate-90 overflow-visible">
          {segments.map((seg, idx) => {
            const isHovered = hoverIdx === idx;
            return (
              <circle
                key={seg.label}
                cx={70}
                cy={70}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHovered ? 24 : 20}
                strokeDasharray={`${Math.max(0, seg.length - 2.5)} ${circumference}`}
                strokeDashoffset={-seg.offset}
                className="cursor-pointer transition-all duration-200"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            );
          })}
        </svg>

        {center && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div className="font-display text-lg text-plum">
              {hoverIdx !== null && segments[hoverIdx]
                ? `${segments[hoverIdx].val}`
                : center}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[0.72rem] text-mist">
        {segments.map((seg, idx) => (
          <button
            key={seg.label}
            type="button"
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
            className="inline-flex cursor-pointer items-center gap-1.5 transition hover:text-plum"
          >
            <span className="size-2 rounded-full" style={{ background: seg.color }} />
            <span>{seg.label}</span>
            <span className="tabular-nums text-plum/80">({seg.val})</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBarChart({
  labels,
  values,
  height = 220,
  color = '#7b5ea7',
}: {
  labels: string[];
  values: number[];
  height?: number;
  color?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...values);

  return (
    <div className="flex flex-col justify-center gap-2.5" style={{ minHeight: height }}>
      {labels.map((label, idx) => {
        const val = values[idx] ?? 0;
        const pct = Math.max(val > 0 ? 4 : 0, Math.round((val / maxVal) * 100));
        const isHovered = hoverIdx === idx;
        return (
          <div
            key={`${label}-${idx}`}
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
            className="group grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-[0.75rem]"
          >
            <span className="truncate font-medium text-mist group-hover:text-plum">{label}</span>
            <div className="h-5 w-full overflow-hidden rounded-lg bg-shell/80">
              <div
                className="h-full rounded-lg transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  background: isHovered ? '#563d78' : color,
                }}
              />
            </div>
            <span className="min-w-14 text-left font-semibold text-plum tabular-nums">
              {formatCompactTick(val)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
