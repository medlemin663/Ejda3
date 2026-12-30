import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { getPublicSupabaseConfig } from "@/integrations/supabase/public-config";

function publicClient() {
  const { url, key } = getPublicSupabaseConfig();
  if (!url || !key) {
    const missing = [
      ...(!url ? ["SUPABASE_URL"] : []),
      ...(!key ? ["SUPABASE_PUBLISHABLE_KEY"] : []),
    ];
    throw new Error(`Missing Supabase environment variable(s): ${missing.join(", ")}`);
  }
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

const catalogInput = z.object({
  search: z.string().trim().max(100).optional().default(""),
  sector: z.enum(["all", "market", "services", "rental", "transport"]).optional().default("all"),
  categoryId: z.string().uuid().optional(),
  city: z.string().trim().max(80).optional().default(""),
  condition: z.enum(["new", "used", "refurbished"]).optional(),
  saleType: z.enum(["sale", "rent", "exchange", "service"]).optional(),
  minPrice: z.number().finite().min(0).optional(),
  maxPrice: z.number().finite().min(0).optional(),
  from: z.string().trim().max(80).optional().default(""),
  to: z.string().trim().max(80).optional().default(""),
  departureDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  marketSort: z.enum(["newest", "price-asc", "price-desc", "name"]).optional().default("newest"),
});

async function catalogData(input: z.infer<typeof catalogInput>) {
  const db = publicClient();
  const search = input.search;
  const include = (sector: string) => input.sector === "all" || input.sector === sector;
  const categories = await db
    .from("categories")
    .select(
      "id,parent_id,slug,sector,name_ar,name_fr,name_en,transaction_modes,attributes_schema,sort_order,keywords",
    )
    .eq("is_active", true)
    .order("sort_order")
    .order("name_ar")
    .limit(200);
  const categoryRows = categories.data ?? [];
  const categoryIds = new Set<string>();
  if (input.categoryId) {
    categoryIds.add(input.categoryId);
    let expanded = true;
    while (expanded) {
      expanded = false;
      for (const category of categoryRows) {
        if (
          category.parent_id &&
          categoryIds.has(category.parent_id) &&
          !categoryIds.has(category.id)
        ) {
          categoryIds.add(category.id);
          expanded = true;
        }
      }
    }
  }

  const [cities, products, services, rentals, trips] = await Promise.all([
    db
      .from("cities")
      .select("id,slug,name_ar,name_fr,wilaya_ar")
      .eq("is_active", true)
      .order("name_ar")
      .limit(50),
    include("market")
      ? (() => {
          let query = db
            .from("products")
            .select(
              "id,name,description,price_mru,stock,image_url,media_urls,store_id,category_id,condition,sale_type,stores!inner(name,city,phone)",
            )
            .eq("is_active", true)
            .ilike("name", `%${search}%`);
          if (input.categoryId) query = query.in("category_id", [...categoryIds]);
          if (input.city) query = query.eq("stores.city", input.city);
          if (input.condition) query = query.eq("condition", input.condition);
          if (input.saleType) query = query.eq("sale_type", input.saleType);
          if (input.minPrice !== undefined) query = query.gte("price_mru", input.minPrice);
          if (input.maxPrice !== undefined) query = query.lte("price_mru", input.maxPrice);
          const orderColumn =
            input.marketSort === "price-asc" || input.marketSort === "price-desc"
              ? "price_mru"
              : input.marketSort === "name"
                ? "name"
                : "created_at";
          return query
            .order(orderColumn, { ascending: input.marketSort !== "price-desc" })
            .limit(100);
        })()
      : Promise.resolve({ data: [], error: null }),
    include("services")
      ? db
          .from("services")
          .select(
            "id,name,description,price_mru,duration_minutes,city,image_url,business_id,businesses(name,phone)",
          )
          .eq("is_active", true)
          .ilike("name", `%${search}%`)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [], error: null }),
    include("rental")
      ? db
          .from("rental_items")
          .select(
            "id,name,description,price_per_day_mru,deposit_mru,city,image_url,media_urls,business_id,businesses(name)",
          )
          .eq("is_active", true)
          .ilike("name", `%${search}%`)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [], error: null }),
    include("transport")
      ? (() => {
          let query = db
            .from("trips")
            .select(
              "id,departure_at,arrival_at,price_mru,seats_available,status,routes!inner(origin,destination,transport_companies(businesses(name,phone)))",
            )
            .eq("status", "scheduled")
            .gte("departure_at", new Date().toISOString());
          if (input.from) query = query.ilike("routes.origin", `%${input.from}%`);
          if (input.to) query = query.ilike("routes.destination", `%${input.to}%`);
          if (input.departureDate) {
            const start = new Date(`${input.departureDate}T00:00:00.000Z`);
            const end = new Date(start);
            end.setUTCDate(end.getUTCDate() + 1);
            query = query
              .gte("departure_at", start.toISOString())
              .lt("departure_at", end.toISOString());
          }
          return query.order("departure_at").limit(100);
        })()
      : Promise.resolve({ data: [], error: null }),
  ]);
  const failure = [
    categories.error,
    cities.error,
    products.error,
    services.error,
    rentals.error,
    trips.error,
  ].find(Boolean);
  if (failure) {
    console.error("[TIMINIT catalog query failed]", {
      message: failure.message,
      code: failure.code,
      details: failure.details,
      hint: failure.hint,
    });
    throw new Error("تعذر تحميل البيانات، حاول مرة أخرى");
  }

  const productRows = products.data ?? [];
  const rentalRows = rentals.data ?? [];
  const mediaPaths = [
    ...new Set([...productRows, ...rentalRows].flatMap((item) => item.media_urls ?? [])),
  ];
  const signedUrls = new Map<string, string>();
  if (mediaPaths.length > 0) {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: signed, error: signError } = await supabaseAdmin.storage
        .from("listing-media")
        .createSignedUrls(mediaPaths, 3600);
      if (signError) throw signError;
      for (const item of signed ?? []) {
        if (item.path && item.signedUrl) signedUrls.set(item.path, item.signedUrl);
      }
    } catch (error) {
      // A storage-signing issue must not take down the entire public catalogue.
      // Listing text and non-storage image_url fields remain available.
      console.error("[TIMINIT catalog media signing unavailable]", error);
    }
  }
  const withSignedMedia = <T extends { media_urls: string[] | null }>(item: T) => ({
    ...item,
    media_urls: (item.media_urls ?? [])
      .map((path) => signedUrls.get(path))
      .filter((url): url is string => Boolean(url)),
  });
  return {
    categories: categoryRows,
    cities: cities.data ?? [],
    products: productRows.map(withSignedMedia),
    services: services.data ?? [],
    rentals: rentalRows.map(withSignedMedia),
    trips: trips.data ?? [],
  };
}

export const getCatalog = createServerFn({ method: "GET" })
  .validator(catalogInput)
  .handler(({ data }) => catalogData(data));
