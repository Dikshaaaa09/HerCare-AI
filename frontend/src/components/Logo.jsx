export default function Logo({ dark = false }) {
  return (
    <div className="brand-mark" aria-label="HerCare AI logo">
      <svg viewBox="0 0 64 64" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="brandGradient" x1="0%" x2="100%" y1="0%" y2="100%">
            <stop offset="0%" stopColor={dark ? '#d9b7ff' : '#f7d4dc'} />
            <stop offset="100%" stopColor={dark ? '#7f6ee8' : '#8d71e6'} />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill="rgba(255,255,255,0.2)" />
        <path
          d="M32 46C24 41 15 34 15 24C15 19 18 14 23 14C27 14 30 16 32 19C34 16 37 14 41 14C46 14 49 19 49 24C49 34 40 41 32 46Z"
          fill="url(#brandGradient)"
        />
        <path d="M26 28C29 22 38 23 40 28" stroke={dark ? '#fff' : '#5d4fa8'} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <path d="M32 19V41" stroke={dark ? '#fff' : '#5d4fa8'} strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </div>
  )
}
