// Inline SVG of the flag of India (no external request). Decorative by default.
const spokes = Array.from({ length: 24 }, (_, i) => (i * 360) / 24);

export function IndiaFlag({ className = "h-3.5 w-5", title }) {
  return (
    <svg
      viewBox="0 0 30 20"
      className={`${className} rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.12)]`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect width="30" height="20" fill="#fff" />
      <rect width="30" height="6.67" fill="#FF9933" />
      <rect y="13.33" width="30" height="6.67" fill="#138808" />
      <g transform="translate(15 10)" stroke="#000080" strokeWidth="0.35" fill="none">
        <circle r="2.9" strokeWidth="0.5" />
        {spokes.map((deg) => (
          <line key={deg} y1="0" y2="-2.9" transform={`rotate(${deg})`} />
        ))}
      </g>
    </svg>
  );
}
