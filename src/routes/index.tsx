import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArsepatBrand } from "@/components/ArsepatLogo";
import { isAuthenticated, setAuthenticated } from "@/lib/player";
import { consumeSessionNotice } from "@/lib/session";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "30 — Tiga Puluhan · Kode Akses" },
      { name: "description", content: "Game kartu Tiga Puluhan multiplayer realtime. Masukkan kode akses untuk mulai bermain bareng teman." },
      { property: "og:title", content: "30 — Tiga Puluhan" },
      { property: "og:description", content: "Game kartu multiplayer realtime by Arsepat. Kumpulkan kartu, jangan melebihi 30!" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://tigapuluh.web.id/" },
      { property: "og:image", content: "https://tigapuluh.web.id/og-image.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://tigapuluh.web.id/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://tigapuluh.web.id/" }],
  }),
  component: Gateway,
});

function Gateway() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const n = consumeSessionNotice();
    if (n) setNotice(n);
    else if (isAuthenticated()) navigate({ to: "/lobby", replace: true });
  }, [navigate]);


  if (!mounted) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = code.trim();
    try {
      const { verifyAccessCode } = await import("@/lib/game.functions");
      await verifyAccessCode({ data: { code: trimmed } });
      setAuthenticated(trimmed);
      navigate({ to: "/lobby", replace: true });
    } catch {
      setError(true);
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <ArsepatBrand />
        </div>

        <h1
          className="text-center font-black leading-none"
          style={{ fontSize: 90, letterSpacing: "-0.06em" }}
        >
          3<span style={{ color: "#d4af37" }}>0</span>
        </h1>
        <p className="mt-2 text-center text-sm font-bold uppercase tracking-wider text-muted-foreground">
          Tiga Puluhan
        </p>
        <p className="mt-1 text-center text-sm text-foreground/70">
          Kumpulkan kartu, jangan melebihi 30
        </p>

        <form onSubmit={submit} className="mt-10 space-y-3">
          {notice && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {notice}
            </div>
          )}
          <label className="section-label block">Kode Akses</label>
          <input
            type="password"
            autoFocus

            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(false);
            }}
            placeholder="Masukkan kode akses"
            className="text-input"
          />
          {error && (
            <p className="text-sm text-destructive">Kode salah, coba lagi</p>
          )}
          <button type="submit" className="btn-primary w-full">
            Masuk →
          </button>
          <p className="text-center text-xs text-muted-foreground">
            Kode disimpan otomatis · tidak perlu diulang
          </p>
        </form>
      </div>
    </div>
  );
}
