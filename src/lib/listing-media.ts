// Listing media upload to the private `listing-media` storage bucket.
// Storage policies require the first path segment to be the owner's user id.
import { supabase } from "@/integrations/supabase/client";

export const LISTING_MEDIA_BUCKET = "listing-media";
export const MAX_LISTING_MEDIA_FILES = 4;
export const MAX_LISTING_MEDIA_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
type ListingImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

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

export function sanitizeListingMediaFolder(folder: string): string {
  const normalized = folder.trim();
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(normalized)) {
    throw new Error("مسار مجلد الصور غير صالح.");
  }
  return normalized;
}

/** Detect the actual file signature; never trust the browser-provided MIME type alone. */
export async function detectListingImageType(file: File): Promise<ListingImageType | null> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  if (isPng) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  const ascii = String.fromCharCode(...bytes);
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return "image/webp";
  if (ascii.slice(4, 12).startsWith("ftypavif") || ascii.slice(4, 12).startsWith("ftypavis")) {
    return "image/avif";
  }
  return null;
}

function storageExtension(type: ListingImageType): string {
  switch (type) {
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

function uniqueUploadId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Uploads signature-checked images under <userId>/listings/<folder>/<uuid>-<n>.<ext>.
 * If one upload fails, previously uploaded objects in this batch are removed.
 */
export async function uploadListingMedia(
  files: FileList | File[],
  folder: string,
): Promise<string[]> {
  const validationError = validateListingMediaFiles(files);
  if (validationError) throw new Error(validationError);
  const safeFolder = sanitizeListingMediaFolder(folder);
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) throw new Error("سجل الدخول أولاً لرفع الصور.");

  const list = [...files];
  const uploadId = uniqueUploadId();
  const paths: string[] = [];
  try {
    for (const [index, file] of list.entries()) {
      const detectedType = await detectListingImageType(file);
      if (!detectedType || detectedType !== file.type) {
        throw new Error(
          "محتوى أحد الملفات لا يطابق نوع الصورة المعلن. اختر صورة سليمة بصيغة مدعومة.",
        );
      }
      const path = `${user.id}/listings/${safeFolder}/${uploadId}-${index}.${storageExtension(detectedType)}`;
      const { error } = await supabase.storage.from(LISTING_MEDIA_BUCKET).upload(path, file, {
        contentType: detectedType,
        upsert: false,
      });
      if (error) throw new Error("تعذر رفع الصور. تحقق من الاتصال ثم حاول مجدداً.");
      paths.push(path);
    }
    return paths;
  } catch (error) {
    if (paths.length) {
      const { error: cleanupError } = await supabase.storage
        .from(LISTING_MEDIA_BUCKET)
        .remove(paths);
      if (cleanupError) {
        console.error("[TIMINIT listing media cleanup]", cleanupError);
      }
    }
    throw error instanceof Error ? error : new Error("تعذر رفع الصور. حاول مجدداً.");
  }
}

/** Creates a one-hour signed URL for a private listing image. */
export async function createListingMediaSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(LISTING_MEDIA_BUCKET)
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) {
    throw new Error("تعذر تجهيز رابط الصورة. حاول مرة أخرى.");
  }
  return data.signedUrl;
}
