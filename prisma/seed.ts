import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { toSlug } from "../src/lib/format";
import { generateStudioProductWebp } from "../src/lib/image-optimizer";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const PALETTE = [
  ["#4f46e5", "#818cf8"],
  ["#0d9488", "#5eead4"],
  ["#dc2626", "#fca5a5"],
  ["#ea580c", "#fdba74"],
  ["#7c3aed", "#c4b5fd"],
  ["#059669", "#6ee7b7"],
  ["#d97706", "#fcd34d"],
  ["#2563eb", "#93c5fd"],
  ["#db2777", "#f9a8d4"],
  ["#0891b2", "#67e8f9"],
];

function svgImage(name: string, i: number) {
  const [c1, c2] = PALETTE[i % PALETTE.length];
  const label = name.replace(/[^آ-یa-z0-9]/g, " ").trim().slice(0, 20);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
  </linearGradient></defs>
  <rect width="800" height="800" fill="url(#g)"/>
  <circle cx="400" cy="330" r="150" fill="rgba(255,255,255,0.15)"/>
  <text x="400" y="360" font-family="Segoe UI, Tahoma, sans-serif" font-size="42" fill="#fff" text-anchor="middle" font-weight="bold">${label}</text>
  <text x="400" y="430" font-family="Segoe UI, Tahoma, sans-serif" font-size="22" fill="rgba(255,255,255,0.85)" text-anchor="middle">تصویر نمونه محصول</text>
</svg>`;
}

const CATEGORIES = [
  { name: "موبایل و تبلت" },
  { name: "لپ‌تاپ و کامپیوتر" },
  { name: "صوتی و تصویری" },
  { name: "لوازم خانگی" },
  { name: "پوشاک" },
  { name: "کالای دیجیتال" },
];

const SUB_CATEGORIES: Record<string, string[]> = {
  "موبایل و تبلت": ["گوشی موبایل", "تبلت", "لوازم جانبی موبایل"],
  "لپ‌تاپ و کامپیوتر": ["لپ‌تاپ", "میزکار", "قطعات"],
  "صوتی و تصویری": ["هدفون و هندزفری", "اسپیکر", "تلویزیون"],
  "لوازم خانگی": ["آشپزخانه", "شوینده", "حرارتی و برقی"],
  "پوشاک": ["مردانه", "زنانه", "کودک"],
  "کالای دیجیتال": ["ساعت هوشمند", "دوربین", "گجت‌ها"],
};

type SeedProduct = {
  name: string;
  cat: string;
  brand: string;
  price: number;
  sale?: number;
  stock: number;
  desc: string;
  featured?: boolean;
  specs: { label: string; value: string }[];
};

const PRODUCTS: SeedProduct[] = [
  {
    name: "گوشی موبایل سامسونگ گلکسی A55",
    cat: "گوشی موبایل",
    brand: "سامسونگ",
    price: 21_500_000,
    sale: 19_800_000,
    stock: 25,
    featured: true,
    desc: "گوشی هوشمند با نمایشگر سوپر امولد، دوربین ۵۰ مگاپیکسلی و باتری ۵۰۰۰ میلی‌آمپری. گارانتی ۱۸ ماهه شرکتی.",
    specs: [
      { label: "صفحه نمایش", value: "6.6 اینچ Super AMOLED 120Hz" },
      { label: "حافظه داخلی", value: "256 گیگابایت" },
      { label: "رم", value: "8 گیگابایت" },
      { label: "دوربین اصلی", value: "50 مگاپیکسل" },
      { label: "باتری", value: "5000 میلی‌آمپر ساعت" },
    ],
  },
  {
    name: "گوشی موبایل شیائومی ردمی نوت 13",
    cat: "گوشی موبایل",
    brand: "شیائومی",
    price: 12_900_000,
    stock: 40,
    desc: "گوشی اقتصادی با نمایشگر امولد ۱۲۰ هرتز، پردازنده اسنپ‌دراگون و شارژ سریع ۶۷ وات.",
    specs: [
      { label: "صفحه نمایش", value: "6.67 اینچ AMOLED 120Hz" },
      { label: "حافظه داخلی", value: "256 گیگابایت" },
      { label: "شارژ سریع", value: "67 وات" },
    ],
  },
  {
    name: "گوشی موبایل اپل آیفون 15",
    cat: "گوشی موبایل",
    brand: "اپل",
    price: 78_000_000,
    sale: 74_500_000,
    stock: 8,
    featured: true,
    desc: "آیفون ۱۵ با تراشه A16 Bionic، دوربین دوگانه ۴۸ مگاپیکسلی و داینامیک آیلند. گارانتی ۱۲ ماهه.",
    specs: [
      { label: "تراشه", value: "Apple A16 Bionic" },
      { label: "حافظه داخلی", value: "128 گیگابایت" },
      { label: "درگاه", value: "USB-C" },
      { label: "دوربین", value: "48 + 12 مگاپیکسل" },
    ],
  },
  {
    name: "تبلت سامسونگ گلکسی Tab S9",
    cat: "تبلت",
    brand: "سامسونگ",
    price: 32_500_000,
    stock: 12,
    desc: "تبلت حرفه‌ای با نمایشگر ۱۱ اینچی AMOLED و قلم S Pen. مناسب کار و سرگرمی.",
    specs: [
      { label: "صفحه نمایش", value: "11 اینچ Dynamic AMOLED 2X" },
      { label: "اقلام همراه", value: "قلم S Pen" },
    ],
  },
  {
    name: "لپ‌تاپ ایسوس Zenbook 14",
    cat: "لپ‌تاپ",
    brand: "ایسوس",
    price: 58_000_000,
    sale: 52_000_000,
    stock: 6,
    featured: true,
    desc: "لپ‌تاپ باریک و سبک با پردازنده Core Ultra 7، ۱۶ گیگابایت رم و ۱ ترابایت SSD.",
    specs: [
      { label: "پردازنده", value: "Intel Core Ultra 7" },
      { label: "رم", value: "16 گیگابایت LPDDR5X" },
      { label: "حافظه SSD", value: "1 ترابایت NVMe" },
      { label: "وزن", value: "1.2 کیلوگرم" },
    ],
  },
  {
    name: "لپ‌تاپ ایسر Aspire 5",
    cat: "لپ‌تاپ",
    brand: "ایسر",
    price: 26_500_000,
    stock: 15,
    desc: "لپ‌تاپ اقتصادی با پردازنده Core i5 نسل ۱۳، ۸ گیگابایت رم و ۵۱۲ گیگابایت SSD.",
    specs: [
      { label: "پردازنده", value: "Intel Core i5-1335U" },
      { label: "رم", value: "8 گیگابایت" },
      { label: "حافظه", value: "512 گیگابایت SSD" },
    ],
  },
  {
    name: "مونیتور ال‌جی 27 اینچ 4K",
    cat: "میزکار",
    brand: "ال‌جی",
    price: 18_900_000,
    stock: 10,
    desc: "مانیتور ۲۷ اینچی 4K با پنل IPS و رفرش‌ریت ۶۰ هرتز. مناسب طراحی و کار اداری.",
    specs: [
      { label: "سایز", value: "27 اینچ" },
      { label: "رزولوشن", value: "3840x2160 (4K UHD)" },
      { label: "پنل", value: "IPS" },
    ],
  },
  {
    name: "هدفون بی‌سیم سونی WH-1000XM5",
    cat: "هدفون و هندزفری",
    brand: "سونی",
    price: 19_800_000,
    sale: 17_200_000,
    stock: 20,
    featured: true,
    desc: "هدفون حذف نویز فعال با بهترین کیفیت صدا، ۳۰ ساعت پخش مداوم و شارژ سریع.",
    specs: [
      { label: "حذف نویز", value: "Active Noise Cancelling (ANC)" },
      { label: "عمر باتری", value: "تا 30 ساعت" },
      { label: "اتصال", value: "Bluetooth 5.2 + جک 3.5 میلی‌متری" },
    ],
  },
  {
    name: "هدفون بی‌سیم اپل ایرپادز پرو 2",
    cat: "هدفون و هندزفری",
    brand: "اپل",
    price: 14_300_000,
    stock: 30,
    desc: "ایرپادز پرو ۲ با حذف نویز فعال، صدای فضایی و کیس شارژ MagSafe.",
    specs: [
      { label: "تراشه", value: "Apple H2" },
      { label: "مقاومت", value: "IP54 ضد آب و گرد و غبار" },
    ],
  },
  {
    name: "هندزفری شیائومی ردمی بادز 5",
    cat: "هدفون و هندزفری",
    brand: "شیائومی",
    price: 1_890_000,
    stock: 60,
    desc: "هندزفری بی‌سیم اقتصادی با بلوتوث 5.3، میکروفون و باتری ۳۰ ساعته.",
    specs: [{ label: "بلوتوث", value: "نسخه 5.3" }],
  },
  {
    name: "اسپیکر بلوتوثی جی‌بی‌ال Charge 5",
    cat: "اسپیکر",
    brand: "جی‌بی‌ال",
    price: 9_500_000,
    sale: 8_200_000,
    stock: 18,
    desc: "اسپیکر مقاوم در برابر آب با صدای قدرتمند و ۲۰ ساعت پخش موسیقی.",
    specs: [
      { label: "توان خروجی", value: "40 وات" },
      { label: "استاندارد مقاومت", value: "IP67 ضد آب" },
    ],
  },
  {
    name: "تلویزیون سامسونگ 55 اینچ 4K",
    cat: "تلویزیون",
    brand: "سامسونگ",
    price: 28_900_000,
    stock: 9,
    desc: "تلویزیون کریستال ۴K با سیستم عامل تایزن، هوش مصنوعی و کیفیت تصویر فوق‌العاده.",
    specs: [
      { label: "سایز", value: "55 اینچ" },
      { label: "سیستم عامل", value: "Tizen OS" },
    ],
  },
  {
    name: "ماشین لباسشویی ال‌جی 9 کیلو",
    cat: "شوینده",
    brand: "ال‌جی",
    price: 24_500_000,
    stock: 7,
    desc: "لباسشویی ۹ کیلویی با موتور اینورتر مستقیم، بخارشوی و ۱۴ برنامه شستشو.",
    specs: [
      { label: "ظرفیت", value: "9 کیلوگرم" },
      { label: "موتور", value: "Direct Drive Inverter" },
    ],
  },
  {
    name: "یخچال ساید بای ساید سامسونگ",
    cat: "آشپزخانه",
    brand: "سامسونگ",
    price: 87_000_000,
    sale: 79_500_000,
    stock: 2,
    featured: true,
    desc: "یخچال ساید ۲۶ فوت با تکنولوژی خنک‌کنندگی دوگانه و آب‌سردکن و یخ‌ساز.",
    specs: [
      { label: "ظرفیت", value: "26 فوت" },
      { label: "امکانات", value: "آب‌سردکن و یخ‌ساز اتوماتیک" },
    ],
  },
  {
    name: "مایکروویو پاناسونیک ۳۰ لیتری",
    cat: "آشپزخانه",
    brand: "پاناسونیک",
    price: 8_900_000,
    stock: 14,
    desc: "مایکروویو ۳۰ لیتری با گریل، سنسور پخت و ۶ سطح قدرت.",
    specs: [{ label: "ظرفیت", value: "30 لیتر" }],
  },
  {
    name: "پیراهن مردانه آستین بلند",
    cat: "مردانه",
    brand: "مدلینو",
    price: 780_000,
    sale: 620_000,
    stock: 50,
    desc: "پیراهن مردانه با پارچه نخ پنبه، یقه کلاسیک و دوخت تمیز. سایزهای M تا XXL.",
    specs: [
      { label: "جنس پارچه", value: "100% نخ پنبه" },
      { label: "قواره", value: "معمولی (Regular Fit)" },
    ],
  },
  {
    name: "مانتو زنانه پاییزه",
    cat: "زنانه",
    brand: "آوا استایل",
    price: 1_450_000,
    stock: 35,
    desc: "مانتو زنانه با پارچه کریستال، فاقد آستر و مناسب فصل پاییز. رنگ‌بندی متنوع.",
    specs: [{ label: "فصل", value: "پاییز و بهار" }],
  },
  {
    name: "کفش اسپرت مردانه",
    cat: "مردانه",
    brand: "نایکی",
    price: 2_300_000,
    sale: 1_950_000,
    stock: 28,
    featured: true,
    desc: "کفش اسپرت با زیره نرم و تنفس‌پذیر، مناسب پیاده‌روی و روزمره.",
    specs: [{ label: "جنس زیره", value: "EVA سبک و انعطاف‌پذیر" }],
  },
  {
    name: "ساعت هوشمند اپل واچ سری 9",
    cat: "ساعت هوشمند",
    brand: "اپل",
    price: 24_900_000,
    sale: 22_800_000,
    stock: 11,
    featured: true,
    desc: "اپل واچ سری ۹ با نمایشگر همیشه روشن، سنسور ضربان قلب و GPS. بند سیلیکونی.",
    specs: [
      { label: "سایز بدنه", value: "45 میلی‌متر آلومینیومی" },
      { label: "سنسورها", value: "ضربان قلب، اکسیژن خون، نوار قلب" },
    ],
  },
  {
    name: "ساعت هوشمند امیزفیت GTS 4",
    cat: "ساعت هوشمند",
    brand: "امیزفیت",
    price: 5_400_000,
    stock: 22,
    desc: "ساعت هوشمند با نمایشگر AMOLED، ۱۵۰ حالت ورزشی و ۱۴ روز باتری.",
    specs: [{ label: "عمر باتری", value: "تا 14 روز" }],
  },
  {
    name: "دوربین عکاسی کانن EOS R50",
    cat: "دوربین",
    brand: "کانن",
    price: 42_000_000,
    stock: 3,
    desc: "دوربین بدون آینه با سنسور ۲۴ مگاپیکسلی، فیلم‌برداری 4K و صفحه نمایش چرخان.",
    specs: [
      { label: "سنسور", value: "24.2 مگاپیکسل APS-C" },
      { label: "فیلم‌برداری", value: "4K 30fps" },
    ],
  },
  {
    name: "پاوربانک شیائومی 20000mAh",
    cat: "گجت‌ها",
    brand: "شیائومی",
    price: 1_650_000,
    sale: 1_390_000,
    stock: 45,
    desc: "پاوربانک ۲۰۰۰۰ میلی‌آمپری با شارژ سریع 22.5 وات و دو خروجی.",
    specs: [
      { label: "ظرفیت", value: "20000 میلی‌آمپر ساعت" },
      { label: "توان شارژ", value: "22.5 وات" },
    ],
  },
  {
    name: "کیبورد مکانیکال ردراگون",
    cat: "قطعات",
    brand: "ردراگون",
    price: 2_850_000,
    stock: 17,
    desc: "کیبورد مکانیکال با سوئیچ قرمز، نورپردازی RGB و بدنه آلومینیومی.",
    specs: [{ label: "نوع سوئیچ", value: "مکانیکال قرمز (Red Switch)" }],
  },
  {
    name: "ماوس گیمینگ لاجیتک G502",
    cat: "قطعات",
    brand: "لاجیتک",
    price: 3_200_000,
    stock: 19,
    desc: "ماوس گیمینگ با سنسور ۲۵۶۰۰ DPI، ۱۱ دکمه برنامه‌پذیر و نور RGB.",
    specs: [{ label: "سنسور", value: "HERO 25K (25600 DPI)" }],
  },
  {
    name: "کنسول بازی پلی‌استیشن 5",
    cat: "گجت‌ها",
    brand: "سونی",
    price: 32_000_000,
    stock: 0,
    desc: "کنسول بازی نسل نهم سونی با درایو بلوری، کنترلر DualSense و گارانتی ۱۲ ماهه. فعلاً موجود نیست.",
    specs: [
      { label: "حافظه", value: "825 گیگابایت SSD پرسرعت" },
      { label: "کنترلر", value: "DualSense بی‌سیم" },
    ],
  },
];

async function main() {
  console.log("حذف داده‌های قبلی...");
  await db.auditLog.deleteMany();
  await db.contactMessage.deleteMany();
  await db.banner.deleteMany();
  await db.ticketMessage.deleteMany();
  await db.supportTicket.deleteMany();
  await db.productQuestion.deleteMany();
  await db.orderStatusHistory.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.cartItem.deleteMany();
  await db.review.deleteMany();
  await db.notification.deleteMany();
  await db.wishlistItem.deleteMany();
  await db.address.deleteMany();
  await db.passwordResetToken.deleteMany();
  await db.productImage.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.discountCode.deleteMany();
  await db.setting.deleteMany();
  await db.user.deleteMany();

  console.log("ساخت دسته‌بندی‌ها...");
  let catOrder = 0;
  for (const c of CATEGORIES) {
    const parent = await db.category.create({ data: { name: c.name, slug: toSlug(c.name), sortOrder: catOrder++ } });
    let subOrder = 0;
    for (const sub of SUB_CATEGORIES[c.name] ?? []) {
      await db.category.create({
        data: { name: sub, slug: toSlug(`${c.name}-${sub}`), parentId: parent.id, sortOrder: subOrder++ },
      });
    }
  }

  const cats = await db.category.findMany();
  const catByName = (n: string) => cats.find((c) => c.name === n)!;

  console.log("ساخت محصولات و عکس‌ها...");
  const uploadDir = join(process.cwd(), "public", "uploads", "products");
  mkdirSync(uploadDir, { recursive: true });

  let i = 0;
  const createdProducts = [];
  for (const p of PRODUCTS) {
    const slug = toSlug(p.name);
    const images = [];
    for (let k = 0; k < 3; k++) {
      const file = `${slug}-${k}.webp`;
      const fullPath = join(uploadDir, file);
      if (!existsSync(fullPath)) {
        // اگر عکس واقعی برای زاویه اول و دوم وجود دارد، زاویه سوم مصنوعی اضافه نمی‌کنیم
        if (k === 2 && existsSync(join(uploadDir, `${slug}-0.webp`))) continue;
        const webpBuf = await generateStudioProductWebp({
          name: p.name,
          brand: p.brand,
          colorIndex: i,
          angle: k,
        });
        writeFileSync(fullPath, webpBuf);
      }
      images.push({ url: `/uploads/products/${file}`, alt: `${p.name} - نمای ${k + 1}`, sortOrder: k });
    }
    const created = await db.product.create({
      data: {
        name: p.name,
        slug,
        sku: `SHP-${String(1001 + i)}`,
        brand: p.brand,
        price: p.price,
        salePrice: p.sale ?? null,
        stock: p.stock,
        featured: p.featured ?? false,
        description: p.desc,
        specs: p.specs,
        views: Math.floor(20 + i * 7),
        categoryId: catByName(p.cat).id,
        images: { create: images },
      },
    });
    createdProducts.push(created);
    i++;
  }

  console.log("ساخت کاربران...");
  const admin = await db.user.create({
    data: {
      name: "مدیر فروشگاه",
      email: "admin@shop.ir",
      phone: "09121112233",
      password: await bcrypt.hash("admin123", 10),
      role: "ADMIN",
    },
  });
  const user = await db.user.create({
    data: {
      name: "علی رضایی",
      email: "ali@shop.ir",
      phone: "09121234567",
      password: await bcrypt.hash("user123", 10),
    },
  });

  console.log("ساخت سفارش‌های نمونه...");
  const now = Date.now();
  const order1 = await db.order.create({
    data: {
      orderNumber: "1001",
      status: "DELIVERED",
      subtotal: 19_800_000,
      discount: 500_000,
      discountCode: "WELCOME10",
      shippingCost: 0,
      total: 19_300_000,
      customerName: "علی رضایی",
      customerPhone: "09121234567",
      customerEmail: "ali@shop.ir",
      province: "تهران",
      city: "تهران",
      postalCode: "1969814175",
      address: "تهران، تهران — خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳",
      paymentGateway: "simulation",
      paymentRef: "SIM-849201",
      shippingCarrier: "پست پیشتاز",
      trackingCode: "12847593018475920184",
      paidAt: new Date(now - 5 * 86400_000),
      shippedAt: new Date(now - 4 * 86400_000),
      deliveredAt: new Date(now - 2 * 86400_000),
      createdAt: new Date(now - 5 * 86400_000),
      userId: user.id,
      items: {
        create: [
          {
            productId: createdProducts[0].id,
            productName: createdProducts[0].name,
            price: 19_800_000,
            quantity: 1,
          },
        ],
      },
      statusHistory: {
        create: [
          { toStatus: "PENDING", note: "سفارش توسط مشتری ثبت شد", changedBy: "علی رضایی", createdAt: new Date(now - 5 * 86400_000) },
          { fromStatus: "PENDING", toStatus: "PAID", note: "پرداخت آنلاین با موفقیت تایید شد", changedBy: "سیستم", createdAt: new Date(now - 5 * 86400_000 + 120_000) },
          { fromStatus: "PAID", toStatus: "SHIPPED", note: "تحویل به پست پیشتاز", changedBy: "مدیر فروشگاه", createdAt: new Date(now - 4 * 86400_000) },
          { fromStatus: "SHIPPED", toStatus: "DELIVERED", note: "تحویل گیرنده شد", changedBy: "مدیر فروشگاه", createdAt: new Date(now - 2 * 86400_000) },
        ],
      },
    },
  });

  await db.order.create({
    data: {
      orderNumber: "1002",
      status: "SHIPPED",
      subtotal: 17_200_000,
      discount: 0,
      shippingCost: 0,
      total: 17_200_000,
      customerName: "علی رضایی",
      customerPhone: "09121234567",
      customerEmail: "ali@shop.ir",
      province: "تهران",
      city: "تهران",
      postalCode: "1969814175",
      address: "تهران، تهران — خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳",
      paymentGateway: "simulation",
      paymentRef: "SIM-992314",
      shippingCarrier: "تیپاکس",
      trackingCode: "TPX-49201847",
      paidAt: new Date(now - 2 * 86400_000),
      shippedAt: new Date(now - 1 * 86400_000),
      createdAt: new Date(now - 2 * 86400_000),
      userId: user.id,
      items: {
        create: [
          {
            productId: createdProducts[7].id,
            productName: createdProducts[7].name,
            price: 17_200_000,
            quantity: 1,
          },
        ],
      },
      statusHistory: {
        create: [
          { toStatus: "PENDING", note: "ثبت سفارش", changedBy: "علی رضایی", createdAt: new Date(now - 2 * 86400_000) },
          { fromStatus: "PENDING", toStatus: "PAID", note: "پرداخت موفق", changedBy: "سیستم", createdAt: new Date(now - 2 * 86400_000 + 90_000) },
          { fromStatus: "PAID", toStatus: "SHIPPED", note: "ارسال با تیپاکس", changedBy: "مدیر فروشگاه", createdAt: new Date(now - 1 * 86400_000) },
        ],
      },
    },
  });

  console.log("ساخت نظرات و پرسش‌های نمونه...");
  const comments = [
    "کیفیت عالی داشت، ارسال هم سریع بود. خرید از این فروشگاه رو پیشنهاد می‌کنم.",
    "دقیقاً مطابق توضیحات بود. ممنون از تیم فروشگاه.",
    "قیمت مناسب و بسته‌بندی خوب. راضی بودم.",
    "کیفیت قابل قبوله ولی بسته‌بندی می‌تونست بهتر باشه.",
    "بعد از دو هفته استفاده، راضی‌ام. ارزش خرید داره.",
    "ارسال سریع و پشتیبانی پاسخگو. خرید بعدی هم از اینجا انجام می‌دم.",
  ];
  for (const [idx, product] of createdProducts.slice(0, 8).entries()) {
    await db.review.create({
      data: {
        rating: 3 + (idx % 3),
        comment: comments[idx % comments.length],
        status: "APPROVED",
        isVerifiedPurchase: idx === 0,
        adminReply: idx === 0 ? "سپاس از خرید و اعتماد شما! خوشحالیم که از کیفیت محصول راضی بودید." : null,
        repliedAt: idx === 0 ? new Date(now - 86400_000) : null,
        userId: user.id,
        productId: product.id,
      },
    });
    await db.review.create({
      data: {
        rating: 4 + (idx % 2),
        comment: "کیفیت عالی داشت، ارسال هم سریع بود. خرید از این فروشگاه رو پیشنهاد می‌کنم.",
        status: "APPROVED",
        userId: admin.id,
        productId: product.id,
      },
    });
  }

  await db.productQuestion.createMany({
    data: [
      {
        productId: createdProducts[0].id,
        userId: user.id,
        question: "آیا این گوشی رجیستر شده و دارای کد فعال‌سازی همتا است؟",
        answer: "بله، تمامی گوشی‌های فروشگاه با گارانتی رسمی شرکتی و کد فعال‌سازی همتا ارسال می‌شوند.",
        answeredAt: new Date(now - 86400_000),
        status: "APPROVED",
      },
      {
        productId: createdProducts[4].id,
        userId: user.id,
        question: "آیا قابلیت ارتقای رم دارد؟",
        status: "PENDING",
      },
    ],
  });

  console.log("ساخت تیکت پشتیبانی نمونه...");
  await db.supportTicket.create({
    data: {
      ticketNumber: "TK-1001",
      userId: user.id,
      orderId: order1.id,
      subject: "سوال درباره فاکتور رسمی سفارش #1001",
      department: "ORDER",
      priority: "NORMAL",
      status: "ANSWERED",
      messages: {
        create: [
          {
            senderId: user.id,
            isAdmin: false,
            message: "سلام، چطور می‌تونم نسخه چاپی فاکتور سفارشم رو دریافت کنم؟",
            createdAt: new Date(now - 2 * 86400_000),
          },
          {
            senderId: admin.id,
            isAdmin: true,
            message: "سلام علی عزیز، از صفحه جزئیات سفارش روی دکمه «مشاهده و چاپ فاکتور» کلیک کنید تا نسخه کامل فاکتور نمایش داده شود.",
            createdAt: new Date(now - 86400_000),
          },
        ],
      },
    },
  });

  console.log("ساخت بنرهای صفحه اصلی...");
  await db.banner.createMany({
    data: [
      {
        title: "به فروشگاه نمونه خوش آمدید",
        subtitle: "فروشگاه اینترنتی با بهترین قیمت‌ها، ضمانت اصالت کالا و ارسال سریع به سراسر کشور",
        linkUrl: "/products",
        buttonText: "مشاهده محصولات",
        bgFrom: "#4f46e5",
        bgTo: "#7c3aed",
        position: "HERO",
        sortOrder: 0,
        active: true,
      },
      {
        title: "جشنواره تخفیف‌های ویژه فصل",
        subtitle: "تا ۲۵٪ تخفیف روی کالای دیجیتال، موبایل و لوازم خانگی — ارسال رایگان بالای ۳ میلیون تومان",
        linkUrl: "/products?onSale=1",
        buttonText: "مشاهده تخفیف‌ها",
        bgFrom: "#0f766e",
        bgTo: "#0284c7",
        position: "BOTTOM",
        sortOrder: 0,
        active: true,
      },
    ],
  });

  console.log("ساخت آدرس‌های نمونه...");
  await db.address.create({
    data: {
      userId: user.id,
      title: "خانه",
      receiverName: "علی رضایی",
      receiverPhone: "09121234567",
      province: "تهران",
      city: "تهران",
      address: "خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳",
      postalCode: "1969814175",
      isDefault: true,
    },
  });
  await db.address.create({
    data: {
      userId: user.id,
      title: "محل کار",
      receiverName: "علی رضایی",
      receiverPhone: "09121234567",
      province: "تهران",
      city: "کرج",
      address: "میدان آزادی، برج تجاری، طبقه ۵",
      postalCode: "3145698712",
    },
  });

  console.log("ساخت علاقه‌مندی‌های نمونه...");
  for (const p of createdProducts.slice(0, 3)) {
    await db.wishlistItem.create({ data: { userId: user.id, productId: p.id } });
  }

  console.log("ساخت کدهای تخفیف...");
  await db.discountCode.createMany({
    data: [
      {
        code: "WELCOME10",
        type: "PERCENT",
        value: 10,
        maxAmount: 500_000,
        minAmount: 500_000,
        usedCount: 1,
        expiresAt: new Date(now + 30 * 86400_000),
      },
      { code: "FIXED200", type: "FIXED", value: 200_000, minAmount: 1_000_000 },
      { code: "SUMMER15", type: "PERCENT", value: 15, maxAmount: 800_000, usageLimit: 100 },
    ],
  });

  console.log("ساخت اعلان‌های نمونه...");
  await db.notification.createMany({
    data: [
      { userId: user.id, title: "خوش آمدید 👋", message: "ثبت‌نام شما با موفقیت انجام شد. از امکانات حساب کاربری لذت ببرید!", type: "WELCOME", read: false },
      { userId: user.id, title: "پاسخ به تیکت #TK-1001", message: "تیم پشتیبانی به تیکت شما پاسخ داد.", type: "TICKET", read: false },
      { userId: user.id, title: "ارسال رایگان 🚚", message: "با خرید بالای ۳ میلیون تومان، هزینه ارسال رایگان است.", type: "INFO", read: true },
      { userId: admin.id, title: "خوش آمدید 👋", message: "به پنل مدیریت فروشگاه خوش آمدید.", type: "WELCOME", read: false },
      { userId: admin.id, title: "سفارش جدید #1002", message: "سفارش جدید به مبلغ ۱۷,۲۰۰,۰۰۰ تومان ثبت شد.", type: "ORDER", orderId: order1.id, read: false },
    ],
  });

  console.log("ساخت تنظیمات فروشگاه...");
  await db.setting.createMany({
    data: [
      { key: "store_name", value: "فروشگاه نمونه" },
      { key: "store_description", value: "فروشگاه اینترنتی با بهترین قیمت‌ها و ارسال سریع به سراسر کشور" },
      { key: "phone", value: "۰۲۱-۹۱۰۰۰۰۰۰" },
      { key: "email", value: "info@shop.ir" },
      { key: "store_email", value: "noreply@shop.ir" },
      { key: "store_url", value: "http://localhost:3000" },
      { key: "address", value: "تهران، خیابان ولیعصر، مرکز خرید نمونه" },
      { key: "instagram", value: "" },
      { key: "telegram", value: "" },
      { key: "whatsapp", value: "" },
      { key: "enamad_code", value: "" },
      { key: "zarinpal_merchant", value: "" },
      { key: "shipping_fee", value: "35000" },
      { key: "free_shipping_threshold", value: "3000000" },
      { key: "low_stock_threshold", value: "3" },
      { key: "cod_enabled", value: "true" },
      { key: "cod_cancel_hours", value: "24" },
      { key: "maintenance_mode", value: "false" },
      { key: "order_counter", value: "1002" },
    ],
  });

  await db.auditLog.create({
    data: {
      actorId: admin.id,
      actorName: admin.name,
      action: "SEED",
      entityType: "SYSTEM",
      details: "راه‌اندازی اولیه فروشگاه و داده‌های نمونه",
    },
  });

  console.log("✓ دیتای نمونه با موفقیت ساخته شد");
  console.log("  ادمین: admin@shop.ir / admin123");
  console.log("  کاربر: ali@shop.ir / user123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
