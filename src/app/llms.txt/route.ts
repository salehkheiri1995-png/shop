import { NextResponse } from "next/server";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { getCachedHomeData } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  const [settings, homeData] = await Promise.all([getSettings(), getCachedHomeData()]);
  const baseUrl = getSafeBaseUrl(settings);
  const storeName = setting(settings, "store_name", "هادینو");
  const storeTagline = setting(settings, "store_tagline", "خرید آنلاین با ضمانت اصالت و ارسال سریع");
  const storeDesc =
    setting(settings, "store_description", "") ||
    `فروشگاه اینترنتی و مارکت‌پلیس چندفروشندگی ${storeName} با ضمانت اصالت کالا، ارسال سریع و پشتیبانی مستقیم.`;
  const phone = setting(settings, "phone", "");
  const email = setting(settings, "email", "");

  const categoryLines = homeData.categories
    .slice(0, 12)
    .map((c) => `- [${c.name}](${baseUrl}/products?category=${encodeURIComponent(c.slug)})`);

  const vendorLines = homeData.sortedTopVendors
    .slice(0, 8)
    .map(
      (v) =>
        `- [${v.name}](${baseUrl}/stores/${encodeURIComponent(v.slug)})${v.tagline ? `: ${v.tagline}` : ""}`
    );

  const featuredLines = homeData.featuredRaw
    .slice(0, 8)
    .map((p) => `- [${p.name}](${baseUrl}/products/${encodeURIComponent(p.slug)})`);

  const lines: string[] = [
    `# ${storeName}`,
    "",
    `> ${storeTagline}. ${storeDesc}`,
    "",
    "## Main Storefront Pages",
    `- [صفحه اصلی (${storeName})](${baseUrl}/): ویترین اصلی، محصولات ویژه و فروشگاه‌های برگزیده`,
    `- [همه محصولات](${baseUrl}/products): جست‌وجو و فیلتر کامل کالاها بر اساس دسته، برند، قیمت و موجودی`,
    `- [فروشگاه‌ها و غرفه‌ها](${baseUrl}/stores): فهرست فروشگاه‌های تاییدشده در مارکت‌پلیس`,
    `- [فروشنده شوید (ثبت‌نام غرفه)](${baseUrl}/seller/register): ایجاد فروشگاه اختصاصی برای فروشندگان`,
    `- [پیگیری سفارش](${baseUrl}/track-order): استعلام وضعیت و کد رهگیری مرسوله`,
    `- [تماس با ما و پشتیبانی](${baseUrl}/contact): ارسال پیام مستقیم و اطلاعات تماس`,
    `- [درباره ما](${baseUrl}/about): معرفی ${storeName}`,
    `- [قوانین و مقررات](${baseUrl}/terms): شرایط خرید، ارسال و بازگشت کالا`,
    `- [حریم خصوصی](${baseUrl}/privacy): سیاست حفاظت از اطلاعات کاربران`,
    `- [نقشه سایت (Sitemap)](${baseUrl}/sitemap.xml): فهرست کامل صفحات و کالاها`,
    "",
  ];

  if (categoryLines.length > 0) {
    lines.push("## Product Categories", ...categoryLines, "");
  }

  if (vendorLines.length > 0) {
    lines.push("## Featured Stores", ...vendorLines, "");
  }

  if (featuredLines.length > 0) {
    lines.push("## Featured Products", ...featuredLines, "");
  }

  if (phone || email) {
    lines.push("## Contact");
    if (phone) lines.push(`- Phone: ${phone}`);
    if (email) lines.push(`- Email: ${email}`);
    lines.push("");
  }

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
