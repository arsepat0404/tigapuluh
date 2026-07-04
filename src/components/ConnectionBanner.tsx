import type { ConnectionStatus } from "@/hooks/useReconnect";

export function ConnectionBanner({
  status,
  remaining,
  justReconnected,
}: {
  status: ConnectionStatus;
  remaining: number;
  justReconnected: boolean;
}) {
  if (justReconnected) {
    return (
      <div
        className="banner-slide rounded-md border px-3 py-2 text-xs font-bold"
        style={{ borderColor: "#4caf7d", color: "#4caf7d", background: "rgba(76,175,125,0.1)" }}
      >
        Tersambung kembali ✓
      </div>
    );
  }
  if (status !== "connected") {
    return (
      <div
        className="banner-slide rounded-md border px-3 py-2 text-xs font-bold"
        style={{ borderColor: "#e89b3c", color: "#e89b3c", background: "rgba(232,155,60,0.1)" }}
      >
        Koneksi terputus — menyambung kembali... ({remaining}s)
      </div>
    );
  }
  return null;
}
