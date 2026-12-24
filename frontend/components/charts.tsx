"use client";

import { useState } from "react";

/** Rounds up to 1, 2 or 5 times a power of ten, split into even steps. */
function niceScale(max: number) {
  const rough = Math.max(max, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

/** Single-series column chart with a tooltip on hover, focus and touch. */
export function Columns({
  label,
  data,
  formatTick,
  formatValue,
  loading,
}: {
  label: string;
  data: Array<{ key: string; label: string; detail: string; value: number }>;
  formatTick: (value: number) => string;
  formatValue: (value: number) => string;
  loading?: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);
  const ticks = niceScale(Math.max(...data.map((point) => point.value)));
  const top = ticks[ticks.length - 1];
  // Label as many columns as fit without touching: about 4 on a phone, 8 on a wider screen.
  const every = Math.ceil(data.length / 8);
  const everyOnPhone = Math.ceil(data.length / 4);
  const point = active === null ? null : data[active];

  return (
    <figure className={`transition-opacity ${loading ? "opacity-50" : ""}`} aria-label={label}>
      <div className="relative ml-14 h-52" onPointerLeave={() => setActive(null)}>
        {ticks.map((tick) => (
          <div key={tick} className="absolute inset-x-0 h-px bg-line" style={{ bottom: `${(tick / top) * 100}%` }}>
            <span className="absolute right-full mr-2 -translate-y-1/2 text-sm whitespace-nowrap text-muted tabular-nums">{formatTick(tick)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end">
          {data.map((column, index) => (
            <button
              key={column.key}
              type="button"
              aria-label={`${column.detail}: ${formatValue(column.value)}`}
              onPointerEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              className="flex h-full min-w-0 flex-1 cursor-default! items-end justify-center px-px"
            >
              <span
                className={`block w-full max-w-6 rounded-t-sm ${active === index ? "bg-brand" : "bg-brand-mid"}`}
                style={{ height: `${(column.value / top) * 100}%`, minHeight: column.value ? 2 : 0 }}
              />
            </button>
          ))}
        </div>
        {point && active !== null && (
          <p
            role="presentation"
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md bg-ink px-3 py-1.5 whitespace-nowrap text-white shadow-lg"
            style={{
              left: `clamp(3rem, ${((active + 0.5) / data.length) * 100}%, calc(100% - 3rem))`,
              bottom: `calc(${Math.min((point.value / top) * 100, 78)}% + 8px)`,
            }}
          >
            <strong className="block leading-tight">{formatValue(point.value)}</strong>
            <span className="text-sm text-white/75">{point.detail}</span>
          </p>
        )}
      </div>
      <div className="mt-1.5 ml-14 flex" aria-hidden>
        {data.map((column, index) => (
          <span key={column.key} className="relative h-5 min-w-0 flex-1">
            {(index % every === 0 || index % everyOnPhone === 0) && (
              <span className={`${index % everyOnPhone ? "max-sm:hidden" : index % every ? "sm:hidden" : ""} absolute left-1/2 -translate-x-1/2 text-sm whitespace-nowrap text-muted`}>{column.label}</span>
            )}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** One whole split into named parts. */
export function ShareBar({ parts }: { parts: Array<{ name: string; value: number; display: string; color: string }> }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return (
    <div>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {parts.map((part) => (
          <span key={part.name} style={{ width: `${(part.value / total) * 100}%`, background: part.color }} />
        ))}
      </div>
      <ul className="mt-4 space-y-2 text-lg">
        {parts.map((part) => (
          <li key={part.name} className="flex items-center gap-2.5">
            <span className="size-3 rounded-sm" style={{ background: part.color }} aria-hidden />
            <span className="flex-1">{part.name}</span>
            <span className="text-muted">{Math.round((part.value / total) * 100)}%</span>
            <strong className="min-w-24 text-right">{part.display}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
