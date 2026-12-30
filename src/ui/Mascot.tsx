/** The fishingKampung mascot: a grumpy orange fish. Inline SVG so it works offline. */
export function Mascot({ size = 120, mood = 'ngambek' }: { size?: number; mood?: 'ngambek' | 'happy' }) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 200 140" aria-hidden="true" className="mascot">
      <path d="M150 70 L192 36 Q186 70 192 104 Z" fill="#ffc04d" stroke="#c4541a" strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="90" cy="70" rx="72" ry="50" fill="#ff7a3d" stroke="#c4541a" strokeWidth="4" />
      <path d="M70 26 Q90 8 110 24 Q92 30 70 26 Z" fill="#ffc04d" stroke="#c4541a" strokeWidth="3" />
      <ellipse cx="62" cy="62" rx="16" ry="18" fill="#fff" stroke="#1d1d1d" strokeWidth="3" />
      <circle cx="66" cy="66" r="7" fill="#1d1d1d" />
      <path d="M44 42 L78 52" stroke="#1d1d1d" strokeWidth="6" strokeLinecap="round" />
      <path d="M100 98 Q116 84 132 98" stroke="#1d1d1d" strokeWidth="5" fill="none" strokeLinecap="round" />
      {mood === 'happy' && <path d="M46 52 Q52 46 58 52" stroke="#1d1d1d" strokeWidth="3" fill="none" />}
      <path d="M92 20 L100 6 L108 20" fill="#ffc04d" stroke="#c4541a" strokeWidth="3" />
      <path d="M134 112 L120 128 L144 124 Z" fill="#ffc04d" stroke="#c4541a" strokeWidth="3" />
    </svg>
  );
}
