"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatInr } from "@/lib/money";

// The dashboard's trend charts, drawn as plain SVG (no chart library):
//   kind "area":    a line with a faint wash under it - for money over time
//   kind "columns": one thin bar per day or week - for counts
// Each has a hairline grid, a few axis labels, a hover line with a tooltip that follows the pointer, and
// the same readout with the arrow keys. The values are also available as a table next to the chart.
//   data: [{ label: "25 Nov", value: 1200 }]   (label can say a range for a week: "18–24 Nov")
//   money: values are paise and shown as rupees; otherwise they are counts
//   unit: ["sale", "sales"] - the tooltip's word for one and for many
//   empty: text shown over the chart when every value is zero

const HEIGHT = 260;
const PAD = { top: 14, right: 14, bottom: 28, left: 54 };
const INK = "var(--muted-foreground)";
const LINE = "var(--brand-600)";

// A round step for the axis: 1, 2, 2.5, 5 or 10 times a power of ten.
// Counts never use 2.5, so the axis never shows half a student.
function niceStep(raw, min, whole) {
  if (raw <= 0) return min;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p;
  const f = n <= 1 ? 1 : n <= 2 ? 2 : !whole && n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return Math.max(f * p, min);
}

// ₹950, ₹12K, ₹1.5L, ₹2Cr: the short Indian way to write a rupee amount on an axis.
function shortInr(paise) {
  const r = paise / 100;
  const trim = (x) => String(Number(x.toFixed(1)));
  if (r >= 1e7) return `₹${trim(r / 1e7)}Cr`;
  if (r >= 1e5) return `₹${trim(r / 1e5)}L`;
  if (r >= 1e3) return `₹${trim(r / 1e3)}K`;
  return `₹${trim(r)}`;
}

