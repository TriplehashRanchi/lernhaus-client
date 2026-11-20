import { useId } from "react";
import { Great_Vibes, Lobster, Oswald } from "next/font/google";
import { DEFAULT_DESIGN, isDesign, titleLines } from "@/lib/certificate-text";

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "inherit";
// A handwriting font for the name on the Gold design. Loaded with next/font, so it is served from
// this site and also works in the printed PDF.
const greatVibes = Great_Vibes({ subsets: ["latin"], weight: "400" });
const SCRIPT = greatVibes.style.fontFamily;
// Midnight: a tall condensed heading and a bold script for the name.
const oswald = Oswald({ subsets: ["latin"], weight: "700" });
const lobster = Lobster({ subsets: ["latin"], weight: "400" });
const CONDENSED = oswald.style.fontFamily;
const BOLD_SCRIPT = lobster.style.fontFamily;

// How each design looks. The text and the footer are the same in every design; what changes is the
// colours, the fonts, the border and the decoration around the edges.
//   frame:   notched | thin | none
//   layout:  (omitted) the standard layout, "badge" (Mint: white and gold, medal at the bottom) or "seal"
//            (Gold: ribbon and seal on the left) or "ribbon" (Midnight: marble, chain border, banner)
//   deco:    threads | band | none
//   laurels: leaf colours, or null for no laurels beside the title
const THEMES = {
  violet: {
    bg: "linear-gradient(135deg,#ffffff 0%,#f5f3ff 55%,#ede9fe 100%)",
    ink: "#0f0a2e", muted: "#475569", accent: "#5b21d6", soft: "#c4b5fd", line: "#94a3b8",
    display: SERIF, courseFont: SANS, frame: "notched", deco: "threads", threads: "#7c3aed",
    laurels: { from: "#8b5cf6", to: "#c4b5fd", stem: "#a78bfa" },
  },
  midnight: {
    bg: "#f3f4f6",
    ink: "#111111", muted: "#4b5563", accent: "#b38b2d", soft: "#e7cf86", line: "#9ca3af",
    display: SANS, courseFont: SANS, frame: "none", deco: "none", layout: "ribbon",
    laurels: null,
  },
  gold: {
    bg: "linear-gradient(160deg,#fbf8ef 0%,#f4efe0 100%)",
    ink: "#1a1a1a", muted: "#3f3a30", accent: "#8a6416", soft: "#e8cf8a", line: "#1a1a1a",
    display: SERIF, courseFont: SERIF, frame: "none", deco: "none", layout: "seal",
    laurels: null,
  },
  modern: {
    bg: "#ffffff",
    ink: "#0f172a", muted: "#475569", accent: "#1d4ed8", soft: "#bfdbfe", line: "#94a3b8",
    display: SANS, courseFont: SANS, frame: "none", deco: "band", band: ["#1e3a8a", "#2563eb", "#f59e0b", "#fbbf24"],
    laurels: null, padRight: 15,
  },
  mint: {
    bg: "#ffffff",
    ink: "#1f2d28", muted: "#4a5a54", accent: "#0f8a6c", soft: "#8ddcc0", line: "#1f9e7c",
    display: SERIF, courseFont: SERIF, frame: "none", deco: "none", layout: "badge",
    laurels: null,
    medal: { light: "#c9f5e4", mid: "#14a37f", shine: "#7fe0bf", tail: "#6fd3b0", edge: "#2fae8a", dark: "#0b6e55" },
  },
};

// Border with the inverted (notched) corners, drawn as a path so it scales with the sheet.
// Sheet is 297 x 210 units.
function framePath(i, r) {
  const W = 297;
  const H = 210;
  return `M${i + r},${i} H${W - i - r} A${r},${r} 0 0 0 ${W - i},${i + r} V${H - i - r} A${r},${r} 0 0 0 ${W - i - r},${H - i} H${i + r} A${r},${r} 0 0 0 ${i},${H - i - r} V${i + r} A${r},${r} 0 0 0 ${i + r},${i} Z`;
}

function Frame({ theme: t }) {
  const svg = (children) => (
    <svg viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
      {children}
    </svg>
  );
  if (t.frame === "notched") {
    return svg(
      <>
        <path d={framePath(9, 6)} fill="none" stroke={t.accent} strokeWidth="0.9" />
        <path d={framePath(12.5, 4)} fill="none" stroke={t.accent} strokeWidth="0.35" />
      </>
    );
  }
  if (t.frame === "thin") {
    return svg(<rect x="5" y="5" width="287" height="200" rx="7" fill="none" stroke={t.accent} strokeWidth="0.55" />);
  }
  return null;
}

// Point and direction on the laurel stem (a cubic curve), used to place the leaves. The stem
// bulges outwards like a "(" and ends in a tip near the top.
const STEM = [[24, 39], [6, 32], [2, 14], [17, 1.5]];
function stemAt(t) {
  const [p0, p1, p2, p3] = STEM;
  const m = 1 - t;
  const x = m ** 3 * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t ** 3 * p3[0];
  const y = m ** 3 * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t ** 3 * p3[1];
  const dx = 3 * m * m * (p1[0] - p0[0]) + 6 * m * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
  const dy = 3 * m * m * (p1[1] - p0[1]) + 6 * m * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}
