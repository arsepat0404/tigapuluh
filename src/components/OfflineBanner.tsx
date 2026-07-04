import { useEffect, useState } from "react";

/**
 * Device-level internet connectivity banner using navigator.onLine.
 * Different from ConnectionBanner (which tracks Supabase channel status).
 */
export function OfflineBanner() {
  const [mounted, setMounted] = useState(false);
  const [online, setOnline] = useState(true);
  const [justBack, setJustBack] = useState(false);

  useEffect(() => {
    setMounted(true);
    setOnline(navigator.onLine);
    const goOnline = () => {
      setOnline(true);
      setJustBack(true);
      const t = setTimeout(() => setJustBack(false), 2000);
      return () => clearTimeout(t);
    };
    const goOffline = () => {
      setOnline(false);
      setJustBack(false);
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  if (!mounted || (online && !justBack)) return null;

  const isOffline = !online;
  return (
    <div
      role="status"
      className="fixed left-0 right-0 top-0 z-[60] px-3 py-2 text-center text-xs font-extrabold banner-slide"
      style={{
        background: isOffline ? "rgba(224,85,85,0.95)" : "rgba(76,175,125,0.95)",
        color: "#fff",
        pointerEvents: "none",
      }}
    >
      {isOffline
        ? "Tidak ada koneksi internet — mencoba menyambung kembali..."
        : "Tersambung ✓"}
    </div>
  );
}