export function TrendChart({ data, kind = "area", money = false, unit = ["item", "items"], empty, ariaLabel }) {
  const box = useRef(null);
  const gradient = useId();
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.floor(entry.contentRect.width))));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const n = data.length;
  const top = Math.max(0, ...data.map((d) => d.value));
  const step = niceStep(top / 4, money ? 100 : 1, !money);
  const max = step * 4;
  const ticks = [];
  for (let v = 0; v <= max + 1e-9; v += step) ticks.push(v);

  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const band = n > 0 ? innerW / n : innerW;
  const xAt = (i) => (kind === "columns" ? PAD.left + band * (i + 0.5) : PAD.left + (n > 1 ? (innerW * i) / (n - 1) : innerW / 2));
  const yAt = (v) => PAD.top + innerH - (v / max) * innerH;
  const format = (v) => (money ? formatInr(v) : `${v.toLocaleString("en-IN")} ${v === 1 ? unit[0] : unit[1]}`);
  const axis = (v) => (money ? shortInr(v) : v.toLocaleString("en-IN"));

  // A few evenly spaced labels along the bottom, as many as fit.
  const wanted = Math.max(2, Math.min(n, Math.floor(innerW / 84)));
  const labelAt = new Set(n <= 1 ? [0] : Array.from({ length: wanted }, (_, i) => Math.round((i * (n - 1)) / (wanted - 1))));

  function move(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const i = kind === "columns" ? Math.floor((x - PAD.left) / band) : Math.round(((x - PAD.left) / innerW) * (n - 1));
    setActive(Math.min(n - 1, Math.max(0, i)));
  }
  function keys(e) {
    if (e.key === "ArrowLeft") setActive((i) => Math.max(0, (i ?? n) - 1));
    else if (e.key === "ArrowRight") setActive((i) => Math.min(n - 1, (i ?? -1) + 1));
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  }

  const points = data.map((d, i) => [xAt(i), yAt(d.value)]);
  const smooth = kind === "area" && n > 2;
  const line = points
    .map(([x, y], i) => {
      if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
      if (!smooth) return `L${x.toFixed(1)} ${y.toFixed(1)}`;
      const [px, py] = points[i - 1];
      const mid = ((px + x) / 2).toFixed(1);
      return `C${mid} ${py.toFixed(1)} ${mid} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const area = n > 0 ? `${line} L${points[n - 1][0].toFixed(1)} ${yAt(0)} L${points[0][0].toFixed(1)} ${yAt(0)} Z` : "";
  const barW = Math.max(2, Math.min(24, band - 2));
  const isEmpty = top === 0;
  const hit = active != null ? data[active] : null;
  const hitX = active != null ? xAt(active) : 0;

  return (
    <div ref={box} className="relative" onPointerLeave={() => setActive(null)}>
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        onPointerMove={move}
        onKeyDown={keys}
        onFocus={() => setActive((i) => i ?? n - 1)}
        onBlur={() => setActive(null)}
        className="block touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
      >
        {/* grid and the numbers down the side */}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={width - PAD.right} y1={yAt(v)} y2={yAt(v)} stroke="var(--border)" strokeWidth="1" strokeDasharray={v === 0 ? undefined : "3 5"} />
            <text x={PAD.left - 10} y={yAt(v) + 4} textAnchor="end" fontSize="11" fill={INK}>
              {axis(v)}
            </text>
          </g>
        ))}

        {kind === "area" && n > 0 && (
          <>
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={LINE} stopOpacity="0.28" />
                <stop offset="100%" stopColor={LINE} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${gradient})`} />
            <path d={line} fill="none" stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          </>
        )}

        {kind === "columns" &&
          data.map((d, i) => {
            const h = (d.value / max) * innerH;
            if (h <= 0) return null;
            const r = Math.min(4, barW / 2, h);
            const x = xAt(i) - barW / 2;
            const y = yAt(d.value);
            return (
              <path
                key={i}
                d={`M${x} ${y + h} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + barW - r} Q${x + barW} ${y} ${x + barW} ${y + r} V${y + h} Z`}
                fill={LINE}
                opacity={active != null && active !== i ? 0.55 : 1}
              />
            );
          })}

        {/* the labels along the bottom */}
        {data.map((d, i) =>
          labelAt.has(i) ? (
            <text key={i} x={xAt(i)} y={HEIGHT - 8} textAnchor={i === 0 && n > 1 ? "start" : i === n - 1 && n > 1 ? "end" : "middle"} fontSize="11" fill={INK}>
              {d.label}
            </text>
          ) : null
        )}

        {/* the line you hover along, with a dot on the point */}
        {hit && kind === "area" && (
          <>
            <line x1={hitX} x2={hitX} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--muted-foreground)" strokeOpacity="0.5" strokeWidth="1" />
            <circle cx={hitX} cy={yAt(hit.value)} r="9" fill={LINE} fillOpacity="0.18" />
            <circle cx={hitX} cy={yAt(hit.value)} r="5" fill={LINE} stroke="var(--card)" strokeWidth="2.5" />
          </>
        )}
        {/* the last point, marked */}
        {!hit && kind === "area" && n > 0 && !isEmpty && <circle cx={points[n - 1][0]} cy={points[n - 1][1]} r="4" fill={LINE} stroke="var(--card)" strokeWidth="2" />}
      </svg>

      {isEmpty && empty && (
        <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 px-8 text-center text-sm text-muted-foreground">{empty}</p>
      )}

      {hit && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 w-max max-w-[14rem] rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-lg"
          style={{ top: 6, left: hitX > width * 0.6 ? undefined : hitX + 12, right: hitX > width * 0.6 ? width - hitX + 12 : undefined }}
        >
          <p className="text-muted-foreground">{hit.range ?? hit.label}</p>
          <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-foreground">
            <span aria-hidden className="inline-block h-0.5 w-3 rounded-full" style={{ background: LINE }} />
            {format(hit.value)}
          </p>
        </div>
      )}
    </div>
  );
}
