export const specializedMarketDefinitions = [
  {
    id: "livestock",
    nameAr: "المواشي",
    nameFr: "Bétail",
    nameEn: "Livestock",
    icon: "beef",
    priorityFeatures: [
      "صفحة مستقلة لكل رأس أو قطيع مع صور وفيديو حديثة",
      "النوع والسلالة والعمر والجنس",
      "موقع المعاينة على مستوى المقاطعة",
      "الشهادة الصحية وتاريخ التطعيم",
      "الوزن التقريبي",
    ],
    fields: [
      { id: "animal_type", labelAr: "نوع الحيوان", type: "select", required: true },
      { id: "breed", labelAr: "السلالة", type: "text", required: true },
      { id: "age_months", labelAr: "العمر بالأشهر", type: "number", required: true },
      { id: "sex", labelAr: "الجنس", type: "select", required: true },
      {
        id: "approx_weight_kg",
        labelAr: "الوزن التقريبي بالكيلوغرام",
        type: "number",
        required: false,
      },
      { id: "health_certificate", labelAr: "شهادة صحية", type: "boolean", required: false },
      { id: "vaccination_date", labelAr: "تاريخ آخر تطعيم", type: "date", required: false },
    ],
  },
  {
    id: "electronics",
    nameAr: "الإلكترونيات",
    nameFr: "Électronique",
    nameEn: "Electronics",
    icon: "smartphone",
    priorityFeatures: [
      "حالة الجهاز: جديد أو مستعمل أو مجدد",
      "مدة الضمان وشروطه",
      "فحص رقم IMEI أو الرقم التسلسلي",
      "مقارنة المواصفات",
      "صور حقيقية للعيوب",
    ],
    fields: [
      { id: "condition", labelAr: "حالة الجهاز", type: "select", required: true },
      { id: "brand", labelAr: "العلامة التجارية", type: "text", required: true },
      { id: "model", labelAr: "الطراز", type: "text", required: true },
      { id: "storage_gb", labelAr: "سعة التخزين GB", type: "number", required: false },
      { id: "warranty_months", labelAr: "مدة الضمان بالأشهر", type: "number", required: false },
      { id: "battery_health_percent", labelAr: "صحة البطارية %", type: "number", required: false },
      {
        id: "serial_verification_status",
        labelAr: "حالة التحقق من الرقم التسلسلي",
        type: "select",
        required: false,
      },
    ],
  },
  {
    id: "clothing",
    nameAr: "الملابس",
    nameFr: "Vêtements",
    nameEn: "Clothing",
    icon: "shirt",
    priorityFeatures: [
      "جدول مقاسات بالسنتيمتر",
      "تصفية بالمقاس المتوفر",
      "اختيار اللون مع صورته",
      "استبدال المقاس بسهولة",
      "نوع القماش",
    ],
    fields: [
      { id: "audience", labelAr: "الفئة", type: "select", required: true },
      { id: "fabric", labelAr: "نوع القماش", type: "text", required: false },
      { id: "available_sizes", labelAr: "المقاسات المتوفرة", type: "multiselect", required: true },
      { id: "available_colors", labelAr: "الألوان المتوفرة", type: "multiselect", required: true },
      { id: "size_chart_cm", labelAr: "جدول المقاسات بالسنتيمتر", type: "text", required: false },
      { id: "alteration_available", labelAr: "إمكانية التعديل", type: "boolean", required: false },
    ],
  },
  {
    id: "food",
    nameAr: "المنتجات الغذائية",
    nameFr: "Produits alimentaires",
    nameEn: "Food",
    icon: "shopping-basket",
    priorityFeatures: [
      "تاريخ الانتهاء",
      "البيع بالوزن أو الوحدة",
      "إعادة قائمة المشتريات",
      "موعد التوصيل",
      "اختيار بديل عند نفاد المنتج",
    ],
    fields: [
      { id: "expiry_date", labelAr: "تاريخ الانتهاء", type: "date", required: false },
      { id: "sale_unit", labelAr: "وحدة البيع", type: "select", required: true },
      { id: "weight_kg", labelAr: "الوزن بالكيلوغرام", type: "number", required: false },
      { id: "ingredients", labelAr: "المكونات", type: "text", required: false },
      { id: "allergens", labelAr: "مسببات الحساسية", type: "multiselect", required: false },
      { id: "storage_instructions", labelAr: "شروط الحفظ", type: "text", required: false },
      { id: "cold_chain_required", labelAr: "يتطلب نقلاً مبرداً", type: "boolean", required: false },
    ],
  },
  {
    id: "hospitality",
    nameAr: "المطاعم والفنادق والاستراحات",
    nameFr: "Restaurants, hôtels et maisons d’hôtes",
    nameEn: "Hospitality",
    icon: "hotel",
    priorityFeatures: [
      "قائمة طعام بالصور والأسعار",
      "حالة المنشأة: مفتوح الآن",
      "الطلب للتوصيل أو الاستلام",
      "حجز طاولة",
      "حجز غرفة أو استراحة",
    ],
    fields: [
      { id: "service_modes", labelAr: "أنماط الخدمة", type: "multiselect", required: true },
      { id: "opening_hours", labelAr: "ساعات العمل", type: "text", required: false },
      { id: "table_capacity", labelAr: "سعة الطاولات", type: "number", required: false },
      { id: "room_capacity", labelAr: "عدد الغرف", type: "number", required: false },
      { id: "amenities", labelAr: "المرافق", type: "multiselect", required: false },
      { id: "cancellation_policy", labelAr: "سياسة الإلغاء", type: "text", required: false },
    ],
  },
  {
    id: "agriculture",
    nameAr: "الزراعة",
    nameFr: "Agriculture",
    nameEn: "Agriculture",
    icon: "sprout",
    priorityFeatures: [
      "البذور وموسم زراعتها",
      "أسعار المحاصيل حسب المقاطعة",
      "بيع المحصول مباشرة",
      "طلبات شراء مسبقة",
      "تأجير الجرارات",
    ],
    fields: [
      {
        id: "agricultural_item_type",
        labelAr: "نوع المنتج أو المعدة",
        type: "select",
        required: true,
      },
      { id: "planting_season", labelAr: "موسم الزراعة", type: "text", required: false },
      { id: "harvest_date", labelAr: "تاريخ الحصاد", type: "date", required: false },
      { id: "quality_grade", labelAr: "درجة الجودة", type: "select", required: false },
      { id: "bulk_available", labelAr: "متاح بالجملة", type: "boolean", required: false },
      { id: "equipment_hours", labelAr: "ساعات تشغيل المعدة", type: "number", required: false },
    ],
  },
  {
    id: "vehicles",
    nameAr: "السيارات",
    nameFr: "Véhicules",
    nameEn: "Vehicles",
    icon: "car-front",
    priorityFeatures: [
      "الماركة والطراز والسنة",
      "المسافة المقطوعة",
      "رقم الهيكل للتحقق",
      "صور من كل الجهات",
      "إثبات الملكية",
    ],
    fields: [
      { id: "make", labelAr: "الماركة", type: "text", required: true },
      { id: "model", labelAr: "الطراز", type: "text", required: true },
      { id: "model_year", labelAr: "سنة الصنع", type: "number", required: true },
      { id: "odometer_km", labelAr: "المسافة المقطوعة كم", type: "number", required: true },
      { id: "fuel_type", labelAr: "نوع الوقود", type: "select", required: true },
      { id: "transmission", labelAr: "ناقل الحركة", type: "select", required: true },
      {
        id: "vin_verification_status",
        labelAr: "حالة التحقق من رقم الهيكل",
        type: "select",
        required: false,
      },
      {
        id: "ownership_document_status",
        labelAr: "حالة إثبات الملكية",
        type: "select",
        required: false,
      },
    ],
  },
  {
    id: "parts-equipment",
    nameAr: "قطع الغيار والمعدات الثقيلة والأجهزة",
    nameFr: "Pièces, équipements lourds et appareils",
    nameEn: "Parts and equipment",
    icon: "wrench",
    priorityFeatures: [
      "البحث برقم القطعة",
      "البحث بالطراز أو رقم الهيكل",
      "طلب قطعة نادرة بصورة",
      "عروض أسعار من عدة موردين",
      "التحقق من التوافق",
    ],
    fields: [
      { id: "part_number", labelAr: "رقم القطعة", type: "text", required: false },
      { id: "compatible_models", labelAr: "الطرازات المتوافقة", type: "text", required: false },
      { id: "equipment_serial", labelAr: "رقم الآلة أو الهيكل", type: "text", required: false },
      { id: "part_condition", labelAr: "حالة القطعة", type: "select", required: true },
      { id: "genuine_status", labelAr: "أصلية أم بديلة", type: "select", required: true },
      { id: "warranty_months", labelAr: "مدة الضمان بالأشهر", type: "number", required: false },
      { id: "lead_time_days", labelAr: "مدة التوريد بالأيام", type: "number", required: false },
    ],
  },
] as const;

export type SpecializedMarketId = (typeof specializedMarketDefinitions)[number]["id"];
export type SpecializedFieldType =
  | "text"
  | "number"
  | "boolean"
  | "date"
  | "select"
  | "multiselect";

export function getSpecializedMarket(id: string) {
  return specializedMarketDefinitions.find((market) => market.id === id) ?? null;
}

export function getSpecializedMarketFieldIds(id: SpecializedMarketId): readonly string[] {
  const market = getSpecializedMarket(id);
  return market?.fields.map((field) => field.id) ?? [];
}
