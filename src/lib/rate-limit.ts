type BucketEntry = { count: number; resetAt: number };

const buckets = new Map<string, Map<string, BucketEntry>>();
const MAX_ENTRIES_PER_BUCKET = 5000;

/**
 * محدودکننده نرخ درخواست (Rate Limiter) با سقف حافظه ضد-OOM و پاک‌سازی خودکار
 */
export function checkRateLimit(bucket: string, key: string, limit: number, windowMs: number): boolean {
  let map = buckets.get(bucket);
  if (!map) {
    map = new Map();
    buckets.set(bucket, map);
  }

  const now = Date.now();
  if (map.size >= 500) {
    for (const [k, v] of map.entries()) {
      if (now > v.resetAt) map.delete(k);
    }
    // در صورت ترافیک سنگین (DDoS) قدیمی‌ترین کلیدها حذف می‌شوند تا حافظه سرریز نشود
    while (map.size >= MAX_ENTRIES_PER_BUCKET) {
      const oldestKey = map.keys().next().value;
      if (oldestKey === undefined) break;
      map.delete(oldestKey);
    }
  }

  const entry = map.get(key);
  if (!entry || now > entry.resetAt) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count++;
  return true;
}

/**
 * استخراج IP کلاینت با اولویت هدرهای تنظیم‌شده توسط Reverse Proxy معتبر (Cloudflare / Nginx)
 */
export function extractIpFromHeaders(h: { get(name: string): string | null }): string {
  const cfIp = h.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = h.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const fwd = h.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      // آخرین IP اضافه‌شده توسط پروکسی مطمئن‌تر از اولین مقدار جعل‌پذیر است
      return parts[parts.length - 1] || "unknown";
    }
  }
  return "unknown";
}

export function getClientIp(req: Request): string {
  return extractIpFromHeaders(req.headers);
}
