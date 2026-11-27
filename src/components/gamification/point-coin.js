// A point icon drawn to look solid: a thick coin with a raised rim, and a symbol standing out of its face.
// Plain SVG, so it stays sharp at any size.
//   icon: one of POINT_ICONS (lib/gamification-meta.js)

const SHADES = {
  star: { light: "#fff1b8", base: "#f2b632", dark: "#c27c08", deep: "#7f4d03" },
  bolt: { light: "#dfe1ff", base: "#6c6ff0", dark: "#4338ca", deep: "#28237f" },
  trophy: { light: "#fff6c9", base: "#e3b21f", dark: "#a97a08", deep: "#6d4c03" },
  flame: { light: "#ffdcc2", base: "#fb7a2a", dark: "#c94c0b", deep: "#82300a" },
  gem: { light: "#d5f2ff", base: "#2fb2ea", dark: "#0b78ac", deep: "#074c70" },
  coin: { light: "#c9f7dc", base: "#26b97c", dark: "#0c7f53", deep: "#075136" },
};

// The five-pointed star, as ten facets around its centre: every other one is in shade.
const STAR = Array.from({ length: 10 }, (_, i) => {
  const radius = i % 2 === 0 ? 26 : 11;
  const angle = ((-90 + i * 36) * Math.PI) / 180;
  return [Math.round((50 + radius * Math.cos(angle)) * 100) / 100, Math.round((51 + radius * Math.sin(angle)) * 100) / 100];
});

// Each symbol is drawn with whatever colour is passed in, so it can be used for itself and its shadow.
function Symbol({ icon, paint }) {
  if (icon === "bolt") return <path d="M57 23 L31 55 H47 L42 79 L69 45 H53 Z" fill={paint} />;
  if (icon === "trophy") {
    return (
      <g fill={paint}>
        <path d="M34 28 H66 V41 C66 52 59 59 50 59 C41 59 34 52 34 41 Z" />
        <path d="M35 33 H27 C27 43 31 48 39 49 M65 33 H73 C73 43 69 48 61 49" fill="none" stroke={paint} strokeWidth="4.5" strokeLinecap="round" />
        <rect x="46" y="57" width="8" height="13" />
        <rect x="36" y="68" width="28" height="9" rx="2.5" />
      </g>
    );
  }
  if (icon === "flame") return <path d="M53 21 C57 35 71 41 71 57 C71 70 62 79 50 79 C38 79 29 70 29 58 C29 49 34 43 39 39 C39 47 43 51 48 51 C45 40 46 29 53 21 Z" fill={paint} />;
  if (icon === "gem") return <path d="M37 29 H63 L76 44 L50 76 L24 44 Z" fill={paint} />;
  if (icon === "coin") return <path d="M35 30 H66 M35 42 H66 M42 30 C63 30 63 55 42 55 H37 L60 76" fill="none" stroke={paint} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />;
  return <polygon points={STAR.map((p) => p.join(",")).join(" ")} fill={paint} />;
}

export function PointCoin({ icon, className }) {
  const key = Object.hasOwn(SHADES, icon) ? icon : "star";
  const { light, base, dark, deep } = SHADES[key];
  const url = (name) => `url(#point-${key}-${name})`;

  return (
    <svg viewBox="0 0 100 104" aria-hidden className={className}>
      <defs>
        <linearGradient id={`point-${key}-rim`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.35" stopColor={base} />
          <stop offset="0.55" stopColor={light} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
        <linearGradient id={`point-${key}-step`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={deep} />
          <stop offset="1" stopColor={light} />
        </linearGradient>
        <radialGradient id={`point-${key}-face`} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={light} />
          <stop offset="0.45" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        {/* spread over the whole coin, so strokes and thin parts are shaded the same as solid ones */}
        <linearGradient id={`point-${key}-metal`} gradientUnits="userSpaceOnUse" x1="28" y1="24" x2="74" y2="80">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.5" stopColor="#fff" />
          <stop offset="1" stopColor={light} />
        </linearGradient>
      </defs>

      {/* the coin: its thickness, the rim, a step down and the face */}
      <circle cx="50" cy="54" r="48" fill={deep} />
      <circle cx="50" cy="50" r="48" fill={url("rim")} />
      <circle cx="50" cy="50" r="41" fill={url("step")} />
      <circle cx="50" cy="50" r="37.5" fill={url("face")} />

      {/* the symbol over its own shadow */}
      <g transform="translate(1.6 3)" opacity="0.85">
        <Symbol icon={key} paint={deep} />
      </g>
      <Symbol icon={key} paint={url("metal")} />

      {/* the facets that give the star and the gem their cut look */}
      {key === "star" &&
        STAR.map((point, i) => (i % 2 ? <polygon key={i} points={`50,51 ${point.join(",")} ${STAR[(i + 1) % 10].join(",")}`} fill={dark} opacity="0.55" /> : null))}
      {key === "gem" && (
        <g>
          <path d="M24 44 H76 L50 76 Z" fill={base} opacity="0.3" />
          <path d="M50 76 L62 44 H76 Z M50 44 L63 29 L76 44 H62 Z" fill={dark} opacity="0.35" />
          <path d="M24 44 H76 M37 29 L38 44 L50 76 L62 44 L63 29 M38 44 L50 29 L62 44" fill="none" stroke={dark} strokeOpacity="0.55" strokeWidth="1.2" strokeLinejoin="round" />
        </g>
      )}
      {key === "flame" && <path d="M51 53 C54 61 61 62 60 70 C59 75 55 77 50 77 C44 77 40 73 40 68 C40 62 47 60 51 53 Z" fill={base} opacity="0.75" />}
    </svg>
  );
}
