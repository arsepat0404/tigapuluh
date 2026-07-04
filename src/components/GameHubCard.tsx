export function GameHubCard({ compact = false }: { compact?: boolean }) {
  return (
    <a
      href="https://tigapuluh.web.id"
      target="_blank"
      rel="noreferrer noopener"
      className="block surface-card hover:border-[var(--color-border-2)] transition-colors"
    >
      <div className="mb-3 overflow-hidden rounded-md border border-[var(--color-border-2)] bg-[var(--color-background-2)]">
        <div className="flex items-center gap-1.5 border-b border-[var(--color-border-2)] px-2 py-1.5">
          <span className="h-2 w-2 rounded-full bg-red-500" />
          <span className="h-2 w-2 rounded-full bg-yellow-500" />
          <span className="h-2 w-2 rounded-full bg-green-500" />
          <span className="ml-2 truncate text-[10px] text-muted-foreground">
            arsepat-game.web.id
          </span>
        </div>
        <div className={`grid grid-cols-3 gap-1 ${compact ? "p-1.5" : "p-2"}`}>
          <div
            className={`${compact ? "aspect-[4/2]" : "aspect-video"} rounded grid place-items-center text-[9px] font-bold text-white/90`}
            style={{ background: "linear-gradient(135deg, #08001a, #6600ff)" }}
          >
            Neon Drift
          </div>
          <div
            className={`${compact ? "aspect-[4/2]" : "aspect-video"} rounded grid place-items-center text-[9px] font-bold text-white/90`}
            style={{ background: "linear-gradient(135deg, #0a0e00, #c8e600)" }}
          >
            SkeBer
          </div>
          <div
            className={`${compact ? "aspect-[4/2]" : "aspect-video"} rounded grid place-items-center text-[9px] font-bold text-white/90`}
            style={{ background: "linear-gradient(135deg, #140800, #c88000)" }}
          >
            Tekongan
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-foreground">✦ Arsepat Game Hub</h3>
        <span className="text-xs font-bold" style={{ color: "#d4af37" }}>
          Buka di sini →
        </span>
      </div>
      <p className="mt-1 text-sm text-foreground/80">
        Masih banyak game seru lainnya yang menunggumu!
      </p>
      {!compact && (
        <p className="mt-1 text-xs text-muted-foreground">
          Dari tebak-tebakan hingga party game — semua seru dimainkan bareng teman.
        </p>
      )}
    </a>
  );
}
