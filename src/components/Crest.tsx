/** A plain shield emblem for the guild (original artwork, not a Blizzard asset). */
export function Crest({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 40 46" aria-hidden="true">
      <path d="M20 2 37 8v14c0 11-7.5 18.5-17 22C10.5 40.5 3 33 3 22V8z" fill="#5c120e" stroke="#e9b44c" strokeWidth="2" />
      <path d="M20 9v29M11 16l18 14M29 16 11 30" stroke="#e9b44c" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
