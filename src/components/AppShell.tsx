import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  CalendarCheck2,
  Compass,
  Download,
  House,
  Store,
  UserRound,
  Menu,
  X,
  ArrowLeft,
  BusFront,
  Wrench,
  LayoutDashboard,
  Handshake,
  WifiOff,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getInstallAvailability, isAppleMobileDevice } from "@/lib/pwa-capabilities";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform?: string }>;
};

const primaryNavigation = [
  { to: "/", label: "الرئيسية", icon: House },
  { to: "/discover", label: "اكتشف", icon: Compass },
  { to: "/market", label: "السوق", icon: Store },
  { to: "/services", label: "الخدمات", icon: CalendarCheck2 },
  { to: "/rental", label: "التأجير", icon: Wrench },
  { to: "/transport", label: "النقل", icon: BusFront },
  { to: "/brokerage", label: "الوساطة", icon: Handshake },
] as const;

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine,
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(isStandaloneMode);
  const [appleMobile] = useState(
    () => typeof navigator !== "undefined" && isAppleMobileDevice(navigator.userAgent),
  );
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const refreshing = useRef(false);
  const updateRequested = useRef(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const installAvailability = getInstallAvailability({
    standalone,
    canPrompt: Boolean(installPrompt),
    isAppleMobile: appleMobile,
  });

  useEffect(() => {
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setStandalone(true);
      setInstallPrompt(null);
      setInstallHelpOpen(false);
    };
    const handleDisplayModeChange = () => setStandalone(isStandaloneMode());

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    const displayMode = window.matchMedia("(display-mode: standalone)");
    displayMode.addEventListener?.("change", handleDisplayModeChange);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
      displayMode.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, []);

  useEffect(() => {
    const announceUpdate = () => setUpdateAvailable(true);
    const handleControllerChange = () => {
      if (!updateRequested.current || refreshing.current) return;
      refreshing.current = true;
      window.location.reload();
    };
    window.addEventListener("timinit:pwa-update", announceUpdate);
    navigator.serviceWorker?.addEventListener("controllerchange", handleControllerChange);
    return () => {
      window.removeEventListener("timinit:pwa-update", announceUpdate);
      navigator.serviceWorker?.removeEventListener("controllerchange", handleControllerChange);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setInstallHelpOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  const handleInstall = async () => {
    if (!installPrompt) {
      setInstallHelpOpen(true);
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstallHelpOpen(false);
    } catch {
      setInstallHelpOpen(true);
    } finally {
      setInstallPrompt(null);
    }
  };

  const handleUpdate = async () => {
    const registration = await navigator.serviceWorker?.getRegistration("/");
    if (registration?.waiting) {
      updateRequested.current = true;
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
      return;
    }
    setUpdateAvailable(false);
  };

  const accountTo = user ? "/account" : "/auth";
  const mobileNavigation = [
    { to: "/", label: "الرئيسية", icon: House },
    { to: "/market", label: "السوق", icon: Store },
    { to: "/services", label: "الخدمات", icon: CalendarCheck2 },
    { to: "/rental", label: "التأجير", icon: Wrench },
    { to: "/transport", label: "النقل", icon: BusFront },
    { to: accountTo, label: "حسابي", icon: UserRound },
  ];

  return (
    <div className="min-h-screen">
      <a href="#main-content" className="sr-only-focusable">
        تجاوز إلى المحتوى الرئيسي
      </a>
      <div className="hidden border-b bg-primary text-primary-foreground sm:block">
        <div className="section-shell flex h-9 items-center justify-between text-[11px] font-semibold">
          <span>منصة موريتانية تجمع الخدمات والأعمال في مكان واحد</span>
          <span className="flex items-center gap-2 text-primary-foreground/80">
            <span className="size-1.5 rounded-full bg-sun" /> موريتانيا · MRU
          </span>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 shadow-sm shadow-foreground/[0.02] backdrop-blur-xl">
        <div className="section-shell flex min-h-[72px] items-center justify-between gap-3">
          <Logo />
          <nav className="hidden items-center gap-1 xl:flex" aria-label="التنقل الرئيسي">
            {primaryNavigation.map(({ to, label }) => {
              const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  activeOptions={{ exact: to === "/" }}
                  aria-current={active ? "page" : undefined}
                  activeProps={{ className: "bg-secondary text-secondary-foreground" }}
                  className="rounded-xl px-3.5 py-2.5 text-[13px] font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            {installAvailability === "prompt" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleInstall()}
                className="rounded-xl"
              >
                <Download className="size-4" />{" "}
                <span className="hidden sm:inline">تثبيت</span>
              </Button>
            )}
            {installAvailability === "manual" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setInstallHelpOpen((open) => !open)}
                className="rounded-xl"
              >
                <Smartphone className="size-4" />{" "}
                <span className="hidden sm:inline">إضافة للهاتف</span>
              </Button>
            )}
            <Button asChild variant="ghost" className="hidden rounded-xl sm:inline-flex">
              <Link to={user ? "/studio" : "/auth"}>
                {user ? <LayoutDashboard /> : null}
                {user ? "إدارة نشاطك" : "أضف نشاطك"}
              </Link>
            </Button>
            <Button asChild size="sm" className="h-10 rounded-xl px-4 shadow-sm">
              <Link to={accountTo}>
                <UserRound className="size-4" />
                {user ? "حسابي" : "دخول"}
              </Link>
            </Button>
            <button
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              className="grid size-10 place-items-center rounded-xl border bg-card transition-colors hover:bg-muted xl:hidden"
              aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"}
              aria-expanded={menuOpen}
              aria-controls="mobile-primary-navigation"
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav
            id="mobile-primary-navigation"
            className="section-shell grid grid-cols-2 gap-2 border-t py-4 sm:grid-cols-3 xl:hidden"
            aria-label="قائمة الخدمات"
          >
            {primaryNavigation.map(({ to, label, icon: Icon }) => {
              const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? "page" : undefined}
                  activeProps={{ className: "bg-secondary text-secondary-foreground" }}
                  className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm font-bold transition-colors hover:bg-muted"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="size-4 text-primary" />
                    {label}
                  </span>
                  <ArrowLeft className="size-4 opacity-50" />
                </Link>
              );
            })}
            {(
              [
                ["/operations", "طلباتي وحجوزاتي"],
                ["/queues", "الطوابير الرقمية"],
                ["/support", "الدعم والمساعدة"],
                ["/rewards", "المكافآت والنقاط"],
                ["/notifications", "الإشعارات"],
                ["/legal", "السياسات والشروط"],
                ["/download", "تحميل التطبيق مجانًا"],
              ] as const
            ).map(([to, label]) => (
              <Link
                key={to}
                to={to}
                className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm font-bold"
              >
                <span>{label}</span>
                <ArrowLeft className="size-4 opacity-50" />
              </Link>
            ))}
          </nav>
        )}
      </header>

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-amber-300 bg-amber-50 text-amber-950"
        >
          <div className="section-shell flex items-center gap-3 py-3 text-sm">
            <WifiOff className="size-5 shrink-0" />
            <p className="m-0 flex-1 font-semibold">
              أنت غير متصل بالإنترنت. قد لا تتحدث البيانات حتى يعود الاتصال.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="shrink-0 rounded-lg border border-amber-700/30 px-3 py-1.5 font-bold"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      )}

      {updateAvailable && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-primary/20 bg-secondary text-secondary-foreground"
        >
          <div className="section-shell flex items-center gap-3 py-3 text-sm">
            <RefreshCw className="size-5 shrink-0" />
            <p className="m-0 flex-1 font-semibold">يتوفر تحديث جديد لتيمينيت.</p>
            <button
              type="button"
              onClick={() => void handleUpdate()}
              className="shrink-0 rounded-lg bg-primary px-3 py-1.5 font-bold text-primary-foreground"
            >
              تحديث الآن
            </button>
          </div>
        </div>
      )}

      {installHelpOpen && installAvailability === "manual" && (
        <div
          role="dialog"
          aria-label="طريقة إضافة تيمينيت إلى الشاشة الرئيسية"
          className="border-b bg-card"
        >
          <div className="section-shell flex flex-wrap items-start justify-between gap-3 py-4 text-sm">
            <div>
              <p className="font-extrabold">إضافة تيمينيت إلى الشاشة الرئيسية</p>
              <p className="mt-1 text-muted-foreground">
                في Safari على iPhone أو iPad: اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInstallHelpOpen(false)}
              aria-label="إغلاق التعليمات"
              className="rounded-lg border px-3 py-1.5 font-bold"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="min-h-[55vh] pb-24 md:pb-0">
        {children}
      </main>

      <footer className="mt-16 bg-foreground text-background">
        <div className="section-shell grid gap-9 py-11 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr] lg:py-14">
          <div>
            <Logo inverse />
            <p className="mt-5 max-w-sm text-sm leading-8 text-background/65">
              منظومة رقمية موريتانية تربط العملاء بأصحاب الأعمال ومقدمي الخدمات، وتسهّل إدارة الطلبات
              والحجوزات والرحلات من حساب واحد.
            </p>
          </div>
          <div>
            <h2 className="font-extrabold">استكشف المنصة</h2>
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm text-background/70">
              <Link to="/market" className="hover:text-background">
                السوق
              </Link>
              <Link to="/services" className="hover:text-background">
                الخدمات
              </Link>
              <Link to="/rental" className="hover:text-background">
                التأجير
              </Link>
              <Link to="/transport" className="hover:text-background">
                النقل والرحلات
              </Link>
              <Link to="/discover" className="hover:text-background">
                اكتشف
              </Link>
              <Link to="/studio" className="hover:text-background">
                إدارة النشاط
              </Link>
            </div>
          </div>
          <div>
            <h2 className="font-extrabold">حسابك والثقة</h2>
            <div className="mt-4 flex flex-col gap-3 text-sm text-background/70">
              <Link to="/account" className="hover:text-background">
                حسابي
              </Link>
              <Link to="/referrals" className="hover:text-background">
                الإحالات والدعوات
              </Link>
              <Link to="/operations" className="hover:text-background">
                طلباتي وحجوزاتي
              </Link>
              <Link to="/queues" className="hover:text-background">
                الطوابير الرقمية
              </Link>
              <Link to="/support" className="hover:text-background">
                الدعم والمساعدة
              </Link>
              <Link to="/rewards" className="hover:text-background">
                المكافآت والنقاط
              </Link>
              <Link to="/notifications" className="hover:text-background">
                الإشعارات
              </Link>
              <Link to="/legal" className="hover:text-background">
                الشروط والخصوصية
              </Link>
              <Link to="/download" className="hover:text-background">
                تحميل التطبيق مجانًا
              </Link>
              <span className="text-background/50">موريتانيا · MRU</span>
            </div>
          </div>
        </div>
        <div className="border-t border-background/10 py-5">
          <div className="section-shell flex flex-col items-center justify-between gap-2 text-center text-[11px] text-background/50 sm:flex-row">
            <span>© {new Date().getFullYear()} TIMINIT — منصة الخدمات الذكية</span>
            <span>صُممت لتناسب احتياجات السوق الموريتاني</span>
          </div>
        </div>
      </footer>

      <nav
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 grid grid-cols-6 rounded-2xl border border-border/80 bg-card/95 p-1.5 shadow-[0_12px_40px_-12px_rgba(0,0,0,.28)] backdrop-blur-xl md:hidden"
        aria-label="التنقل السريع"
      >
        {mobileNavigation.map(({ to, label, icon: Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-extrabold transition-colors",
                active
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-[19px]" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