// Pairs of pointed leaves, biggest at the bottom and smaller towards the tip.
const LEAVES = Array.from({ length: 9 }, (_, i) => {
  const t = 0.1 + (i / 8) * 0.8;
  return { ...stemAt(t), size: 1.15 - t * 0.55 };
});
const LEAF = "M0,0 C1.6,-2.3 5.2,-2.3 7.4,0 C5.2,2.3 1.6,2.3 0,0 Z";

// A laurel branch; `flip` mirrors it for the right-hand side.
function Laurel({ flip, colors, uid }) {
  const id = `${uid}-laurel`;
  return (
    <svg viewBox="0 0 30 40" aria-hidden style={{ width: "100%", height: "100%", transform: flip ? "scaleX(-1)" : undefined, overflow: "visible" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={colors.from} />
          <stop offset="1" stopColor={colors.to} />
        </linearGradient>
      </defs>
      <path d={`M${STEM[0]} C${STEM[1]} ${STEM[2]} ${STEM[3]}`} fill="none" stroke={colors.stem} strokeWidth="0.45" strokeLinecap="round" />
      {LEAVES.map((l, i) => (
        <g key={i} transform={`translate(${l.x} ${l.y}) scale(${l.size})`}>
          <path d={LEAF} transform={`rotate(${l.angle - 50})`} fill={`url(#${id})`} />
          <path d={LEAF} transform={`rotate(${l.angle + 50})`} fill={`url(#${id})`} opacity="0.8" />
        </g>
      ))}
      <path d={LEAF} transform={`translate(${STEM[3][0]} ${STEM[3][1]}) rotate(${stemAt(1).angle}) scale(0.9)`} fill={`url(#${id})`} />
    </svg>
  );
}

// Fine flowing lines, like silk threads: each line is a blend between two curves, so together
// they fan out and twist. Drawn very faintly behind the text.
function blend(a, b, t) {
  return a.map((p, i) => [p[0] + (b[0 + i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
}
// Each guide is an S-shaped curve of two joined pieces: start, two handles, the waist, then a
// handle and the end. Blending from one guide to the other gives a fan of threads that gathers at
// the waist and opens again, like a sheet of silk with a fold in it.
function threads(a, b, count) {
  return Array.from({ length: count }, (_, k) => {
    const [p0, p1, p2, p3, p4, p5] = blend(a, b, k / (count - 1));
    return `M${p0} C${p1} ${p2} ${p3} S${p4} ${p5}`;
  });
}
// Top-left: spread down the left edge, gathered near the corner, spread again along the top edge.
const TOP_LEFT = threads(
  [[0, 70], [12, 66], [22, 52], [33, 41], [60, 18], [100, 3]],
  [[0, 12], [8, 30], [24, 44], [30, 38], [34, 12], [30, 3]],
  26
);
// Bottom right: spread down the right edge, waving down and to the left, and running off the
// bottom edge (the mirror of the top-left one).
const LOWER_RIGHT = threads(
  [[297, 114], [282, 118], [270, 140], [256, 154], [226, 186], [196, 208]],
  [[297, 172], [286, 160], [268, 170], [258, 174], [252, 196], [256, 208]],
  26
);

// The decoration behind the text, different for each design.
function Deco({ theme: t, uid }) {
  const svg = (children) => (
    <svg viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
      {children}
    </svg>
  );
  if (t.deco === "threads") {
    const a = `${uid}-ta`;
    const b = `${uid}-tb`;
    const clip = `${uid}-clip`;
    return svg(
      <>
        <defs>
          <clipPath id={clip}>
            <path d={framePath(13, 4)} />
          </clipPath>
          <linearGradient id={a} gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="110" y2="0">
            <stop offset="0" stopColor={t.threads} stopOpacity="0.34" />
            <stop offset="1" stopColor={t.threads} stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id={b} gradientUnits="userSpaceOnUse" x1="297" y1="140" x2="220" y2="206">
            <stop offset="0" stopColor={t.threads} stopOpacity="0.34" />
            <stop offset="1" stopColor={t.threads} stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${clip})`} fill="none" strokeWidth="0.16">
          <g stroke={`url(#${a})`}>
            {TOP_LEFT.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <g stroke={`url(#${b})`}>
            {LOWER_RIGHT.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
        </g>
      </>
    );
  }
  if (t.deco === "band") {
    // A column of chevrons down the right edge.
    const rows = Array.from({ length: 8 }, (_, k) => k);
    return svg(
      <>
        {rows.map((k) => {
          const y = k * 28 - 14;
          const colour = t.band[k % t.band.length];
          return <polygon key={k} points={`297,${y} 276,${y + 14} 297,${y + 28} 297,${y + 36} 268,${y + 14} 297,${y - 8}`} fill={colour} opacity={k % 2 ? 0.92 : 1} />;
        })}
      </>
    );
  }
  return null;
}

// ---- Mint design: white, a thin green double border with a grey band inside, a medal at the bottom ----

function ClassicFrame({ color }) {
  return (
    <svg viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
      <rect x="13" y="13" width="271" height="184" fill="none" stroke={color} strokeWidth="0.45" />
      <rect x="14.4" y="14.4" width="268.2" height="181.2" fill="none" stroke={color} strokeWidth="0.8" />
      <rect x="16.6" y="16.6" width="263.8" height="176.8" fill="none" stroke="#e7e7e7" strokeWidth="2" />
    </svg>
  );
}

// The medal colours: gold by default; a design can pass its own.
const MEDAL_GOLD = { light: "#f8e7a1", mid: "#d4a72c", shine: "#f3d878", tail: "#e9c660", edge: "#d6b04a", dark: "#9a7416" };

// A medal with two ribbon tails.
function Medal({ uid, metal = MEDAL_GOLD }) {
  const ring = `${uid}-ring`;
  const gold = `${uid}-gold`;
  const tail = `${uid}-tail`;
  return (
    <svg viewBox="0 0 40 54" aria-hidden style={{ width: "100%", height: "100%" }}>
      <defs>
        <linearGradient id={ring} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9dde3" />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.light} />
          <stop offset="0.5" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.shine} />
        </linearGradient>
        <linearGradient id={tail} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor={metal.tail} />
        </linearGradient>
      </defs>
      <polygon points="11,30 22,36 15,53 11,46 4,49" fill={`url(#${tail})`} stroke={metal.edge} strokeWidth="0.3" />
      <polygon points="29,30 18,36 25,53 29,46 36,49" fill={`url(#${tail})`} stroke={metal.edge} strokeWidth="0.3" />
      <circle cx="20" cy="20" r="19" fill={`url(#${ring})`} stroke="#cfd4da" strokeWidth="0.4" />
      <circle cx="20" cy="20" r="14" fill={`url(#${gold})`} stroke={metal.dark} strokeWidth="0.6" />
      <path d="M9,16 A12,12 0 0 1 22,8" fill="none" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

// A thin line that fades out at both ends, in the design's colours.
const fadeLine = (t) => `linear-gradient(90deg, transparent 0%, ${t.line} 20%, ${t.soft} 50%, ${t.line} 80%, transparent 100%)`;

// The Mint layout: a large spaced-out title, the name over a gold line, and at the bottom a signature on
// each side with the medal between them. The wording is the same as in every other design; the date
// and the ID sit in the small line at the very bottom (or beside a single signature).
function BadgeSheet({ t, uid, u, className, title, body, logoUrl, signatures, studentName, courseTitle, creatorName, date, code, showId }) {
  const lines = titleLines(title);
  const sigs = (Array.isArray(signatures) ? signatures : []).slice(0, 2);
  const spaced = { textTransform: "uppercase", letterSpacing: "0.22em" };

  const column = (top, label, sub, key) => (
    <div key={key} style={{ width: u(20), textAlign: "center" }}>
      <div style={{ height: u(5), display: "flex", alignItems: "flex-end", justifyContent: "center" }}>{top}</div>
      <div style={{ height: u(0.15), background: fadeLine(t), marginTop: u(0.6) }} />
      <p style={{ ...spaced, marginTop: u(1.4), fontSize: u(1.25), color: t.ink }}>{label}</p>
      {sub ? <p style={{ marginTop: u(0.3), fontSize: u(1.25), letterSpacing: "0.22em", color: t.muted }}>{sub}</p> : null}
    </div>
  );
  const sigColumn = (s, i) =>
    column(
      s.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.imageUrl} alt="" style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
      ) : null,
      s.label || creatorName,
      null,
      `s${i}`
    );
  const dateColumn = column(<p style={{ fontSize: u(1.8), color: t.ink }}>{date}</p>, "Date", null, "date");

  // Two signatures fill both sides; with one, the date takes the right side; with none, the date goes left.
  const left = sigs[0] ? sigColumn(sigs[0], 0) : dateColumn;
  const right = sigs[1] ? sigColumn(sigs[1], 1) : sigs[0] ? dateColumn : <div style={{ width: u(20) }} />;
  const bottom = [sigs.length === 2 ? date : null, showId && code ? `${code} · Verify at /certificates/${code}` : null].filter(Boolean).join(" · ");

  return (
    <div className={`certificate-sheet ${className}`} style={{ containerType: "inline-size", aspectRatio: "297 / 210", width: "100%" }}>
      <div className="relative h-full w-full overflow-hidden" style={{ "--cu": "1cqw", background: t.bg, color: t.ink }}>
        <ClassicFrame color={t.line} />

        <div className="relative flex h-full flex-col items-center text-center" style={{ padding: `${u(7.5)} ${u(12)} ${u(7)}` }}>
          <div style={{ height: u(3.6), display: "flex", alignItems: "center" }}>
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" style={{ maxHeight: "100%", maxWidth: u(20), objectFit: "contain" }} />
            ) : (
              <span style={{ ...spaced, fontSize: u(1.3), fontWeight: 600, color: t.accent }}>{creatorName}</span>
            )}
          </div>

          <h2 style={{ marginTop: u(1.6), lineHeight: 1.05, color: t.ink, textTransform: "uppercase" }}>
            {lines.map((l, i) =>
              i === 0 ? (
                <span key={i} className="block" style={{ fontFamily: SERIF, fontWeight: 400, fontSize: u(5.6), letterSpacing: "0.16em" }}>
                  {l}
                </span>
              ) : (
                <span key={i} className="block" style={{ fontWeight: 700, fontSize: u(1.5), letterSpacing: "0.55em", marginTop: u(1.4) }}>
                  {l}
                </span>
              )
            )}
          </h2>

          <p style={{ marginTop: u(3), fontSize: u(1.6), color: t.ink }}>This certificate is presented to</p>
          <p className="max-w-full break-words" style={{ marginTop: u(2), fontFamily: SERIF, fontWeight: 400, fontSize: u(5), lineHeight: 1.1, color: t.ink }}>
            {studentName}
          </p>
          <div style={{ width: u(46), height: u(0.15), background: fadeLine(t), marginTop: u(1) }} />

          <p style={{ marginTop: u(2), fontSize: u(1.6), color: t.muted }}>for completing</p>
          <p className="max-w-full break-words" style={{ marginTop: u(0.5), fontFamily: SERIF, fontWeight: 700, fontSize: u(2.8), lineHeight: 1.2, color: t.ink }}>
            {courseTitle}
          </p>
          <p style={{ marginTop: u(1), fontSize: u(1.6), lineHeight: 1.5, color: t.muted, maxWidth: u(64) }}>{body}</p>

          <div className="mt-auto flex w-full items-center justify-center" style={{ gap: u(9) }}>
            {left}
            <div style={{ width: u(10), height: u(13.5) }}>
              <Medal uid={`${uid}m`} metal={t.medal} />
            </div>
            {right}
          </div>
          {bottom ? <p style={{ marginTop: u(0.8), fontSize: u(1.1), letterSpacing: "0.12em", color: t.muted }}>{bottom}</p> : null}
        </div>
      </div>
    </div>
  );
}

// ---- Midnight design: light marble, a gold chain border, a ribbon banner under a bold title ----

// Two waves half a turn apart along one edge: together they look like a chain of loops. The loop
// size is adjusted so each edge holds a whole number of loops; then both strands end exactly 1.5
// either side of the edge line, where the rounded corner pieces pick them up.
function chainPaths(x0, y0, x1, y1, target = 5.4, amp = 1.5) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const period = len / Math.max(1, Math.round(len / target));
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  const steps = Math.ceil(len / 0.5);
  return [0, Math.PI].map((phase) => {
    const pts = Array.from({ length: steps + 1 }, (_, i) => {
      const d = (i / steps) * len;
      const off = amp * Math.cos((d / period) * Math.PI * 2 + phase);
      return `${(x0 + ux * d - uy * off).toFixed(2)},${(y0 + uy * d + ux * off).toFixed(2)}`;
    });
    return `M${pts.join(" L")}`;
  });
}
// The border runs along x = 9 / 288 and y = 9 / 201, with rounded corners of radius 4.
const CHAIN = [
  ...chainPaths(13, 9, 284, 9),
  ...chainPaths(13, 201, 284, 201),
  ...chainPaths(9, 13, 9, 197),
  ...chainPaths(288, 13, 288, 197),
];
// The top-left corner: the two strands turn the corner, with a small curl outside it. The other three
// corners are mirror images.
function ChainCorner() {
  return (
    <>
      <path d="M13,7.5 A5.5,5.5 0 0 0 7.5,13" />
      <path d="M13,10.5 A2.5,2.5 0 0 0 10.5,13" />
      <circle cx="6.4" cy="6.4" r="1.7" />
      <circle cx="6.4" cy="6.4" r="0.45" fill="#b8902f" />
    </>
  );
}

function MarbleChain({ uid }) {
  const blur = `${uid}-blur`;
  return (
    <svg viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
      <defs>
        <filter id={blur} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      {/* Soft white and grey swirls, like marble. */}
      <g fill="none" strokeLinecap="round" filter={`url(#${blur})`}>
        <path d="M-10,60 C40,20 90,90 150,50 C200,18 240,70 310,30" stroke="#ffffff" strokeWidth="10" opacity="0.8" />
        <path d="M-10,140 C50,100 110,170 170,120 C220,80 260,140 310,110" stroke="#ffffff" strokeWidth="12" opacity="0.7" />
        <path d="M40,220 C80,170 150,200 200,160 C240,130 270,170 310,150" stroke="#e4e6ea" strokeWidth="6" opacity="0.6" />
        <path d="M-10,100 C30,80 70,120 110,95" stroke="#e4e6ea" strokeWidth="5" opacity="0.55" />
        <path d="M180,-10 C200,40 250,30 300,60" stroke="#e8eaee" strokeWidth="6" opacity="0.6" />
      </g>
      <g fill="none" stroke="#b8902f" strokeWidth="0.42">
        {CHAIN.map((d, i) => (
          <path key={i} d={d} />
        ))}
        <ChainCorner />
        <g transform="translate(297 0) scale(-1 1)">
          <ChainCorner />
        </g>
        <g transform="translate(0 210) scale(1 -1)">
          <ChainCorner />
        </g>
        <g transform="translate(297 210) scale(-1 -1)">
          <ChainCorner />
        </g>
      </g>
    </svg>
  );
}

// The gold banner with folded ends that carries the second line of the title.
function RibbonBanner({ u, children }) {
  const gold = "linear-gradient(180deg,#c9a243 0%,#b58e2f 55%,#a17d26 100%)";
  const tail = { position: "absolute", top: u(1.4), width: u(5), height: "100%", background: "#ad8729", zIndex: -1 };
  const fold = { position: "absolute", bottom: u(-1.4), width: u(1.4), height: u(1.4), background: "#7d5f17", zIndex: -1 };
  return (
    <div className="relative inline-block" style={{ marginTop: u(1.4), isolation: "isolate" }}>
      <span aria-hidden style={{ ...tail, left: u(-3.6), clipPath: "polygon(0 0,100% 0,100% 100%,0 100%,28% 50%)" }} />
      <span aria-hidden style={{ ...tail, right: u(-3.6), clipPath: "polygon(0 0,100% 0,72% 50%,100% 100%,0 100%)" }} />
      <span aria-hidden style={{ ...fold, left: 0, clipPath: "polygon(0 0,100% 0,100% 100%)" }} />
      <span aria-hidden style={{ ...fold, right: 0, clipPath: "polygon(0 0,100% 0,0 100%)" }} />
      <div style={{ background: gold, padding: `${u(0.9)} ${u(3.6)}`, boxShadow: `0 ${u(0.4)} ${u(0.8)} rgba(0,0,0,0.18)`, borderRadius: u(0.3) }}>{children}</div>
    </div>
  );
}

// The Midnight layout. The wording is the same as in every other design; the signatures sit on the
// left, the date on the right, and the ID in the small line at the bottom.
function RibbonSheet({ t, uid, u, className, title, body, logoUrl, signatures, studentName, courseTitle, creatorName, date, code, showId }) {
  const lines = titleLines(title);
  const sigs = (Array.isArray(signatures) ? signatures : []).slice(0, 2);
  const dotted = { borderTop: `${u(0.15)} dotted #9ca3af`, marginTop: u(0.6), paddingTop: u(0.8), fontSize: u(1.5), color: t.muted };
  return (
    <div className={`certificate-sheet ${className}`} style={{ containerType: "inline-size", aspectRatio: "297 / 210", width: "100%" }}>
      <div className="relative h-full w-full overflow-hidden" style={{ "--cu": "1cqw", background: t.bg, color: t.ink }}>
        <MarbleChain uid={uid} />

        <div className="relative flex h-full flex-col items-center text-center" style={{ padding: `${u(5.6)} ${u(9)} ${u(4.4)}` }}>
          <div style={{ height: u(4.4), display: "flex", alignItems: "center" }}>
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" style={{ maxHeight: "100%", maxWidth: u(22), objectFit: "contain" }} />
            ) : (
              <span style={{ fontSize: u(2.6), fontWeight: 700, color: t.ink }}>{creatorName}</span>
            )}
          </div>

          <h2 style={{ marginTop: u(1), textTransform: "uppercase" }}>
            <span className="block" style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: u(7.6), lineHeight: 1, color: "#0b0b0b", letterSpacing: "0.01em" }}>
              {lines[0]}
            </span>
            {lines.length > 1 ? (
              <RibbonBanner u={u}>
                <span style={{ display: "block", fontSize: u(1.7), fontWeight: 500, letterSpacing: "0.32em", color: "#ffffff", whiteSpace: "nowrap" }}>{lines.slice(1).join(" ")}</span>
              </RibbonBanner>
            ) : null}
          </h2>

          <p style={{ marginTop: u(3.2), fontSize: u(1.7), fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "#5b5b5b" }}>This certificate is presented to</p>
          <p className="max-w-full break-words" style={{ marginTop: u(0.8), fontFamily: BOLD_SCRIPT, fontSize: u(5.6), lineHeight: 1.15, color: t.accent, borderBottom: `${u(0.15)} dashed ${t.accent}`, padding: `0 ${u(0.6)} ${u(0.2)}` }}>
            {studentName}
          </p>

          <p style={{ marginTop: u(1.8), fontSize: u(1.7), color: t.muted }}>for completing</p>
          <p className="max-w-full break-words" style={{ marginTop: u(0.5), fontWeight: 800, fontSize: u(2.9), lineHeight: 1.2, color: t.ink }}>
            {courseTitle}
          </p>
          <p style={{ marginTop: u(1), fontSize: u(1.7), lineHeight: 1.5, color: t.ink, maxWidth: u(62) }}>{body}</p>

          <div className="mt-auto flex w-full items-end justify-between" style={{ gap: u(4) }}>
            <div className="flex" style={{ gap: u(3) }}>
              {sigs.map((s, i) => (
                <div key={i} style={{ width: u(19), textAlign: "center" }}>
                  <div style={{ height: u(6), display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                    {s.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.imageUrl} alt="" style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
                    ) : null}
                  </div>
                  <div style={dotted}>{s.label || creatorName}</div>
                </div>
              ))}
            </div>
            <div style={{ width: u(19), textAlign: "center" }}>
              <p style={{ fontSize: u(1.9), color: t.ink }}>{date}</p>
              <div style={dotted}>Date</div>
            </div>
          </div>
          {showId && code ? <p style={{ marginTop: u(1.2), fontSize: u(1.2), color: t.muted }}>{code} · Verify at /certificates/{code}</p> : null}
        </div>
      </div>
    </div>
  );
}

