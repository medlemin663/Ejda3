/**
 * Registry of 110 non-duplicate platform improvements (batch mega).
 * Each id maps to logic in domain modules under src/lib/improvements/*.
 * Contracts only — no production DB writes from these helpers.
 */

export type ImprovementDomain =
  | "catalog"
  | "cart"
  | "search"
  | "reviews"
  | "rentals"
  | "delivery"
  | "staff"
  | "content"
  | "geo"
  | "moderation"
  | "exports"
  | "flags"
  | "onboarding"
  | "a11y"
  | "security"
  | "ops";

export type ImprovementEntry = {
  id: number;
  key: string;
  domain: ImprovementDomain;
  titleAr: string;
};

export const IMPROVEMENTS_110: readonly ImprovementEntry[] = [
  { id: 1, key: "product_slug_normalize", domain: "catalog", titleAr: "تطبيع رابط المنتج" },
  { id: 2, key: "product_price_bounds", domain: "catalog", titleAr: "حدود سعر المنتج" },
  { id: 3, key: "product_variant_matrix", domain: "catalog", titleAr: "مصفوفة المتغيرات" },
  { id: 4, key: "product_tag_limit", domain: "catalog", titleAr: "حد وسوم المنتج" },
  { id: 5, key: "product_image_count", domain: "catalog", titleAr: "حد صور المنتج" },
  { id: 6, key: "product_sku_format", domain: "catalog", titleAr: "صيغة SKU" },
  { id: 7, key: "product_weight_dims", domain: "catalog", titleAr: "وزن وأبعاد الشحن" },
  { id: 8, key: "product_publish_checklist", domain: "catalog", titleAr: "قائمة نشر المنتج" },
  { id: 9, key: "product_compare_at_price", domain: "catalog", titleAr: "سعر قبل التخفيض" },
  { id: 10, key: "product_digital_flag", domain: "catalog", titleAr: "منتج رقمي" },
  { id: 11, key: "cart_line_qty", domain: "cart", titleAr: "كمية بند السلة" },
  { id: 12, key: "cart_single_store", domain: "cart", titleAr: "سلة متجر واحد" },
  { id: 13, key: "cart_min_order", domain: "cart", titleAr: "حد أدنى للطلب" },
  { id: 14, key: "cart_coupon_code", domain: "cart", titleAr: "رمز قسيمة" },
  { id: 15, key: "cart_gift_note", domain: "cart", titleAr: "ملاحظة هدية" },
  { id: 16, key: "checkout_address", domain: "cart", titleAr: "عنوان التسليم" },
  { id: 17, key: "checkout_phone", domain: "cart", titleAr: "هاتف المستلم" },
  { id: 18, key: "checkout_schedule_slot", domain: "cart", titleAr: "موعد التسليم" },
  { id: 19, key: "checkout_idempotency", domain: "cart", titleAr: "منع تكرار الدفع" },
  { id: 20, key: "checkout_terms_accept", domain: "cart", titleAr: "قبول الشروط" },
  { id: 21, key: "search_query_sanitize", domain: "search", titleAr: "تنظيف استعلام البحث" },
  { id: 22, key: "search_price_range", domain: "search", titleAr: "نطاق السعر" },
  { id: 23, key: "search_city_filter", domain: "search", titleAr: "تصفية المدينة" },
  { id: 24, key: "search_sort_options", domain: "search", titleAr: "خيارات الترتيب" },
  { id: 25, key: "search_facet_categories", domain: "search", titleAr: "فئات الواجهة" },
  { id: 26, key: "search_radius_km", domain: "search", titleAr: "نصف قطر جغرافي" },
  { id: 27, key: "search_availability", domain: "search", titleAr: "المتوفر فقط" },
  { id: 28, key: "search_verified_only", domain: "search", titleAr: "الموثّقون فقط" },
  { id: 29, key: "search_recent_queries", domain: "search", titleAr: "عمليات بحث حديثة" },
  { id: 30, key: "search_empty_state", domain: "search", titleAr: "حالة نتائج فارغة" },
  { id: 31, key: "review_rating_bounds", domain: "reviews", titleAr: "حدود التقييم" },
  { id: 32, key: "review_body_length", domain: "reviews", titleAr: "طول نص المراجعة" },
  { id: 33, key: "review_after_completion", domain: "reviews", titleAr: "مراجعة بعد الإكمال" },
  { id: 34, key: "review_one_per_order", domain: "reviews", titleAr: "مراجعة واحدة لكل طلب" },
  { id: 35, key: "review_report_reason", domain: "reviews", titleAr: "سبب الإبلاغ" },
  { id: 36, key: "review_merchant_reply", domain: "reviews", titleAr: "رد التاجر" },
  { id: 37, key: "review_photo_limit", domain: "reviews", titleAr: "صور المراجعة" },
  { id: 38, key: "review_average_calc", domain: "reviews", titleAr: "متوسط التقييم" },
  { id: 39, key: "review_helpful_vote", domain: "reviews", titleAr: "تصويت مفيد" },
  { id: 40, key: "review_hide_threshold", domain: "reviews", titleAr: "إخفاء بعد بلاغات" },
  { id: 41, key: "rental_date_range", domain: "rentals", titleAr: "فترة الإيجار" },
  { id: 42, key: "rental_min_days", domain: "rentals", titleAr: "حد أدنى للأيام" },
  { id: 43, key: "rental_deposit", domain: "rentals", titleAr: "مبلغ التأمين" },
  { id: 44, key: "rental_overlap_guard", domain: "rentals", titleAr: "منع تداخل الحجوزات" },
  { id: 45, key: "rental_condition_notes", domain: "rentals", titleAr: "ملاحظات الحالة" },
  { id: 46, key: "rental_return_window", domain: "rentals", titleAr: "نافذة الإرجاع" },
  { id: 47, key: "rental_late_fee", domain: "rentals", titleAr: "رسوم التأخير" },
  { id: 48, key: "rental_pickup_slot", domain: "rentals", titleAr: "موعد الاستلام" },
  { id: 49, key: "rental_insurance_opt", domain: "rentals", titleAr: "خيار التأمين" },
  { id: 50, key: "rental_asset_serial", domain: "rentals", titleAr: "الرقم التسلسلي" },
  { id: 51, key: "delivery_zone_match", domain: "delivery", titleAr: "مطابقة منطقة التوصيل" },
  { id: 52, key: "delivery_fee_tiers", domain: "delivery", titleAr: "شرائح رسوم التوصيل" },
  { id: 53, key: "delivery_eta_estimate", domain: "delivery", titleAr: "تقدير وقت الوصول" },
  { id: 54, key: "delivery_driver_assign", domain: "delivery", titleAr: "تعيين سائق" },
  { id: 55, key: "delivery_proof_required", domain: "delivery", titleAr: "إثبات التسليم" },
  { id: 56, key: "delivery_fail_reasons", domain: "delivery", titleAr: "أسباب تعذر التسليم" },
  { id: 57, key: "delivery_batch_route", domain: "delivery", titleAr: "مسار دفعات" },
  { id: 58, key: "delivery_cod_limit", domain: "delivery", titleAr: "حد الدفع عند الاستلام" },
  { id: 59, key: "delivery_contactless", domain: "delivery", titleAr: "تسليم بدون تلامس" },
  { id: 60, key: "delivery_window_label", domain: "delivery", titleAr: "تسمية نافذة الوقت" },
  { id: 61, key: "staff_invite_email", domain: "staff", titleAr: "دعوة موظف بالبريد" },
  { id: 62, key: "staff_role_matrix", domain: "staff", titleAr: "مصفوفة أدوار الموظفين" },
  { id: 63, key: "staff_revoke_access", domain: "staff", titleAr: "إلغاء وصول موظف" },
  { id: 64, key: "staff_shift_hours", domain: "staff", titleAr: "ساعات الوردية" },
  { id: 65, key: "staff_action_audit", domain: "staff", titleAr: "تدقيق إجراءات الموظف" },
  { id: 66, key: "content_slug_unique", domain: "content", titleAr: "فرادة الرابط" },
  { id: 67, key: "content_locale_pair", domain: "content", titleAr: "زوج لغوي ar/fr" },
  { id: 68, key: "content_faq_structure", domain: "content", titleAr: "هيكل الأسئلة الشائعة" },
  { id: 69, key: "content_seo_title", domain: "content", titleAr: "عنوان SEO" },
  { id: 70, key: "content_seo_description", domain: "content", titleAr: "وصف SEO" },
  { id: 71, key: "content_banned_words", domain: "content", titleAr: "كلمات محظورة" },
  { id: 72, key: "content_markdown_safe", domain: "content", titleAr: "ماركداون آمن" },
  { id: 73, key: "geo_mauritania_city", domain: "geo", titleAr: "مدن موريتانيا" },
  { id: 74, key: "geo_wilaya_code", domain: "geo", titleAr: "رمز الولاية" },
  { id: 75, key: "geo_coords_bounds", domain: "geo", titleAr: "حدود الإحداثيات" },
  { id: 76, key: "geo_distance_km", domain: "geo", titleAr: "المسافة بالكم" },
  { id: 77, key: "moderation_queue_priority", domain: "moderation", titleAr: "أولوية قائمة الإشراف" },
  { id: 78, key: "moderation_action_codes", domain: "moderation", titleAr: "رموز إجراء الإشراف" },
  { id: 79, key: "moderation_appeal_window", domain: "moderation", titleAr: "نافذة الاستئناف" },
  { id: 80, key: "moderation_auto_flag", domain: "moderation", titleAr: "إشارة تلقائية" },
  { id: 81, key: "export_csv_columns", domain: "exports", titleAr: "أعمدة CSV" },
  { id: 82, key: "export_date_range", domain: "exports", titleAr: "نطاق تاريخ التصدير" },
  { id: 83, key: "export_row_cap", domain: "exports", titleAr: "سقف صفوف التصدير" },
  { id: 84, key: "export_filename", domain: "exports", titleAr: "اسم ملف التصدير" },
  { id: 85, key: "flag_boolean_eval", domain: "flags", titleAr: "تقييم علم ميزة" },
  { id: 86, key: "flag_percentage_rollout", domain: "flags", titleAr: "طرح تدريجي" },
  { id: 87, key: "flag_user_allowlist", domain: "flags", titleAr: "قائمة سماح مستخدمين" },
  { id: 88, key: "onboarding_step_order", domain: "onboarding", titleAr: "ترتيب خطوات الإعداد" },
  { id: 89, key: "onboarding_completion", domain: "onboarding", titleAr: "نسبة اكتمال الإعداد" },
  { id: 90, key: "onboarding_skip_rules", domain: "onboarding", titleAr: "قواعد التخطي" },
  { id: 91, key: "a11y_contrast_hint", domain: "a11y", titleAr: "تلميح تباين" },
  { id: 92, key: "a11y_focus_order", domain: "a11y", titleAr: "ترتيب التركيز" },
  { id: 93, key: "a11y_aria_live", domain: "a11y", titleAr: "منطقة ARIA حية" },
  { id: 94, key: "security_password_strength", domain: "security", titleAr: "قوة كلمة المرور" },
  { id: 95, key: "security_session_ttl", domain: "security", titleAr: "عمر الجلسة" },
  { id: 96, key: "security_rate_limit", domain: "security", titleAr: "حد المعدل" },
  { id: 97, key: "security_device_fingerprint", domain: "security", titleAr: "بصمة الجهاز" },
  { id: 98, key: "ops_health_payload", domain: "ops", titleAr: "حمولة فحص الصحة" },
  { id: 99, key: "ops_error_code_map", domain: "ops", titleAr: "خريطة رموز الأخطاء" },
  { id: 100, key: "ops_retry_backoff", domain: "ops", titleAr: "إعادة المحاولة المتدرجة" },
  { id: 101, key: "ops_feature_kill_switch", domain: "ops", titleAr: "مفتاح إيقاف طارئ" },
  { id: 102, key: "ops_maintenance_banner", domain: "ops", titleAr: "لافتة صيانة" },
  { id: 103, key: "ops_cache_key", domain: "ops", titleAr: "مفتاح التخزين المؤقت" },
  { id: 104, key: "ops_pagination", domain: "ops", titleAr: "ترقيم الصفحات" },
  { id: 105, key: "ops_sort_stable", domain: "ops", titleAr: "ترتيب مستقر" },
  { id: 106, key: "ops_id_list_cap", domain: "ops", titleAr: "سقف قائمة المعرفات" },
  { id: 107, key: "ops_currency_mru", domain: "ops", titleAr: "تنسيق الأوقية" },
  { id: 108, key: "ops_timezone_nkc", domain: "ops", titleAr: "منطقة نواكشوط الزمنية" },
  { id: 109, key: "ops_deep_link", domain: "ops", titleAr: "رابط عميق آمن" },
  { id: 110, key: "ops_manifest_check", domain: "ops", titleAr: "فحص بيان PWA" },
] as const;

export function assertImprovementsCatalogComplete(): {
  count: number;
  uniqueKeys: number;
  uniqueIds: number;
  ok: boolean;
} {
  const keys = new Set(IMPROVEMENTS_110.map((e) => e.key));
  const ids = new Set(IMPROVEMENTS_110.map((e) => e.id));
  const count = IMPROVEMENTS_110.length;
  return {
    count,
    uniqueKeys: keys.size,
    uniqueIds: ids.size,
    ok: count === 110 && keys.size === 110 && ids.size === 110,
  };
}

export function improvementsByDomain(domain: ImprovementDomain): ImprovementEntry[] {
  return IMPROVEMENTS_110.filter((e) => e.domain === domain);
}
