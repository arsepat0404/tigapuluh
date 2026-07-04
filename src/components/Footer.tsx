export function Footer() {
  return (
    <footer
      className="shrink-0 border-t px-4 py-3 text-center text-xs text-muted-foreground"
      style={{
        background: "#0b0d14",
        borderColor: "#252d4a",
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
      }}
    >
      Dikembangkan oleh{" "}
      <span className="font-bold" style={{ color: "#d4af37" }}>
        Arsepat
      </span>
    </footer>
  );
}
