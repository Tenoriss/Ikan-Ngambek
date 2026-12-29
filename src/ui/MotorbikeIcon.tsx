/** Motorbike illustration used by the travel transition (SVG, faces right). */
export function MotorbikeIcon({ width = 260 }: { width?: number }) {
  return (
    <svg width={width} viewBox="0 0 260 150" aria-hidden="true" className="motorbike">
      <circle cx="60" cy="112" r="30" fill="#222" />
      <circle cx="60" cy="112" r="12" fill="#b0b0b0" />
      <circle cx="200" cy="112" r="30" fill="#222" />
      <circle cx="200" cy="112" r="12" fill="#b0b0b0" />
      <path d="M70 92 L140 84 L170 62 L104 66 Z" fill="#d64545" stroke="#1d1d1d" strokeWidth="3" />
      <rect x="92" y="50" width="70" height="26" rx="10" fill="#e05a3a" stroke="#1d1d1d" strokeWidth="3" />
      <rect x="84" y="40" width="56" height="16" rx="6" fill="#1d1d1d" />
      <path d="M190 62 L200 36 M180 34 L214 34" stroke="#2b2b2b" strokeWidth="6" strokeLinecap="round" />
      <circle cx="222" cy="58" r="7" fill="#fff1a8" />
      <path d="M200 112 L176 84" stroke="#444" strokeWidth="6" />
      <rect x="20" y="88" width="30" height="8" rx="4" fill="#8a8a8a" />
      <g className="rider">
        <circle cx="112" cy="26" r="12" fill="#2e7d32" stroke="#1d1d1d" strokeWidth="2" />
        <path d="M100 24 Q112 8 124 24 Z" fill="#d64545" />
        <path d="M100 42 L112 66 L124 46" fill="#2e7d32" stroke="#1d1d1d" strokeWidth="2" />
      </g>
    </svg>
  );
}
