export default function Logo({ size = 50, className = "" }) {
  return (
    <div className={`cs-logo ${className}`} style={{ width: size, height: size, display: 'inline-block' }}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
        <defs>
          <linearGradient id="logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="50%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          <linearGradient id="logo-glow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="45" fill="none" stroke="url(#logo-glow)" strokeWidth="2" strokeDasharray="4 3" opacity="0.7" />
        <path d="M 50,22 L 73,38 L 73,62 L 50,78 L 27,62 L 27,38 Z" fill="none" stroke="url(#logo-grad)" strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="50" cy="50" r="14" fill="url(#logo-grad)" />
        <circle cx="50" cy="22" r="6" fill="#a855f7" />
        <circle cx="73" cy="38" r="6" fill="#3b82f6" />
        <circle cx="73" cy="62" r="6" fill="#6366f1" />
        <circle cx="50" cy="78" r="6" fill="#ec4899" />
        <circle cx="27" cy="62" r="6" fill="#3b82f6" />
        <circle cx="27" cy="38" r="6" fill="#a855f7" />
        <circle cx="50" cy="50" r="6" fill="#ffffff" opacity="0.9" />
      </svg>
    </div>
  );
}
