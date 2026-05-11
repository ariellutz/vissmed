import { useId } from "react";

export default function HeaderLine() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const fadeId = `digi-fade-${uid}`;
  const maskId = `digi-mask-${uid}`;
  return (
    <svg
      aria-hidden="true"
      className="absolute bottom-0 left-0 right-0 w-full h-3 pointer-events-none"
      viewBox="0 0 1200 12"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={fadeId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="15%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="85%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <mask id={maskId}>
          <rect width="1200" height="12" fill={`url(#${fadeId})`} />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`} strokeLinecap="round">
        <line x1="0" y1="6" x2="540" y2="6" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="4 6" />
        <line x1="660" y1="6" x2="1200" y2="6" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="4 6" />
        <path
          d="M540 6 L 555 6 L 562 1.5 L 569 10.5 L 576 6 L 590 6 L 600 0.5 L 610 11.5 L 620 6 L 631 6 L 638 1.5 L 645 10.5 L 652 6 L 660 6"
          fill="none"
          stroke="#4a9f91"
          strokeWidth="1.25"
          style={{ filter: "drop-shadow(0 0 3px rgba(92,196,179,0.9))" }}
        />
        <g stroke="#94a3b8" strokeWidth="1" opacity="0.45">
          {Array.from({ length: 60 }).map((_, i) => {
            const x = i * 20 + 4;
            if (x > 520 && x < 680) return null;
            return <line key={i} x1={x} y1="4" x2={x} y2="8" />;
          })}
        </g>
        {[120, 280, 380, 820, 980, 1080].map((x, i) => (
          <circle
            key={i}
            cx={x}
            cy="6"
            r="1.6"
            fill="#4a9f91"
            style={{ filter: "drop-shadow(0 0 2px rgba(74,159,145,0.9))" }}
          />
        ))}
      </g>
    </svg>
  );
}
