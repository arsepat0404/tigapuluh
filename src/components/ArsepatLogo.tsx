export function ArsepatLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-label="Arsepat"
      role="img"
    >
      <path
        d="M20 6 L34 32 L6 32 Z"
        fill="#0d1028"
        stroke="#d4af37"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <text
        x="20"
        y="27"
        fontFamily="Inter, system-ui, sans-serif"
        fontSize="14"
        fontWeight="900"
        textAnchor="middle"
        fill="#d4af37"
      >
        A
      </text>
    </svg>
  );
}

export function ArsepatBrand({ size = 22 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2">
      <ArsepatLogo size={size} />
      <span
        className="text-xs font-bold"
        style={{ letterSpacing: "0.08em", color: "#3a4060" }}
      >
        ARSEPAT
      </span>
    </div>
  );
}
