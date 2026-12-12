import { unlinkSync } from "node:fs";
import { resolve, sep } from "node:path";

const UPLOADS_ROOT = resolve(process.cwd(), "public", "uploads");

const SAFE_LOCAL_UPLOAD_RE =
  /^\/uploads\/(products|categories|banners|branding|vendors|avatars|fonts)\/[a-zA-Z0-9._-]+\.(webp|png|jpe?g|avif|gif|woff2|woff|ttf|otf)$/i;

const SAFE_IMAGE_UPLOAD_RE =
  /^\/uploads\/(products|categories|banners|branding|vendors|avatars)\/[a-zA-Z0-9._-]+\.(webp|png|jpe?g|avif|gif)$/i;

export const MAX_PG_INT = 2_147_483_647;

export function getAuthSecretString(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET تنظیم نشده یا کوتاه‌تر از ۱۶ کاراکتر است");
  }
  return secret;
}

/**
 * اعتبارسنجی مسیر فایل آپلودشده محلی (جلوگیری کامل از Path Traversal و دامنه‌های خارجی نامعتبر)
 */
export function isSafeLocalUploadUrl(url: string | null | undefined, imagesOnly = true): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.includes("..") || trimmed.includes("\\") || trimmed.includes("\0")) return false;
  return imagesOnly ? SAFE_IMAGE_UPLOAD_RE.test(trimmed) : SAFE_LOCAL_UPLOAD_RE.test(trimmed);
}

/**
 * حذف ایمن فایل داخل public/uploads با بررسی Canonical Path (جلوگیری از حذف فایل‌های خارج از uploads)
 */
export function safeRemoveLocalUpload(url: string | null | undefined): void {
  if (!isSafeLocalUploadUrl(url, false)) return;
  const relPath = url!.trim().replace(/^\/uploads\//, "");
  const resolved = resolve(UPLOADS_ROOT, relPath);
  if (!resolved.startsWith(UPLOADS_ROOT + sep)) return;
  try {
    unlinkSync(resolved);
  } catch {
    // ignore missing file
  }
}

/**
 * اعتبارسنجی آدرس لینک‌ها در بنر و دکمه‌ها (جلوگیری از javascript: و data: XSS)
 */
export function isSafeHref(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeHref(raw: string | null | undefined, fallback = "/products"): string {
  if (!raw || !raw.trim()) return fallback;
  return isSafeHref(raw) ? raw.trim() : fallback;
}

/**
 * بررسی Fail-Closed مبدأ درخواست برای مسیرهای API تغییر‌دهنده (جلوگیری از CSRF)
 */
export function assertSameOrigin(req: Request): boolean {
  const rawHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim().toLowerCase();
  if (!rawHost) return false;

  const allowedHosts = new Set<string>([rawHost]);
  const storeUrl = process.env.STORE_URL?.trim();
  if (storeUrl) {
    try {
      allowedHosts.add(new URL(storeUrl).host.toLowerCase());
    } catch {
      // ignore invalid env
    }
  }

  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return allowedHosts.has(new URL(origin).host.toLowerCase());
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return allowedHosts.has(new URL(referer).host.toLowerCase());
    } catch {
      return false;
    }
  }

  // درخواست‌های تغییر‌دهنده بدون Origin و Referer در محیط مرورگر مسدود می‌شوند (Fail-Closed)
  return false;
}

export function isValidBoundedInt(n: unknown, min = 0, max = MAX_PG_INT): n is number {
  return typeof n === "number" && Number.isInteger(n) && Number.isFinite(n) && n >= min && n <= max;
}
