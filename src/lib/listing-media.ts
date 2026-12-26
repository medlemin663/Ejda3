// Listing media upload to the private `listing-media` storage bucket.
//
// Storage policies (see supabase migrations 0006/0009/0012) require the first
// path segment to be the owner's user id, allow authenticated uploads only,
// and let owners read their own objects. Public catalogue reads never touch
// storage directly: catalog.functions.ts signs URLs server-side for products
// and rental items. Services have no media_urls column, so their single
// image is stored as a signed URL inside image_url (see resolveServiceImage).
import { supabase } from "@/integrations/supabase/client";

export const LISTING_MEDIA_BUCKET = "listing-media";
export const MAX_LISTING_MEDIA_FILES = 4;
export const MAX_LISTING_MEDIA_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;

export function validateListingMediaFiles(files: FileList | File[]): string | null {
  const list = [...files];
  if (list.length === 0) return "اختر صورة واحدة على الأقل أو اترك الحقل فارغاً.";
  if (list.length > MAX_LISTING_MEDIA_FILES) {
    return `يمكن رفع ${MAX_LISTING_MEDIA_FILES} صور كحد أقصى في المرة الواحدة.`;
  }
  for (const file of list) {
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      return "الصور المدعومة فقط: JPG أو PNG أو WebP أو AVIF.";
    }
    if (file.size === 0) return "يوجد ملف فارغ في الاختيار. أعد اختيار الصور.";
    if (file.size > MAX_LISTING_MEDIA_BYTES) {
      return "حجم الصورة الأقصى 5 ميغابايت لكل صورة.";
    }
  }
  return null;
}

function storageExtension(file: File): string {
  switch (file.type) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
    default:
      return "jpg";
  }
}

/**
 * Uploads validated images under `<userId>/listings/<folder>/<timestamp>-<n>.<ext>`
 * and returns the storage paths in selection order. Throws a user-facing
 * Arabic Error on any failure; callers should surface it via toast.
 */
export async function uploadListingMedia(
  files: FileList | File[],
  folder: string,
): Promise<string[]> {
  const validationError = validateListingMediaFiles(files);
  if (validationError) throw new Error(validationError);
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) throw new Error("سجل الدخول أولاً لرفع الصور.");
  const list = [...files];
  const stamp = Date.now();
  const paths: string[] = [];
  for (const [index, file] of list.entries()) {
    const path = `${user.id}/listings/${folder}/${stamp}-${index}.${storageExtension(file)}`;
    const { error } = await supabase.storage.from(LISTING_MEDIA_BUCKET).upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) {
      throw new Error(`تعذر رفع الصور: ${error.message}`);
    }
    paths.push(path);
  }
  return paths;
}

/**
 * Creates a signed URL (1 hour, matching the catalogue) for a single stored
 * object. Used for services.image_url, whose column has no separate
 * media_urls array to sign at read time.
 */
export async function createListingMediaSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(LISTING_MEDIA_BUCKET)
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) {
    throw new Error("تعذر تجهيز رابط الصورة. حاول مرة أخرى.");
  }
  return data.signedUrl;
}
