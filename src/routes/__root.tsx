import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";
import appCss from "../styles.css?url";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";

function NotFoundComponent() {
  return (
    <div className="section-shell flex min-h-[65vh] flex-col items-center justify-center text-center">
      <span className="font-latin text-8xl font-extrabold text-secondary">404</span>
      <h1 className="mt-4 text-2xl font-bold">هذه الصفحة غير موجودة</h1>
      <p className="mt-2 text-muted-foreground">ربما تغيّر الرابط أو كتبته بشكل غير صحيح.</p>
      <Link
        to="/"
        className="mt-6 rounded-lg bg-primary px-5 py-3 font-bold text-primary-foreground"
      >
        العودة للرئيسية
      </Link>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="section-shell flex min-h-[65vh] flex-col items-center justify-center text-center">
      <h1 className="text-2xl font-bold">تعذر تحميل الصفحة</h1>
      <p className="mt-3 text-muted-foreground">تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.</p>
      <button
        onClick={() => {
          router.invalidate();
          reset();
        }}
        className="mt-6 rounded-lg bg-primary px-5 py-3 font-bold text-primary-foreground"
      >
        إعادة المحاولة
      </button>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "TIMINIT | منصة الخدمات الذكية" },
      {
        name: "description",
        content: "منصة موريتانية موحدة للسوق والخدمات والحجوزات والتأجير والنقل.",
      },
      { name: "theme-color", content: "#0D5F3C" },
      { property: "og:title", content: "TIMINIT | منصة الخدمات الذكية" },
      { property: "og:description", content: "حساب واحد لكل خدماتك وأعمالك في موريتانيا." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/timinit.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Inter:wght@600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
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
  const router = useRouter();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let disposed = false;

    void navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        const announceUpdate = () => {
          if (!disposed && registration.waiting && navigator.serviceWorker.controller) {
            window.dispatchEvent(new Event("timinit:pwa-update"));
          }
        };

        announceUpdate();
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed") announceUpdate();
          });
        });
        void registration.update().catch(() => undefined);
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
    };
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") queryClient.clear();
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient, router]);

  return (
    <QueryClientProvider client={queryClient}>
      <AppShell>
        <Outlet />
      </AppShell>
      <Toaster position="top-center" richColors dir="rtl" />
    </QueryClientProvider>
  );
}
