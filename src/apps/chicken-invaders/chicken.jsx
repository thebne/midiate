import React from 'react'

// ivory, ebony and red, like everything else
export default React.memo(function Chicken({ className }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* comb */}
      <path fill="#c4262e" d="M22 17c-3-5 1-10 5-7 0-6 8-7 9-1 5-3 9 2 6 8z" />
      {/* body and wings */}
      <path fill="#fdfaf2" stroke="#1d1a1b" strokeOpacity=".5" strokeWidth="1.2"
        d="M32 14c9 0 13 7 13 15 6 2 13 0 17-5 1 12-6 21-15 24-4 6-9 8-15 8s-11-2-15-8C8 45 1 36 2 24c4 5 11 7 17 5 0-8 4-15 13-15z" />
      <path fill="#c4262e" d="M29 35.5h6c1 5-1 8-3 8s-4-3-3-8z" />
      {/* face */}
      <circle cx="26.5" cy="26" r="2.2" fill="#1d1a1b" />
      <circle cx="37.5" cy="26" r="2.2" fill="#1d1a1b" />
      <path fill="#1d1a1b" d="M27.5 30h9L32 36.5z" />
      {/* feet */}
      <path fill="none" stroke="#8f8a86" strokeWidth="2" strokeLinecap="round"
        d="M27 56v5m-3 1 3-2 3 2M37 56v5m-3 1 3-2 3 2" />
    </svg>
  )
})
