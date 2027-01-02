import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";
import {
  Bell,
  BellRing,
  CheckCheck,
  Clock3,
  MapPin,
  Plus,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { notificationCenterQuery } from "@/lib/queries";
import {
  createReminder,
  notificationAction,
  saveNotificationPreferences,
  setReminderStatus,
} from "@/lib/notifications.functions";
import { formatDate } from "@/lib/format";
import { filterReminderList, getReminderBucket } from "@/lib/reminder-management";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/notifications")({
  validateSearch: z.object({ tab: z.string().optional().default("all") }),
  loader: ({ context }) => context.queryClient.ensureQueryData(notificationCenterQuery()),
  head: () => ({
    meta: [
      { title: "الإشعارات والتذكيرات | TIMINIT" },
      {
        name: "description",
        content: "مركز إشعارات TIMINIT والتذكيرات اليدوية وتفضيلات القنوات وساعات الهدوء.",
      },
      { property: "og:title", content: "TIMINIT Notifications" },
      { property: "og:description", content: "كل التنبيهات والتذكيرات في مركز واحد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NotificationsPage,
});
function NotificationsPage() {
  const { data } = useSuspenseQuery(notificationCenterQuery());
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const action = useServerFn(notificationAction);
  const create = useServerFn(createReminder);
  const save = useServerFn(saveNotificationPreferences);
  const setStatus = useServerFn(setReminderStatus);
  const [reminder, setReminder] = useState({
    title: "",
    description: "",
    remind_at: "",
    recurrence: "none" as "none" | "daily" | "weekly" | "monthly",
  });
  const [notificationSearch, setNotificationSearch] = useState("");
  const [reminderFilter, setReminderFilter] = useState<
    "active" | "overdue" | "upcoming" | "completed" | "cancelled"
  >("active");
  const [reminderBusy, setReminderBusy] = useState<string | null>(null);
  const [notificationSort, setNotificationSort] = useState<"newest" | "priority">("newest");
  const [preferences, setPreferences] = useState<
    Omit<NonNullable<typeof data.preferences>, "user_id" | "updated_at">
  >(
    data.preferences ?? {
      operations_enabled: true,
      financial_enabled: true,
      appointments_enabled: true,
      marketing_enabled: false,
      browser_enabled: false,
      email_enabled: false,
      whatsapp_enabled: false,
      quiet_start: null,
      quiet_end: null,
      timezone: "GMT",
      reminder_offsets_minutes: [1440, 60],
    },
  );
  const priorityRank = { critical: 0, important: 1, normal: 2, marketing: 3 } as const;
  const notifications = data.notifications
    .filter((item) => {
      const tabMatch =
        tab === "all" ||
        (tab === "unread"
          ? !item.read_at
          : tab === "important"
            ? item.priority === "critical" || item.priority === "important"
            : tab === "loyalty"
              ? item.category === "loyalty" || item.kind === "loyalty"
              : item.category === tab);
      const term = notificationSearch.trim().toLocaleLowerCase();
      const searchMatch =
        !term ||
        `${item.title} ${item.body} ${item.category} ${item.kind}`
          .toLocaleLowerCase()
          .includes(term);
      return tabMatch && searchMatch;
    })
    .sort((a, b) =>
      notificationSort === "priority"
        ? (priorityRank[a.priority as keyof typeof priorityRank] ?? 2) -
            (priorityRank[b.priority as keyof typeof priorityRank] ?? 2) ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        : new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  const reminderNow = new Date();
  const visibleReminders = filterReminderList(data.reminders, reminderFilter, reminderNow);
  const reminderCounts = {
    active: data.reminders.filter((item) => item.status === "active").length,
    overdue: data.reminders.filter((item) => getReminderBucket(item, reminderNow) === "overdue")
      .length,
    upcoming: data.reminders.filter((item) => getReminderBucket(item, reminderNow) === "upcoming")
      .length,
    completed: data.reminders.filter((item) => item.status === "completed").length,
    cancelled: data.reminders.filter((item) => item.status === "cancelled").length,
  };
  const unread = data.notifications.filter((x) => !x.read_at).length;
  async function runAction(type: "read" | "readAll" | "hide", id?: string) {
    try {
      await action({ data: { action: type, id } });
      await queryClient.invalidateQueries({ queryKey: ["notification-center"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر التحديث");
    }
  }
  async function addReminder(event: React.FormEvent) {
    event.preventDefault();
    try {
      const remindAt = new Date(reminder.remind_at);
      if (!Number.isFinite(remindAt.getTime()) || remindAt.getTime() <= Date.now()) {
        toast.error("اختر موعداً مستقبلياً للتذكير");
        return;
      }
      await create({
        data: {
          ...reminder,
          remind_at: remindAt.toISOString(),
          location_enabled: false,
          latitude: null,
          longitude: null,
          radius_meters: 250,
        },
      });
      toast.success("تم إنشاء التذكير");
      setReminder({ title: "", description: "", remind_at: "", recurrence: "none" });
      queryClient.invalidateQueries({ queryKey: ["notification-center"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر إنشاء التذكير");
    }
  }
  async function updateReminder(id: string, status: "active" | "completed" | "cancelled") {
    if (reminderBusy) return;
    setReminderBusy(id);
    try {
      await setStatus({ data: { id, status } });
      await queryClient.invalidateQueries({ queryKey: ["notification-center"] });
      toast.success("تم تحديث حالة التذكير");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تحديث التذكير");
    } finally {
      setReminderBusy(null);
    }
  }
  async function savePreferences() {
    try {
      await save({ data: preferences });
      toast.success("تم حفظ التفضيلات");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر الحفظ");
    }
  }
  async function enableBrowser() {
    if (!("Notification" in window)) {
      toast.error("المتصفح لا يدعم الإشعارات");
      return;
    }
    const permission = await Notification.requestPermission();
    setPreferences((old) => ({ ...old, browser_enabled: permission === "granted" }));
    if (permission === "granted") {
      new Notification("TIMINIT", { body: "تم تفعيل إشعارات هذا المتصفح", icon: "/timinit.svg" });
      toast.success(
        "تم منح إذن المتصفح على هذا الجهاز. الإرسال في الخلفية عند إغلاق الصفحة يحتاج إعداد Push مستقل لم يُفعّل بعد.",
      );
    }
  }
  const tabs = [
    { id: "all", label: "الكل" },
    { id: "unread", label: `غير المقروءة (${unread})` },
    { id: "important", label: "المهمة والعاجلة" },
    { id: "loyalty", label: "المالية والنقاط" },
    { id: "operations", label: "العمليات" },
    { id: "appointments", label: "المواعيد" },
    { id: "support", label: "الدعم" },
    { id: "marketing", label: "العروض" },
    { id: "reminders", label: "التذكيرات" },
    { id: "settings", label: "الإعدادات" },
  ];
  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-bold text-primary">TIMINIT NOTIFICATIONS</p>
          <h1 className="mt-2 text-3xl font-extrabold">مركز الإشعارات</h1>
        </div>
        {unread > 0 && (
          <Button variant="outline" onClick={() => runAction("readAll")}>
            <CheckCheck />
            تحديد الكل كمقروء
          </Button>
        )}
      </div>
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => navigate({ search: { tab: item.id } })}
            className={`shrink-0 rounded-xl px-4 py-2 text-sm font-bold ${tab === item.id ? "bg-primary text-primary-foreground" : "border bg-card"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {!["reminders", "settings"].includes(tab) && (
        <div className="surface-card mt-4 grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-end">
          <div>
            <Label htmlFor="notification-search">ابحث في الإشعارات الظاهرة</Label>
            <div className="relative mt-2">
              <Search className="absolute right-3 top-3 size-4 text-muted-foreground" />
              <Input
                id="notification-search"
                value={notificationSearch}
                onChange={(event) => setNotificationSearch(event.target.value)}
                maxLength={100}
                placeholder="عنوان الإشعار أو نصه..."
                className="pr-9"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="notification-sort">ترتيب الإشعارات</Label>
            <select
              id="notification-sort"
              value={notificationSort}
              onChange={(event) =>
                setNotificationSort(event.target.value as typeof notificationSort)
              }
              className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="newest">الأحدث أولاً</option>
              <option value="priority">الأهم أولاً</option>
            </select>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            البحث والفرز يطبّقان على آخر 100 إشعار محمّل في المركز.
          </p>
        </div>
      )}
      {!["reminders", "settings"].includes(tab) && (
        <div className="mt-6 space-y-3">
          {notifications.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center">
              <Bell className="mx-auto text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">لا توجد إشعارات في هذا القسم.</p>
            </div>
          ) : (
            notifications.map((item) => (
              <article
                key={item.id}
                className={`surface-card rounded-2xl p-4 ${!item.read_at ? "border-primary" : ""}`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1 size-2 shrink-0 rounded-full ${item.priority === "critical" ? "bg-destructive" : "bg-primary"}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.action_url?.startsWith("/") &&
                      !item.action_url.startsWith("//") &&
                      !item.action_url.startsWith("/\\") ? (
                        <a
                          href={item.action_url}
                          onClick={() => {
                            if (!item.read_at) void runAction("read", item.id);
                          }}
                          className="font-bold text-primary underline-offset-4 hover:underline"
                        >
                          {item.title}
                        </a>
                      ) : (
                        <h2 className="font-bold">{item.title}</h2>
                      )}
                      {item.priority === "critical" || item.priority === "important" ? (
                        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold text-destructive">
                          {item.priority === "critical" ? "عاجل" : "مهم"}
                        </span>
                      ) : null}
                      {!item.read_at && (
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold">
                          جديد
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.body}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatDate(item.created_at)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {!item.read_at && (
                      <button
                        onClick={() => runAction("read", item.id)}
                        className="grid size-8 place-items-center rounded-lg hover:bg-muted"
                        aria-label="تحديد كمقروء"
                      >
                        <CheckCheck className="size-4" />
                      </button>
                    )}
                    <button
                      onClick={() => runAction("hide", item.id)}
                      className="grid size-8 place-items-center rounded-lg hover:bg-muted"
                      aria-label="إخفاء الإشعار"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}
      {tab === "reminders" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[360px_1fr]">
          <form onSubmit={addReminder} className="surface-card h-fit rounded-2xl p-5">
            <Plus className="text-primary" />
            <h2 className="mt-3 font-extrabold">تذكير جديد</h2>
            <div className="mt-4 space-y-3">
              <div>
                <Label>العنوان</Label>
                <Input
                  required
                  value={reminder.title}
                  onChange={(e) => setReminder({ ...reminder, title: e.target.value })}
                  className="mt-2"
                />
              </div>
              <div>
                <Label>التاريخ والوقت</Label>
                <Input
                  type="datetime-local"
                  required
                  value={reminder.remind_at}
                  onChange={(e) => setReminder({ ...reminder, remind_at: e.target.value })}
                  className="mt-2"
                />
              </div>
              <div>
                <Label>التكرار</Label>
                <select
                  value={reminder.recurrence}
                  onChange={(e) =>
                    setReminder({
                      ...reminder,
                      recurrence: e.target.value as typeof reminder.recurrence,
                    })
                  }
                  className="mt-2 h-9 w-full rounded-md border bg-background px-3"
                >
                  <option value="none">دون تكرار</option>
                  <option value="daily">يومي</option>
                  <option value="weekly">أسبوعي</option>
                  <option value="monthly">شهري</option>
                </select>
              </div>
              <div>
                <Label>الوصف</Label>
                <Input
                  value={reminder.description}
                  onChange={(e) => setReminder({ ...reminder, description: e.target.value })}
                  className="mt-2"
                />
              </div>
              <Button className="w-full">إنشاء التذكير</Button>
            </div>
          </form>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["active", `النشطة (${reminderCounts.active})`],
                  ["overdue", `المتأخرة (${reminderCounts.overdue})`],
                  ["upcoming", `القادمة (${reminderCounts.upcoming})`],
                  ["completed", `المكتملة (${reminderCounts.completed})`],
                  ["cancelled", `الملغاة (${reminderCounts.cancelled})`],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setReminderFilter(value)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold ${reminderFilter === value ? "bg-primary text-primary-foreground" : "border bg-card"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {visibleReminders.length === 0 ? (
              <div className="surface-card rounded-2xl p-6 text-center text-sm text-muted-foreground">
                لا توجد تذكيرات ضمن هذا التصنيف.
              </div>
            ) : (
              visibleReminders.map((item) => (
                <article key={item.id} className="surface-card rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold">{item.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                      <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock3 className="size-4" />
                        {formatDate(item.remind_at)}
                      </p>
                      {item.location_enabled && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-primary">
                          <MapPin className="size-4" />
                          تذكير جغرافي بموافقتك
                        </p>
                      )}
                    </div>
                    <select
                      value={item.status}
                      disabled={reminderBusy !== null}
                      onChange={(e) =>
                        updateReminder(
                          item.id,
                          e.target.value as "active" | "completed" | "cancelled",
                        )
                      }
                      className="rounded-lg border bg-background px-2 py-1 text-xs disabled:opacity-50"
                    >
                      <option value="active">نشط</option>
                      <option value="completed">مكتمل</option>
                      <option value="cancelled">ملغى</option>
                    </select>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      )}
      {tab === "settings" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="surface-card rounded-2xl p-5">
            <Settings2 className="text-primary" />
            <h2 className="mt-3 font-extrabold">فئات وقنوات الإشعارات</h2>
            <div className="mt-4 space-y-3">
              {(
                [
                  ["operations_enabled", "الطلبات والحجوزات"],
                  ["financial_enabled", "المالية والنقاط"],
                  ["appointments_enabled", "المواعيد والتذكيرات"],
                  ["marketing_enabled", "العروض التسويقية"],
                  ["email_enabled", "البريد الإلكتروني"],
                  ["whatsapp_enabled", "واتساب عند الربط الرسمي"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-xl bg-muted p-3 text-sm"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={preferences[key]}
                    onChange={(e) => setPreferences({ ...preferences, [key]: e.target.checked })}
                    className="size-4 accent-[#0D5F3C]"
                  />
                </label>
              ))}
            </div>
            <Button onClick={savePreferences} className="mt-5 w-full">
              حفظ التفضيلات
            </Button>
          </section>
          <section className="surface-card rounded-2xl p-5">
            <BellRing className="text-primary" />
            <h2 className="mt-3 font-extrabold">إشعارات هذا المتصفح</h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              الإذن خاص بهذا الجهاز. تبقى إشعارات المركز متاحة حتى لو رفضت الإذن. الإرسال في الخلفية
              عند إغلاق الصفحة يحتاج إعداد Push مستقل.
            </p>
            <Button variant="outline" onClick={enableBrowser} className="mt-4">
              طلب إذن المتصفح
            </Button>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div>
                <Label>بداية الهدوء</Label>
                <Input
                  type="time"
                  value={preferences.quiet_start ?? ""}
                  onChange={(e) =>
                    setPreferences({ ...preferences, quiet_start: e.target.value || null })
                  }
                  className="mt-2"
                />
              </div>
              <div>
                <Label>نهاية الهدوء</Label>
                <Input
                  type="time"
                  value={preferences.quiet_end ?? ""}
                  onChange={(e) =>
                    setPreferences({ ...preferences, quiet_end: e.target.value || null })
                  }
                  className="mt-2"
                />
              </div>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              المنطقة الزمنية الافتراضية: GMT — توقيت موريتانيا.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