// ---- Gold design: a gold ribbon across the top, a vertical ribbon with a rosette seal on the left ----

// The scalloped edge of the seal: a circle whose radius rises and falls `bumps` times.
function scallopPath(cx, cy, r, depth, bumps) {
  const steps = bumps * 8;
  const pts = Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    const rr = r + depth * Math.cos(a * bumps);
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
  });
  return `M${pts.join(" L")} Z`;
}
const SEAL_EDGE = scallopPath(52, 70, 37, 2.2, 22);

function GoldRibbons({ uid }) {
  const gold = `${uid}-gold`;
  const band = `${uid}-band`;
  const metal = `${uid}-metal`;
  const rim = `${uid}-rim`;
  const tail = `${uid}-tail`;
  return (
    <svg viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b8862a" />
          <stop offset="0.35" stopColor="#f3dc8e" />
          <stop offset="0.7" stopColor="#c99a2e" />
          <stop offset="1" stopColor="#e9c96a" />
        </linearGradient>
        <linearGradient id={band} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c08f2c" />
          <stop offset="0.45" stopColor="#ecd182" />
          <stop offset="0.75" stopColor="#d9b257" />
          <stop offset="1" stopColor="#b88628" />
        </linearGradient>
        <linearGradient id={metal} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbeeb8" />
          <stop offset="0.2" stopColor="#c99a34" />
          <stop offset="0.4" stopColor="#f6e2a0" />
          <stop offset="0.6" stopColor="#b8892c" />
          <stop offset="0.8" stopColor="#f1d78a" />
          <stop offset="1" stopColor="#a87a22" />
        </linearGradient>
        <linearGradient id={rim} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7e3a0" />
          <stop offset="0.5" stopColor="#b98a2c" />
          <stop offset="1" stopColor="#f0d47e" />
        </linearGradient>
        <linearGradient id={tail} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c99a34" />
          <stop offset="0.5" stopColor="#f3dc8e" />
          <stop offset="1" stopColor="#b88628" />
        </linearGradient>
      </defs>

      {/* Soft white sweep across the top-left, then the gold ribbon and its pale shine. */}
      <path d="M0,0 H240 C150,8 60,30 0,58 Z" fill="#ffffff" opacity="0.65" />
      <path d="M0,62 C60,38 150,12 297,15 L297,19 C160,20 75,42 0,76 Z" fill={`url(#${gold})`} />
      <path d="M0,80 C55,56 115,40 190,33 C120,46 58,66 0,96 Z" fill="#fff4d2" opacity="0.75" />
      <path d="M0,150 C10,112 38,74 82,52 C52,82 26,120 14,168 Z" fill="#eadcae" opacity="0.45" />

      {/* The vertical ribbon from the top edge, with a notched end and a shadow on its right. */}
      <polygon points="38,0 66,0 66,168 52,158 38,168" fill={`url(#${band})`} />
      <polygon points="66,0 68.5,0 68.5,170 66,168" fill="#000000" opacity="0.08" />

      {/* Ribbon tails under the seal. */}
      <polygon points="34,96 50,100 40,132 33,124 24,128" fill={`url(#${tail})`} />
      <polygon points="70,96 54,100 64,130 71,122 80,125" fill={`url(#${tail})`} />

      {/* The seal: scalloped edge, a rim, and a polished centre. */}
      <path d={SEAL_EDGE} fill={`url(#${rim})`} stroke="#a87a22" strokeWidth="0.3" />
      <circle cx="52" cy="70" r="29" fill={`url(#${rim})`} stroke="#9c7020" strokeWidth="0.5" />
      <circle cx="52" cy="70" r="25.5" fill={`url(#${metal})`} />
      <circle cx="52" cy="70" r="25.5" fill="none" stroke="#fff3c4" strokeWidth="0.4" opacity="0.8" />
    </svg>
  );
}

