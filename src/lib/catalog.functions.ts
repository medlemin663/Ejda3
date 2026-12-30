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
});

async function catalogData(input: z.infer<typeof catalogInput>) {
  const db = publicClient();
  const search = input.search;
  const include = (sector: string) => input.sector === "all" || input.sector === sector;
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
    include("market")
      ? db
          .from("products")
          .select(
            "id,name,description,price_mru,stock,image_url,media_urls,store_id,stores(name,city,phone)",
          )
          .eq("is_active", true)
          .ilike("name", `%${search}%`)
          .order("created_at", { ascending: false })
          .limit(30)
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
      ? db
          .from("trips")
          .select(
            "id,departure_at,arrival_at,price_mru,seats_available,status,routes(origin,destination,transport_companies(businesses(name,phone)))",
          )
          .eq("status", "scheduled")
          .gte("departure_at", new Date().toISOString())
          .order("departure_at")
          .limit(30)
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
    categories: categories.data ?? [],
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


const productDetailInput = z.object({ productId: z.string().uuid() });

export const getProductDetail = createServerFn({ method: "GET" })
  .validator(productDetailInput)
  .handler(async ({ data }) => {
    const db = publicClient();
    const { data: product, error } = await db
      .from("products")
      .select(
        "id,name,description,price_mru,stock,image_url,media_urls,store_id,stores(name,city,phone)",
      )
      .eq("id", data.productId)
      .eq("is_active", true)
      .maybeSingle();
    if (error) {
      console.error("[TIMINIT product detail query failed]", {
        message: error.message,
        code: error.code,
      });
      throw new Error("تعذر تحميل تفاصيل المنتج");
    }
    if (!product) return null;

    const paths = product.media_urls ?? [];
    if (paths.length === 0) return { ...product, media_urls: [] as string[] };
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: signed, error: signError } = await supabaseAdmin.storage
        .from("listing-media")
        .createSignedUrls(paths, 3600);
      if (signError) throw signError;
      return {
        ...product,
        media_urls: (signed ?? [])
          .map((item) => item.signedUrl)
          .filter((url): url is string => Boolean(url)),
      };
    } catch (error) {
      console.error("[TIMINIT product detail media signing unavailable]", error);
      return { ...product, media_urls: [] as string[] };
    }
  });
