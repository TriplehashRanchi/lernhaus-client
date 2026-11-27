// A ready-made badge drawn to look solid: a ribbon, a raised rim, a laurel wreath and a bevelled star,
// all in the shades of one metal or stone. Plain SVG, so it stays sharp at any size.
//   shades: { id, light, base, dark, deep }

const CX = 50;
const CY = 63;

// Round to two decimals, so the server and the browser write exactly the same numbers.
const n = (v) => Math.round(v * 100) / 100;
const at = (radius, degrees) => [n(CX + radius * Math.cos((degrees * Math.PI) / 180)), n(CY + radius * Math.sin((degrees * Math.PI) / 180))];

// The wreath: leaves in pairs climbing both sides from the bottom (90° is straight down).
const LEAVES = [-1, 1].flatMap((side) =>
  Array.from({ length: 7 }, (_, i) => {
    const angle = 90 - side * (18 + i * 16.5);
    const along = angle - side * 90; // the direction the branch is growing in
    const size = 1 - i * 0.055;
    return [
      { point: at(24.2, angle), turn: n(along - side * 34), size },
      { point: at(19.2, angle - side * 5), turn: n(along + side * 30), size: size * 0.86 },
    ];
  }).flat()
);

// The star is made of ten facets around its centre; every other one is in shade, which makes it stand up.
const STAR = Array.from({ length: 10 }, (_, i) => at(i % 2 === 0 ? 15 : 6.2, -90 + i * 36));
const FACETS = STAR.map((point, i) => ({ points: `${CX},${CY} ${point.join(",")} ${STAR[(i + 1) % 10].join(",")}`, lit: i % 2 === 0 }));

export function Medal({ shades, className }) {
  const { id, light, base, dark, deep } = shades;
  const url = (name) => `url(#medal-${id}-${name})`;
  const leaf = (l, fill, dx = 0, dy = 0, key) => (
    <path key={key} d="M-4.8 0 Q-0.8 -2.9 4.8 0 Q-0.8 2.9 -4.8 0 Z" fill={fill} transform={`translate(${n(l.point[0] + dx)} ${n(l.point[1] + dy)}) rotate(${l.turn}) scale(${n(l.size)})`} />
  );

  return (
    <svg viewBox="0 0 100 102" aria-hidden className={className}>
      <defs>
        <linearGradient id={`medal-${id}-rim`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.35" stopColor={base} />
          <stop offset="0.55" stopColor={light} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
        <linearGradient id={`medal-${id}-step`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={deep} />
          <stop offset="1" stopColor={light} />
        </linearGradient>
        <radialGradient id={`medal-${id}-face`} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={light} />
          <stop offset="0.45" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <linearGradient id={`medal-${id}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.4" stopColor={light} />
          <stop offset="1" stopColor={base} />
        </linearGradient>
        <linearGradient id={`medal-${id}-ribbon`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={deep} />
          <stop offset="0.5" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>

      {/* the ribbon: two straps with a stripe, the right one lying on top */}
      <path d="M24 0 H43 L57 24 H41 Z" fill={url("ribbon")} />
      <path d="M29 0 H31.6 L47.2 24 H44.4 Z M36.2 0 H38 L53 24 H51.2 Z" fill={light} opacity="0.55" />
      <path d="M76 0 H57 L43 24 H59 Z" fill={url("ribbon")} />
      <path d="M71 0 H68.4 L52.8 24 H55.6 Z M63.8 0 H62 L47 24 H48.8 Z" fill={light} opacity="0.55" />

      {/* the loop the medal hangs from */}
      <rect x="40" y="20.5" width="20" height="9" rx="3.5" fill={url("rim")} stroke={deep} strokeWidth="0.8" />
      <rect x="44" y="23.2" width="12" height="3" rx="1.5" fill={deep} opacity="0.75" />

      {/* the coin: its thickness, the rim, a step down and the face */}
      <circle cx={CX} cy={CY + 2.2} r="36" fill={deep} />
      <circle cx={CX} cy={CY} r="36" fill={url("rim")} />
      <circle cx={CX} cy={CY} r="32.2" fill={url("step")} />
      <circle cx={CX} cy={CY} r="30" fill={url("face")} />
      <circle cx={CX} cy={CY} r="28" fill="none" stroke={light} strokeOpacity="0.5" strokeWidth="0.6" />

      {/* the wreath: two stems tied at the bottom, then each leaf over its own shadow */}
      {[-1, 1].map((side) => {
        const [x1, y1] = at(22, 90 - side * 8);
        const [x2, y2] = at(22, 90 - side * 118);
        const stem = `M${x1} ${y1} A22 22 0 0 ${side < 0 ? 1 : 0} ${x2} ${y2}`;
        return (
          <g key={side} fill="none" strokeLinecap="round" strokeWidth="1.1">
            <path d={stem} stroke={deep} transform="translate(0.5 0.8)" />
            <path d={stem} stroke={light} />
          </g>
        );
      })}
      {LEAVES.map((l, i) => leaf(l, deep, 0.5, 0.8, `s${i}`))}
      {LEAVES.map((l, i) => leaf(l, url("metal"), 0, 0, `l${i}`))}

      {/* the star */}
      <polygon points={STAR.map(([x, y]) => `${n(x + 0.8)},${n(y + 1.5)}`).join(" ")} fill={deep} opacity="0.8" />
      {FACETS.map((f, i) => (
        <polygon key={i} points={f.points} fill={f.lit ? url("metal") : dark} stroke={f.lit ? light : dark} strokeWidth="0.25" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
