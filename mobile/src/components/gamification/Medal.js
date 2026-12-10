import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";

// The website's ready-made badge (src/components/gamification/medal.js), drawn the same way: a ribbon, a raised rim,
// a laurel wreath and a bevelled star, all in the shades of one metal or stone.

// The website's BADGE_COLLECTION (src/lib/gamification-meta.js).
export const BADGE_COLLECTION = [
  { id: "bronze", light: "#f8cfae", base: "#c9824f", dark: "#8f4f2a", deep: "#5e2f17" },
  { id: "silver", light: "#ffffff", base: "#c3ccd8", dark: "#7f8b9c", deep: "#4b5563" },
  { id: "gold", light: "#fff1b8", base: "#eab530", dark: "#b27a0b", deep: "#7a4d03" },
  { id: "emerald", light: "#c4f5d5", base: "#2fb36a", dark: "#157044", deep: "#0b4a2d" },
  { id: "sapphire", light: "#cfe3ff", base: "#3b7be0", dark: "#1f4ca3", deep: "#12306b" },
  { id: "amethyst", light: "#ead7ff", base: "#9b5de5", dark: "#6530a8", deep: "#431d73" },
  { id: "ruby", light: "#ffd0d8", base: "#e0405a", dark: "#a31d38", deep: "#6b0f23" },
  { id: "obsidian", light: "#cbd2dd", base: "#4b5568", dark: "#272e3d", deep: "#0f131c" },
];

const CX = 50;
const CY = 63;

const n = (v) => Math.round(v * 100) / 100;
const at = (radius, degrees) => [n(CX + radius * Math.cos((degrees * Math.PI) / 180)), n(CY + radius * Math.sin((degrees * Math.PI) / 180))];

// The wreath: leaves in pairs climbing both sides from the bottom (90° is straight down).
const LEAVES = [-1, 1].flatMap((side) =>
  Array.from({ length: 7 }, (_, i) => {
    const angle = 90 - side * (18 + i * 16.5);
    const along = angle - side * 90;
    const size = 1 - i * 0.055;
    return [
      { point: at(24.2, angle), turn: n(along - side * 34), size },
      { point: at(19.2, angle - side * 5), turn: n(along + side * 30), size: size * 0.86 },
    ];
  }).flat()
);

// The star: ten facets around its centre, every other one in shade.
const STAR = Array.from({ length: 10 }, (_, i) => at(i % 2 === 0 ? 15 : 6.2, -90 + i * 36));
const FACETS = STAR.map((point, i) => ({ points: `${CX},${CY} ${point.join(",")} ${STAR[(i + 1) % 10].join(",")}`, lit: i % 2 === 0 }));

const STEMS = [-1, 1].map((side) => {
  const [x1, y1] = at(22, 90 - side * 8);
  const [x2, y2] = at(22, 90 - side * 118);
  return { side, d: `M${x1} ${y1} A22 22 0 0 ${side < 0 ? 1 : 0} ${x2} ${y2}` };
});

// A colour as grey of the same brightness: the website shows a badge not earned yet in greyscale.
function grey(hex) {
  const v = parseInt(hex.slice(1), 16);
  const g = Math.round(0.2126 * ((v >> 16) & 255) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255));
  return `#${g.toString(16).padStart(2, "0").repeat(3)}`;
}

// `icon` is one of BADGE_COLLECTION's ids. `size` is the width; the drawing is 100 x 102. `greyed`: in greys.
export function Medal({ icon, size = 60, greyed = false }) {
  const shades = BADGE_COLLECTION.find((b) => b.id === icon) ?? BADGE_COLLECTION[0];
  const tone = (c) => (greyed ? grey(c) : c);
  const [light, base, dark, deep] = [shades.light, shades.base, shades.dark, shades.deep].map(tone);
  const id = `${shades.id}${greyed ? "-grey" : ""}`;
  const url = (name) => `url(#medal-${id}-${name})`;
  const leaf = (l, fill, dx, dy, key) => (
    <Path key={key} d="M-4.8 0 Q-0.8 -2.9 4.8 0 Q-0.8 2.9 -4.8 0 Z" fill={fill} transform={`translate(${n(l.point[0] + dx)} ${n(l.point[1] + dy)}) rotate(${l.turn}) scale(${n(l.size)})`} />
  );

  return (
    <Svg width={size} height={(size * 102) / 100} viewBox="0 0 100 102">
      <Defs>
        <LinearGradient id={`medal-${id}-rim`} x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.35" stopColor={base} />
          <Stop offset="0.55" stopColor={light} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <LinearGradient id={`medal-${id}-step`} x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor={deep} />
          <Stop offset="1" stopColor={light} />
        </LinearGradient>
        <RadialGradient id={`medal-${id}-face`} cx="0.36" cy="0.3" r="0.8" fx="0.36" fy="0.3">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.45" stopColor={base} />
          <Stop offset="1" stopColor={dark} />
        </RadialGradient>
        <LinearGradient id={`medal-${id}-metal`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fff" />
          <Stop offset="0.4" stopColor={light} />
          <Stop offset="1" stopColor={base} />
        </LinearGradient>
        <LinearGradient id={`medal-${id}-ribbon`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={deep} />
          <Stop offset="0.5" stopColor={base} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>

      {/* the ribbon */}
      <Path d="M24 0 H43 L57 24 H41 Z" fill={url("ribbon")} />
      <Path d="M29 0 H31.6 L47.2 24 H44.4 Z M36.2 0 H38 L53 24 H51.2 Z" fill={light} opacity={0.55} />
      <Path d="M76 0 H57 L43 24 H59 Z" fill={url("ribbon")} />
      <Path d="M71 0 H68.4 L52.8 24 H55.6 Z M63.8 0 H62 L47 24 H48.8 Z" fill={light} opacity={0.55} />

      {/* the loop the medal hangs from */}
      <Rect x="40" y="20.5" width="20" height="9" rx="3.5" fill={url("rim")} stroke={deep} strokeWidth={0.8} />
      <Rect x="44" y="23.2" width="12" height="3" rx="1.5" fill={deep} opacity={0.75} />

      {/* the coin */}
      <Circle cx={CX} cy={CY + 2.2} r="36" fill={deep} />
      <Circle cx={CX} cy={CY} r="36" fill={url("rim")} />
      <Circle cx={CX} cy={CY} r="32.2" fill={url("step")} />
      <Circle cx={CX} cy={CY} r="30" fill={url("face")} />
      <Circle cx={CX} cy={CY} r="28" fill="none" stroke={light} strokeOpacity={0.5} strokeWidth={0.6} />

      {/* the wreath */}
      {STEMS.map(({ side, d }) => (
        <G key={side} fill="none" strokeLinecap="round" strokeWidth={1.1}>
          <Path d={d} stroke={deep} transform="translate(0.5 0.8)" />
          <Path d={d} stroke={light} />
        </G>
      ))}
      {LEAVES.map((l, i) => leaf(l, deep, 0.5, 0.8, `s${i}`))}
      {LEAVES.map((l, i) => leaf(l, url("metal"), 0, 0, `l${i}`))}

      {/* the star */}
      <Polygon points={STAR.map(([x, y]) => `${n(x + 0.8)},${n(y + 1.5)}`).join(" ")} fill={deep} opacity={0.8} />
      {FACETS.map((f, i) => (
        <Polygon key={i} points={f.points} fill={f.lit ? url("metal") : dark} stroke={f.lit ? light : dark} strokeWidth={0.25} strokeLinejoin="round" />
      ))}
    </Svg>
  );
}
