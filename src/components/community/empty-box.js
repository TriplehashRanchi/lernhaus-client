// A drawing for the empty feed: a megaphone announcing something, with sound waves and two sparkles.
// Few shapes on purpose, so it stays clean. Everything is drawn here, nothing is loaded.
export function EmptyBox({ className }) {
  return (
    <svg viewBox="0 0 200 160" role="img" aria-label="A megaphone" className={className} fill="none">
      <defs>
        <linearGradient id="cf-cone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="1" stopColor="#4f46e5" />
        </linearGradient>
      </defs>

      {/* soft round background */}
      <circle cx="100" cy="80" r="68" fill="#eef2ff" />

      <g transform="rotate(-12 100 80)">
        {/* handle */}
        <rect x="64" y="90" width="17" height="36" rx="7" fill="#4338ca" />
        {/* the cone and its back */}
        <rect x="34" y="66" width="24" height="28" rx="9" fill="#4338ca" />
        <path d="M50 66 L124 41 L124 119 L50 94 Z" fill="url(#cf-cone)" />
        {/* the open mouth */}
        <ellipse cx="124" cy="80" rx="9" ry="39" fill="#c7d2fe" />
        <ellipse cx="124" cy="80" rx="4.5" ry="30" fill="#e0e7ff" />
        {/* sound waves */}
        <path d="M146 64 Q154 80 146 96" stroke="#818cf8" strokeWidth="5" strokeLinecap="round" />
        <path d="M157 51 Q172 80 157 109" stroke="#a5b4fc" strokeWidth="5" strokeLinecap="round" />
        <path d="M168 38 Q190 80 168 122" stroke="#c7d2fe" strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* two sparkles */}
      <path d="M42 36 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 z" fill="#fbbf24" />
      <path d="M170 22 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 z" fill="#fcd34d" />
    </svg>
  );
}