// The ornamental line under the name: dots and diamonds at the ends, an open diamond in the middle.
function Ornament({ color }) {
  return (
    <svg viewBox="0 0 200 8" aria-hidden style={{ width: "100%", height: "100%", overflow: "visible" }}>
      <g fill={color} stroke={color}>
        <circle cx="2" cy="4" r="1.6" stroke="none" />
        <path d="M5,4 L8,1.6 L11,4 L8,6.4 Z" stroke="none" />
        <line x1="11" y1="4" x2="90" y2="4" strokeWidth="0.6" />
        <path d="M90,4 L92.5,2 L95,4 L92.5,6 Z" stroke="none" />
        <path d="M95.5,4 L100,0.6 L104.5,4 L100,7.4 Z" fill="none" strokeWidth="0.7" />
        <path d="M105,4 L107.5,2 L110,4 L107.5,6 Z" stroke="none" />
        <line x1="110" y1="4" x2="189" y2="4" strokeWidth="0.6" />
        <path d="M189,4 L192,1.6 L195,4 L192,6.4 Z" stroke="none" />
        <circle cx="198" cy="4" r="1.6" stroke="none" />
      </g>
    </svg>
  );
}

// The Gold layout: the seal and ribbons fill the left, and the text sits centred in the space to its
// right. The wording and the footer are the same as in every other design.
function SealSheet({ t, uid, u, className, title, body, logoUrl, signatures, studentName, courseTitle, creatorName, date, code, showId }) {
  const heading = titleLines(title).join(" ");
  const sigs = (Array.isArray(signatures) ? signatures : []).slice(0, 2);
  const rule = { borderTop: `${u(0.12)} solid ${t.ink}`, marginTop: u(0.6), paddingTop: u(0.5) };
  return (
    <div className={`certificate-sheet ${className}`} style={{ containerType: "inline-size", aspectRatio: "297 / 210", width: "100%" }}>
      <div className="relative h-full w-full overflow-hidden" style={{ "--cu": "1cqw", background: t.bg, color: t.ink }}>
        <GoldRibbons uid={uid} />

        <div className="relative flex h-full flex-col items-center text-center" style={{ padding: `${u(9)} ${u(6)} ${u(5)} ${u(32)}` }}>
          <div style={{ height: u(4.4), display: "flex", alignItems: "center" }}>
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" style={{ maxHeight: "100%", maxWidth: u(22), objectFit: "contain" }} />
            ) : (
              <span style={{ fontSize: u(2.2), fontWeight: 700, color: t.accent, letterSpacing: "0.04em" }}>{creatorName}</span>
            )}
          </div>

          <h2 style={{ marginTop: u(2), fontFamily: SERIF, fontWeight: 400, fontSize: u(3.3), lineHeight: 1.15, letterSpacing: "0.07em", textTransform: "uppercase", color: t.ink }}>
            {heading}
          </h2>

          <p style={{ marginTop: u(1.8), fontSize: u(1.9), color: t.ink }}>This certificate is presented to</p>
          <p className="max-w-full break-words" style={{ marginTop: u(1), fontFamily: SCRIPT, fontWeight: 400, fontSize: u(6.4), lineHeight: 1.15, color: t.ink }}>
            {studentName}
          </p>
          <div style={{ width: u(52), height: u(2), marginTop: u(0.4) }}>
            <Ornament color={t.ink} />
          </div>

          <p style={{ marginTop: u(1.6), fontSize: u(1.7), color: t.muted }}>for completing</p>
          <p className="max-w-full break-words" style={{ marginTop: u(0.5), fontFamily: SERIF, fontWeight: 700, fontSize: u(3), lineHeight: 1.2, color: t.accent }}>
            {courseTitle}
          </p>
          <p style={{ marginTop: u(1.2), fontSize: u(1.7), lineHeight: 1.5, color: t.muted, maxWidth: u(54) }}>{body}</p>

          <div className="mt-auto flex w-full items-end justify-between" style={{ gap: u(2.5) }}>
            <div style={{ width: u(16), fontSize: u(1.4), color: t.muted, textAlign: "left" }}>
              <p style={{ fontSize: u(1.8), color: t.ink }}>{date}</p>
              <div style={rule}>Date</div>
            </div>

            <div className="flex flex-1 justify-center" style={{ gap: u(3) }}>
              {sigs.map((s, i) => (
                <div key={i} style={{ width: u(17), fontSize: u(1.4), color: t.ink }}>
                  <div style={{ height: u(5), display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                    {s.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.imageUrl} alt="" style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
                    ) : null}
                  </div>
                  <div style={{ ...rule, textTransform: "uppercase", letterSpacing: "0.04em" }}>{s.label || creatorName}</div>
                </div>
              ))}
            </div>

            <div style={{ width: u(16), fontSize: u(1.2), color: t.muted, textAlign: "right" }}>
              {showId && code ? (
                <>
                  <p style={{ fontSize: u(1.5), color: t.ink, fontFamily: "monospace" }}>{code}</p>
                  <p style={{ marginTop: u(0.4) }}>Verify at /certificates/{code}</p>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// The certificate itself: a landscape A4 sheet. Everything is sized in container units (cqw), so the
// same markup is the live preview in the editor, the public page and the printed PDF.
export function CertificateView({ design = DEFAULT_DESIGN, title, body, logoUrl, signatures = [], studentName, courseTitle, creatorName, date, code, showId = true, className = "" }) {
  const t = THEMES[isDesign(design) ? design : DEFAULT_DESIGN];
  const uid = `c${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const lines = titleLines(title);
  const sigs = (Array.isArray(signatures) ? signatures : []).slice(0, 2);
  // One unit is 1% of the sheet width. --cu is 1cqw on screen and a fixed 297mm / 100 when printing
  // (see globals.css), because the print engine does not resolve container units reliably.
  const u = (n) => `calc(${n} * var(--cu))`;
  if (t.layout === "ribbon") {
    return <RibbonSheet t={t} uid={uid} u={u} className={className} title={title} body={body} logoUrl={logoUrl} signatures={signatures} studentName={studentName} courseTitle={courseTitle} creatorName={creatorName} date={date} code={code} showId={showId} />;
  }
  if (t.layout === "seal") {
    return <SealSheet t={t} uid={uid} u={u} className={className} title={title} body={body} logoUrl={logoUrl} signatures={signatures} studentName={studentName} courseTitle={courseTitle} creatorName={creatorName} date={date} code={code} showId={showId} />;
  }
  if (t.layout === "badge") {
    return <BadgeSheet t={t} uid={uid} u={u} className={className} title={title} body={body} logoUrl={logoUrl} signatures={signatures} studentName={studentName} courseTitle={courseTitle} creatorName={creatorName} date={date} code={code} showId={showId} />;
  }
  const rule = { borderTop: `${u(0.12)} solid ${t.line}`, marginTop: u(0.6), paddingTop: u(0.5) };

  return (
    <div className={`certificate-sheet ${className}`} style={{ containerType: "inline-size", aspectRatio: "297 / 210", width: "100%" }}>
      <div className="relative h-full w-full overflow-hidden" style={{ "--cu": "1cqw", background: t.bg, color: t.ink }}>
        <Deco theme={t} uid={uid} />
        <Frame theme={t} />

        <div className="relative flex h-full flex-col items-center text-center" style={{ padding: `${u(5.4)} ${u(t.padRight ?? 9)} ${u(5.4)} ${u(9)}` }}>
          <div style={{ height: u(5), display: "flex", alignItems: "center" }}>
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" style={{ maxHeight: "100%", maxWidth: u(26), objectFit: "contain" }} />
            ) : (
              <span style={{ fontSize: u(3.2), fontWeight: 800, color: t.accent, letterSpacing: "-0.02em" }}>{creatorName}</span>
            )}
          </div>

          <div className="relative w-full" style={{ marginTop: u(1.6) }}>
            {t.laurels && (
              <>
                <div aria-hidden className="absolute" style={{ left: u(8), top: u(-1), width: u(8.5), height: u(11.3) }}>
                  <Laurel colors={t.laurels} uid={`${uid}l`} />
                </div>
                <div aria-hidden className="absolute" style={{ right: u(8), top: u(-1), width: u(8.5), height: u(11.3) }}>
                  <Laurel flip colors={t.laurels} uid={`${uid}r`} />
                </div>
              </>
            )}
            <h2 style={{ fontFamily: t.display, fontWeight: 700, fontSize: u(4.6), lineHeight: 1.12, color: t.ink, letterSpacing: t.display === SANS ? "-0.02em" : undefined }}>
              {lines.map((l, i) => (
                <span key={i} className="block">
                  {l}
                </span>
              ))}
            </h2>
            <div style={{ width: u(8.5), height: u(0.3), background: t.accent, margin: `${u(1.8)} auto 0` }} />
          </div>

          <p style={{ marginTop: u(3), fontSize: u(1.7), color: t.muted, fontStyle: "italic" }}>This certificate is presented to</p>
          <p className="max-w-full break-words" style={{ marginTop: u(1), fontFamily: t.display, fontWeight: 700, fontSize: u(5.2), lineHeight: 1.1, color: t.ink, borderBottom: `${u(0.15)} solid ${t.soft}`, padding: `0 ${u(3)} ${u(1)}` }}>
            {studentName}
          </p>
          <p style={{ marginTop: u(2), fontSize: u(1.7), color: t.muted }}>for completing</p>
          <p className="max-w-full break-words" style={{ marginTop: u(0.6), fontFamily: t.courseFont, fontWeight: 800, fontSize: u(3.4), lineHeight: 1.2, color: t.accent, letterSpacing: "-0.01em" }}>
            {courseTitle}
          </p>
          <p style={{ marginTop: u(1.6), fontSize: u(1.7), lineHeight: 1.5, color: t.muted, maxWidth: u(62) }}>{body}</p>

          <div className="mt-auto flex w-full items-end justify-between" style={{ gap: u(3) }}>
            <div style={{ width: u(22), fontSize: u(1.5), color: t.muted, textAlign: "left" }}>
              <p style={{ fontSize: u(1.9), color: t.ink }}>{date}</p>
              <div style={rule}>Date</div>
            </div>

            <div className="flex flex-1 justify-center" style={{ gap: u(4) }}>
              {sigs.map((s, i) => (
                <div key={i} style={{ width: u(20), fontSize: u(1.5), color: t.muted }}>
                  <div style={{ height: u(5), display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                    {s.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.imageUrl} alt="" style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
                    ) : null}
                  </div>
                  <div style={rule}>{s.label || creatorName}</div>
                </div>
              ))}
            </div>

            <div style={{ width: u(22), fontSize: u(1.3), color: t.muted, textAlign: "right" }}>
              {showId && code ? (
                <>
                  <p style={{ fontSize: u(1.6), color: t.ink, fontFamily: "monospace" }}>{code}</p>
                  <p style={{ marginTop: u(0.4) }}>Verify at /certificates/{code}</p>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
