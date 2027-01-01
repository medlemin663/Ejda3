import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  isValidTimeZone,
  normalizeReminderOffsets,
  validateQuietHours,
} from "@/lib/shared-utilities";

export const getNotificationCenter = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [notifications, preferences, reminders] = await Promise.all([
      supabase
        .from("notifications")
        .select("id,title,body,kind,category,priority,action_url,read_at,created_at")
        .eq("user_id", userId)
        .is("hidden_at", null)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle(),
      supabase
        .from("reminders")
        .select(
          "id,title,description,remind_at,recurrence,status,location_enabled,latitude,longitude,radius_meters",
        )
        .eq("user_id", userId)
        .order("remind_at")
        .limit(100),
    ]);
    const failure = [notifications.error, preferences.error, reminders.error].find(Boolean);
    if (failure) throw new Error("تعذر تحميل الإشعارات");
    return {
      notifications: notifications.data ?? [],
      preferences: preferences.data,
      reminders: reminders.data ?? [],
    };
  });

export const notificationAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({ action: z.enum(["read", "readAll", "hide"]), id: z.string().uuid().optional() }),
  )
  .handler(async ({ context, data }) => {
    if (data.action === "readAll") {
      const { error } = await context.supabase.rpc("mark_all_notifications_read");
      if (error) throw new Error("تعذر تحديث الإشعارات");
      return { success: true };
    }
    if (!data.id) throw new Error("معرف الإشعار مطلوب");
    const { error } =
      data.action === "read"
        ? await context.supabase.rpc("mark_notification_read", { p_notification_id: data.id })
        : await context.supabase.rpc("hide_notification", { p_notification_id: data.id });
    if (error) throw new Error("تعذر تحديث الإشعار");
    return { success: true };
  });

const preferencesSchema = z
  .object({
    operations_enabled: z.boolean(),
    financial_enabled: z.boolean(),
    appointments_enabled: z.boolean(),
    marketing_enabled: z.boolean(),
    browser_enabled: z.boolean(),
    email_enabled: z.boolean(),
    whatsapp_enabled: z.boolean(),
    quiet_start: z.string().nullable(),
    quiet_end: z.string().nullable(),
    timezone: z.string().max(60).refine(isValidTimeZone, "منطقة زمنية غير صحيحة."),
    reminder_offsets_minutes: z.array(z.number().int().positive().max(43200)).max(5),
  })
  .superRefine((value, context) => {
    const quietHoursError = validateQuietHours(value.quiet_start, value.quiet_end);
    if (quietHoursError) {
      context.addIssue({ code: "custom", path: ["quiet_start"], message: quietHoursError });
    }
  });

export const saveNotificationPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(preferencesSchema)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("notification_preferences").upsert({
      ...data,
      reminder_offsets_minutes: normalizeReminderOffsets(data.reminder_offsets_minutes),
      user_id: context.userId,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("تعذر حفظ الإعدادات");
    return { success: true };
  });

const reminderSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000),
  remind_at: z
    .string()
    .datetime()
    .refine(
      (value) => new Date(value).getTime() > Date.now() - 60_000,
      "يجب أن يكون موعد التذكير في المستقبل.",
    ),
  recurrence: z.enum(["none", "daily", "weekly", "monthly"]),
  location_enabled: z.boolean(),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  radius_meters: z.number().int().min(50).max(5000),
});
export const createReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(reminderSchema)
  .handler(async ({ context, data }) => {
    if (data.location_enabled && (data.latitude === null || data.longitude === null)) {
      throw new Error("الموقع مطلوب للتذكير الجغرافي");
    }
    const { data: reminder, error } = await context.supabase
      .from("reminders")
      .insert({ ...data, user_id: context.userId })
      .select("id")
      .single();
    if (error) throw new Error("تعذر إنشاء التذكير");
    return reminder;
  });

export const setReminderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({ id: z.string().uuid(), status: z.enum(["active", "completed", "cancelled"]) }),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("reminders")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error("تعذر تحديث التذكير");
    return { success: true };
  });
