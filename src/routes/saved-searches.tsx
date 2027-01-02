import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bookmark, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/EmptyState";

type Sector = "all" | "market" | "services" | "rental" | "transport";
type SavedSearch = {
  id: string;
  title: string;
  query: string;
  sector: Sector;
  city: string;
  createdAt: string;
};

const STORAGE_KEY = "timinit:saved-searches:v1";
const sectors: { value: Sector; label: string }[] = [
  { value: "all", label: "كل المجالات" },
  { value: "market", label: "المنتجات" },
  { value: "services", label: "الخدمات" },
  { value: "rental", label: "التأجير" },
  { value: "transport", label: "النقل والرحلات" },
];

function readSavedSearches(): SavedSearch[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedSearch =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.query === "string" &&
        ["all", "market", "services", "rental", "transport"].includes(item.sector) &&
        typeof item.city === "string" &&
        typeof item.createdAt === "string",
    );
  } catch {
    return [];
  }
}

export const Route = createFileRoute("/saved-searches")({
  head: () => ({
    meta: [
      { title: "عمليات البحث المحفوظة | TIMINIT" },
      { name: "description", content: "احفظ عمليات البحث المتكررة وافتحها بسرعة في TIMINIT." },
    ],
  }),
  component: SavedSearchesPage,
});

function SavedSearchesPage() {
  const [items, setItems] = useState<SavedSearch[]>([]);
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState({ title: "", query: "", sector: "all" as Sector, city: "" });

  useEffect(() => {
    setItems(readSavedSearches());
    setReady(true);
  }, []);

  function persist(next: SavedSearch[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setItems(next);
    } catch {
      toast.error("تعذر حفظ البحث على هذا الجهاز. تحقق من مساحة المتصفح.");
    }
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = form.title.trim();
    const query = form.query.trim();
    const city = form.city.trim();
    if (title.length < 2 || title.length > 60) {
      toast.error("اكتب اسماً للبحث من حرفين إلى 60 حرفاً");
      return;
    }
    if (query.length > 100 || city.length > 80) {
      toast.error("عبارة البحث أو المدينة أطول من الحد المسموح");
      return;
    }
    if (items.length >= 30) {
      toast.error("وصلت إلى الحد الأقصى: 30 عملية بحث محفوظة");
      return;
    }
    const next: SavedSearch = {
      id:
        globalThis.crypto?.randomUUID?.() ??
        `saved-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title,
      query,
      sector: form.sector,
      city,
      createdAt: new Date().toISOString(),
    };
    persist([next, ...items]);
    setForm({ title: "", query: "", sector: "all", city: "" });
    toast.success("تم حفظ عملية البحث على هذا الجهاز");
  }

  function remove(id: string) {
    persist(items.filter((item) => item.id !== id));
    toast.success("تم حذف البحث المحفوظ");
  }

  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
          <Bookmark className="size-6" />
        </span>
        <div>
          <p className="text-xs font-bold text-primary">TIMINIT DISCOVERY</p>
          <h1 className="text-2xl font-extrabold sm:text-3xl">عمليات البحث المحفوظة</h1>
        </div>
      </div>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
        احتفظ بعمليات البحث التي تستخدمها كثيراً، ثم افتح نتائجها مباشرة دون إعادة إدخال الفلاتر.
        تحفظ هذه القائمة محلياً على جهازك ولا تُرسل إلى الخادم.
      </p>

      <form onSubmit={save} className="surface-card mt-7 grid gap-4 rounded-2xl p-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <Label htmlFor="saved-title">اسم يسهل تذكره</Label>
          <Input
            id="saved-title"
            className="mt-2"
            maxLength={60}
            required
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="مثال: شقق للإيجار في نواكشوط"
          />
        </div>
        <div>
          <Label htmlFor="saved-query">كلمات البحث (اختياري)</Label>
          <Input
            id="saved-query"
            className="mt-2"
            maxLength={100}
            value={form.query}
            onChange={(event) => setForm({ ...form, query: event.target.value })}
            placeholder="اسم المنتج أو الخدمة"
          />
        </div>
        <div>
          <Label htmlFor="saved-city">المدينة (اختياري)</Label>
          <Input
            id="saved-city"
            className="mt-2"
            maxLength={80}
            value={form.city}
            onChange={(event) => setForm({ ...form, city: event.target.value })}
            placeholder="نواكشوط"
          />
        </div>
        <div>
          <Label htmlFor="saved-sector">المجال</Label>
          <select
            id="saved-sector"
            value={form.sector}
            onChange={(event) => setForm({ ...form, sector: event.target.value as Sector })}
            className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {sectors.map((sector) => (
              <option key={sector.value} value={sector.value}>
                {sector.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <Button type="submit" className="w-full">
            <Bookmark className="size-4" /> حفظ البحث
          </Button>
        </div>
      </form>

      <div className="mt-8 flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">قائمتك ({items.length}/30)</h2>
        <Button asChild variant="outline" size="sm">
          <Link to="/discover">
            <Search className="size-4" /> اكتشف الخدمات
          </Link>
        </Button>
      </div>
      {!ready ? (
        <div className="mt-4 rounded-2xl border p-6 text-sm text-muted-foreground">
          جارٍ تحميل عمليات البحث...
        </div>
      ) : items.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={Bookmark}
            title="لا توجد عمليات بحث محفوظة"
            description="أضف أول بحث تستخدمه باستمرار، وسيبقى متاحاً على هذا الجهاز."
          />
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.id}
              className="surface-card flex items-center justify-between gap-3 rounded-2xl p-4"
            >
              <div className="min-w-0">
                <h3 className="truncate font-bold">{item.title}</h3>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {[
                    item.query,
                    sectors.find((sector) => sector.value === item.sector)?.label,
                    item.city,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {new Date(item.createdAt).toLocaleDateString("ar-MR")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button asChild size="sm">
                  <Link
                    to="/discover"
                    search={{ q: item.query, sector: item.sector, city: item.city }}
                  >
                    فتح
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`حذف ${item.title}`}
                  onClick={() => remove(item.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
