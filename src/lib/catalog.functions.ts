import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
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
  neighborhood: z.string().trim().max(80).optional().default(""),
  latitude: z.number().finite().min(-90).max(90).optional(),
  longitude: z.number().finite().min(-180).max(180).optional(),
  radiusKm: z.number().finite().min(1).max(100).optional(),
  deliveryOnly: z.boolean().optional().default(false),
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
  marketSort: z
    .enum(["newest", "price-asc", "price-desc", "name", "rating", "popular", "nearest"])
    .optional()
    .default("newest"),
  page: z.number().int().min(1).max(100000).optional().default(1),
});

type CatalogSearchRow = {
  product_id: string;
  product_name: string;
  description: string | null;
  price_mru: number;
  condition: string | null;
  sale_type: string | null;
  attributes: Record<string, unknown> | null;
  image_url: string | null;
  store_id: string;
  store_name: string;
  business_id: string;
  business_name: string;
  city: string | null;
  neighborhood: string | null;
  market_name: string | null;
  offers_delivery: boolean;
  delivery_fee_mru: number;
  distance_km: number | null;
  average_rating: number;
  review_count: number;
  category_id: string | null;
  category_name: string | null;
};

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

  const [cities, products, services, rentals, trips] = await Promise.all([
    db
      .from("cities")
      .select("id,slug,name_ar,name_fr,wilaya_ar")
      .eq("is_active", true)
      .order("name_ar")
      .limit(50),
    include("market")
      ? (async () => {
          const rpcDb = db as unknown as SupabaseClient;
          const sort =
            input.marketSort === "price-asc"
              ? "price_asc"
              : input.marketSort === "price-desc"
                ? "price_desc"
                : input.marketSort === "rating"
                  ? "rating"
                  : input.marketSort === "popular"
                    ? "popular"
                    : input.marketSort === "name"
                      ? "name"
                      : input.marketSort === "nearest"
                        ? "nearest"
                        : "newest";
          const { data: rows, error } = await rpcDb.rpc("search_catalog_products", {
            p_query: search || null,
            p_category_id: input.categoryId || null,
            p_city: input.city || null,
            p_neighborhood: input.neighborhood || null,
            p_sale_type: input.saleType || null,
            p_condition: input.condition || null,
            p_min_price: input.minPrice ?? null,
            p_max_price: input.maxPrice ?? null,
            p_delivery_only: input.deliveryOnly,
            p_latitude: input.latitude ?? null,
            p_longitude: input.longitude ?? null,
            p_radius_km: input.radiusKm ?? null,
            p_sort: sort,
            p_limit: 25,
            p_offset: (input.page - 1) * 24,
          });
          if (error) return { data: null, hasMore: false, error };
          const fetchedRows = (rows ?? []) as CatalogSearchRow[];
          const hasMore = fetchedRows.length > 24;
          const searchRows = fetchedRows.slice(0, 24);
          const ids = searchRows.map((row) => row.product_id);
          if (ids.length === 0) return { data: [], hasMore: false, error: null };
          const details = await db
            .from("products")
            .select("id,stock,media_urls,stores(phone)")
            .in("id", ids);
          if (details.error) return { data: null, hasMore: false, error: details.error };
          const detailById = new Map((details.data ?? []).map((item) => [item.id, item]));
          return {
            hasMore,
            data: searchRows.map((row) => {
              const detail = detailById.get(row.product_id);
              return {
                id: row.product_id,
                name: row.product_name,
                description: row.description,
                price_mru: row.price_mru,
                stock: detail?.stock ?? 0,
                image_url: row.image_url,
                media_urls: detail?.media_urls ?? [],
                store_id: row.store_id,
                category_id: row.category_id,
                condition: row.condition,
                sale_type: row.sale_type,
                average_rating: row.average_rating,
                review_count: row.review_count,
                distance_km: row.distance_km,
                neighborhood: row.neighborhood,
                market_name: row.market_name,
                offers_delivery: row.offers_delivery,
                delivery_fee_mru: row.delivery_fee_mru,
                stores: {
                  name: row.store_name,
                  city: row.city,
                  phone: detail?.stores?.phone ?? null,
                },
              };
            }),
            error: null,
          };
        })()
      : Promise.resolve({ data: [], hasMore: false, error: null }),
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
    productsHasMore: products.hasMore ?? false,
    services: services.data ?? [],
    rentals: rentalRows.map(withSignedMedia),
    trips: trips.data ?? [],
  };
}

export const getCatalog = createServerFn({ method: "GET" })
  .validator(catalogInput)
  .handler(({ data }) => catalogData(data));
