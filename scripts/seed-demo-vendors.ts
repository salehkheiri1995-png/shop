import "dotenv/config";
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";

async function main() {
  const sellerPass = await bcrypt.hash("seller123", 10);

  // ۱. فروشنده نمونه اول: دیجیتال و گجت
  const seller1 = await db.user.upsert({
    where: { email: "seller@shop.ir" },
    update: { role: "SELLER", isBanned: false },
    create: {
      name: "مهدی کریمی",
      email: "seller@shop.ir",
      phone: "09123456780",
      password: sellerPass,
      role: "SELLER",
    },
  });

  const vendor1 = await db.vendor.upsert({
    where: { userId: seller1.id },
    update: {
      status: "APPROVED",
      isVerified: true,
      shippingFee: 45000,
      freeShippingThreshold: 5000000,
      shippingNote: "ارسال با پست پیشتاز و بسته‌بندی ضدضربه ۲۴ ساعته از تهران",
    },
    create: {
      userId: seller1.id,
      name: "تکنو پارس",
      slug: "techno-pars",
      tagline: "عرضه مستقیم کالای دیجیتال، گجت و لوازم جانبی اورجینال",
      description:
        "فروشگاه تخصصی تکنو پارس با بیش از ۸ سال سابقه در تامین مستقیم موبایل، ساعت هوشمند، هدفون و تجهیزات دیجیتال با گارانتی معتبر و ارسال سریع.",
      banner: "/uploads/banners/hero-editorial.webp",
      accentColor: "#1d4ed8",
      city: "تهران",
      phone: "02188776655",
      iban: "IR820540102680020817909002",
      bankAccountName: "مهدی کریمی",
      shippingFee: 45000,
      freeShippingThreshold: 5000000,
      shippingNote: "ارسال با پست پیشتاز و بسته‌بندی ضدضربه ۲۴ ساعته از تهران",
      commissionRate: 8,
      status: "APPROVED",
      isVerified: true,
    },
  });

  // ۲. فروشنده نمونه دوم: پوشاک، کیف و کفش
  const seller2 = await db.user.upsert({
    where: { email: "boutique@shop.ir" },
    update: { role: "SELLER", isBanned: false },
    create: {
      name: "سارا محمدی",
      email: "boutique@shop.ir",
      phone: "09123456781",
      password: sellerPass,
      role: "SELLER",
    },
  });

  const vendor2 = await db.vendor.upsert({
    where: { userId: seller2.id },
    update: {
      status: "APPROVED",
      isVerified: true,
      shippingFee: 35000,
      freeShippingThreshold: 1500000,
      shippingNote: "ارسال با تیپاکس و پست پیشتاز از اصفهان ظرف ۲۴ ساعت",
    },
    create: {
      userId: seller2.id,
      name: "بوتیک رادین استایل",
      slug: "radin-style",
      tagline: "کلکسیون اختصاصی پوشاک، کفش و اکسسوری روز",
      description:
        "بوتیک رادین استایل با تمرکز بر پارچه‌های باکیفیت، دوخت تمیز و طراحی مدرن، بهترین استایل‌های فصل را مستقیم به دست شما می‌رساند.",
      banner: "/uploads/banners/promo-editorial.webp",
      accentColor: "#a84832",
      city: "اصفهان",
      phone: "03136654433",
      iban: "IR410170000000105421987001",
      bankAccountName: "سارا محمدی",
      shippingFee: 35000,
      freeShippingThreshold: 1500000,
      shippingNote: "ارسال با تیپاکس و پست پیشتاز از اصفهان ظرف ۲۴ ساعت",
      commissionRate: 10,
      status: "APPROVED",
      isVerified: true,
    },
  });

  // اتصال بخشی از محصولات واقعی موجود به این دو فروشگاه (بقیه روی فروشگاه مادر باقی می‌مانند)
  const products = await db.product.findMany({
    where: { active: true },
    include: { category: { select: { name: true, slug: true } } },
    orderBy: { createdAt: "asc" },
  });

  let v1Count = 0;
  let v2Count = 0;

  for (const p of products) {
    if (p.vendorId) continue;
    const catName = p.category?.name ?? "";
    if (
      (catName.includes("موبایل") ||
        catName.includes("لپ") ||
        catName.includes("دیجیتال") ||
        catName.includes("صوتی") ||
        p.name.includes("ساعت") ||
        p.name.includes("هدفون") ||
        p.name.includes("آیفون") ||
        p.name.includes("گلکسی")) &&
      v1Count < 6
    ) {
      await db.product.update({ where: { id: p.id }, data: { vendorId: vendor1.id } });
      v1Count++;
    } else if (
      (catName.includes("پوشاک") ||
        catName.includes("مد") ||
        catName.includes("کفش") ||
        p.name.includes("کفش") ||
        p.name.includes("پیراهن") ||
        p.name.includes("مانتو")) &&
      v2Count < 5
    ) {
      await db.product.update({ where: { id: p.id }, data: { vendorId: vendor2.id } });
      v2Count++;
    }
  }

  console.log(`Seeded vendors: ${vendor1.name} (+${v1Count} products), ${vendor2.name} (+${v2Count} products)`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
