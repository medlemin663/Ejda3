import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { getPublicSupabaseConfig } from "@/integrations/supabase/public-config";
import { escapeLikePattern, getCatalogPageWindow } from "./catalog-query-utils";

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
  page: z.number().int().min(1).max(500).optional().default(1),
  pageSize: z.number().int().min(1).max(50).optional().default(30),
});

async function catalogData(input: z.infer<typeof catalogInput>) {
  const db = publicClient();
  const search = escapeLikePattern(input.search);
  const include = (sector: string) => input.sector === "all" || input.sector === sector;
  const { from, to } = getCatalogPageWindow(input.page, input.pageSize);
  const categoryId = input.categoryId;

  let productQuery = db
    .from("products")
    .select(
      "id,name,description,price_mru,stock,image_url,media_urls,store_id,stores(name,city,phone)",
    )
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (search) productQuery = productQuery.ilike("name", `%${search}%`);
  if (categoryId) productQuery = productQuery.eq("category_id", categoryId);

  let serviceQuery = db
    .from("services")
    .select(
      "id,name,description,price_mru,duration_minutes,city,image_url,business_id,businesses(name,phone)",
    )
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (search) serviceQuery = serviceQuery.ilike("name", `%${search}%`);
  if (categoryId) serviceQuery = serviceQuery.eq("category_id", categoryId);

  let rentalQuery = db
    .from("rental_items")
    .select(
      "id,name,description,price_per_day_mru,deposit_mru,city,image_url,media_urls,business_id,businesses(name)",
    )
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (search) rentalQuery = rentalQuery.ilike("name", `%${search}%`);
  if (categoryId) rentalQuery = rentalQuery.eq("category_id", categoryId);

  const [categories, cities, products, services, rentals, trips] = await Promise.all([
    db
      .from("categories")
      .select("id,slug,sector,name_ar,name_fr,name_en")
      .eq("is_active", true)
      .order("name_ar")
      .limit(50),
    db
      .from("cities")
      .select("id,slug,name_ar,name_fr,wilaya_ar")
      .eq("is_active", true)
      .order("name_ar")
      .limit(50),
    include("market") ? productQuery : Promise.resolve({ data: [], error: null }),
    include("services") ? serviceQuery : Promise.resolve({ data: [], error: null }),
    include("rental") ? rentalQuery : Promise.resolve({ data: [], error: null }),
    include("transport")
      ? db
          .from("trips")
          .select(
            "id,departure_at,arrival_at,price_mru,seats_available,status,routes(origin,destination,transport_companies(businesses(name,phone)))",
          )
          .eq("status", "scheduled")
          .gte("departure_at", new Date().toISOString())
          .order("departure_at")
          .order("id")
          .range(from, to)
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

  const productPage = products.data ?? [];
  const servicePage = services.data ?? [];
  const rentalPage = rentals.data ?? [];
  const tripPage = trips.data ?? [];
  const productRows = productPage.slice(0, input.pageSize);
  const rentalRows = rentalPage.slice(0, input.pageSize);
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
  const pagination = (rows: unknown[]) => ({
    hasMore: rows.length > input.pageSize,
    nextPage: rows.length > input.pageSize ? input.page + 1 : null,
  });
  return {
    categories: categories.data ?? [],
    cities: cities.data ?? [],
    products: productRows.map(withSignedMedia),
    services: servicePage.slice(0, input.pageSize),
    rentals: rentalRows.map(withSignedMedia),
    trips: tripPage.slice(0, input.pageSize),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      products: pagination(productPage),
      services: pagination(servicePage),
      rentals: pagination(rentalPage),
      trips: pagination(tripPage),
    },
  };
}

export const getCatalog = createServerFn({ method: "GET" })
  .validator(catalogInput)
  .handler(({ data }) => catalogData(data));
