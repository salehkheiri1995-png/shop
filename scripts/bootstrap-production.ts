import "dotenv/config";
import { execSync } from "node:child_process";
import { db } from "../src/lib/db";

async function setIfMissing(key: string, value: string) {
  await db.setting.upsert({
    where: { key },
    update: {},
    create: { key, value },
  });
}

async function setForce(key: string, value: string) {
  await db.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

async function main() {
  const existingProducts = await db.product.count();
  if (existingProducts === 0) {
    console.log("دیتابیس خالی است — اجرای seed اولیه محصولات و کاربران...");
    execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
  } else {
    console.log(`دیتابیس از قبل ${existingProducts} محصول دارد — seed پایه رد شد.`);
  }

  const existingVendors = await db.vendor.count();
  if (existingVendors === 0) {
    console.log("ثبت فروشگاه‌های نمونه مارکت‌پلیس...");
    execSync("npx tsx scripts/seed-demo-vendors.ts", { stdio: "inherit" });
  }

  const storeUrl = (process.env.STORE_URL || "https://hadinoshop.ir").replace(/\/+$/, "");

  await setIfMissing("store_name", "هادینو");
  await setIfMissing("store_tagline", "مارکت‌پلیس و فروشگاه آنلاین با ضمانت اصالت و ارسال سریع");
  await setForce("store_url", storeUrl);

  // تنظیمات امنیتی اجباری سرور واقعی
  await setForce("cod_enabled", "false");
  await setForce("allow_test_payment", "false");
  await setForce("otp_sandbox", "false");
  await setForce("zarinpal_sandbox", "false");

  // اطمینان از اینکه بنرهای اصلی تصویر واقعی WebP داشته باشند
  await db.banner.updateMany({
    where: { position: "HERO", imageUrl: null },
    data: { imageUrl: "/uploads/banners/hero-editorial.webp", title: "به هادینو خوش آمدید" },
  });
  await db.banner.updateMany({
    where: { position: "BOTTOM", imageUrl: null },
    data: { imageUrl: "/uploads/banners/promo-editorial.webp" },
  });

  console.log(`راه‌اندازی دیتابیس و تنظیمات امنیتی برای ${storeUrl} با موفقیت کامل شد.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[bootstrap-production] Error:", err);
    process.exit(1);
  });
