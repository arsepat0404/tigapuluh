import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Footer } from "@/components/Footer";
import { OfflineBanner } from "@/components/OfflineBanner";

function NotFoundComponent() {
  return (
    <div className="flex flex-1 items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-black" style={{ color: "#d4af37" }}>404</h1>
        <h2 className="mt-3 text-xl font-semibold">Halaman tidak ditemukan</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Mungkin kode room sudah tidak aktif.
        </p>
        <div className="mt-6">
          <Link to="/lobby" className="btn-primary inline-block">
            Ke Lobby
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex flex-1 items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Terjadi kesalahan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Coba muat ulang halaman ini.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn-primary"
          >
            Coba lagi
          </button>
          <a href="/" className="btn-outline-muted">Ke Home</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "30 — Tiga Puluhan" },
      { name: "description", content: "Game kartu Tiga Puluhan. Kumpulkan kartu, jangan melebihi 30!" },
      { name: "theme-color", content: "#0b0d14" },
      { property: "og:title", content: "30 — Tiga Puluhan" },
      { property: "og:description", content: "Game kartu Tiga Puluhan. Kumpulkan kartu, jangan melebihi 30!" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "30 — Tiga Puluhan" },
      { name: "twitter:description", content: "Game kartu Tiga Puluhan. Kumpulkan kartu, jangan melebihi 30!" },
      { property: "og:image", content: "https://tigapuluh.web.id/og-image.jpg" },
      { name: "twitter:image", content: "https://tigapuluh.web.id/og-image.jpg" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/icon-192.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/icon-192.svg" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
        <OfflineBanner />
        <main className="flex flex-1 flex-col">
          <Outlet />
        </main>
        <Footer />
      </div>
    </QueryClientProvider>
  );
}
