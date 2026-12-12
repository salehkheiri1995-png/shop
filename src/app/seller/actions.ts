"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser, createSession, requireSeller } from "@/lib/auth";
import { notify, notifyAdmins } from "@/lib/notify";
import { getSettings, setting } from "@/lib/settings";
import { clearPublicCache } from "@/lib/public-cache";
import { checkRateLimit } from "@/lib/rate-limit";
import { toEnDigits } from "@/lib/format";
import { isValidHexColor } from "@/lib/theme";
import { isSafeLocalUploadUrl, isValidBoundedInt, MAX_PG_INT } from "@/lib/security";
import { getVendorWalletStats, isReservedVendorSlug, normalizeVendorSlug, syncOrderStatusFromShipments } from "@/lib/vendor";
import type { ItemFulfillmentStatus } from "@/generated/prisma/enums";

export type SellerProductSpecInput = { label: string; value: string };

const vendorSchema = z.object({
  name: z.string().trim().min(2, "نام فروشگاه حداقل ۲ حرف باشد").max(80),
  slug: z.string().trim().min(2, "آدرس یکتای فروشگاه حداقل ۲ کاراکتر باشد").max(60),
  tagline: z.string().trim().max(120).optional().or(z.literal("")),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  city: z.string().trim().max(60).optional().or(z.literal("")),
  phone: z
    .string()
    .trim()
    .regex(/^0\d{9,10}$/, "شماره تماس معتبر نیست (مثال: 09121234567)")
    .optional()
    .or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  instagram: z.string().trim().max(200).optional().or(z.literal("")),
  telegram: z.string().trim().max(200).optional().or(z.literal("")),
  whatsapp: z.string().trim().max(200).optional().or(z.literal("")),
  iban: z.string().trim().max(40).optional().or(z.literal("")),
  bankAccountName: z.string().trim().max(80).optional().or(z.literal("")),
  accentColor: z.string().trim().optional().or(z.literal("")),
  logo: z.string().trim().max(300).optional().or(z.literal("")),
  banner: z.string().trim().max(300).optional().or(z.literal("")),
});

export async function registerVendor(formData: FormData) {
  const currentUser = await getCurrentUser();
  const rateKey = currentUser?.id ?? toEnDigits(String(formData.get("ownerEmail") ?? "guest")).trim().toLowerCase();
  if (!checkRateLimit("vendor-reg", rateKey, 6, 60_000)) {
    return { error: "تعداد درخواست‌ها زیاد است؛ کمی صبر کنید" };
  }

  if (currentUser) {
    const existing = await db.vendor.findUnique({ where: { userId: currentUser.id } });
    if (existing) {
      return { error: "شما قبلاً فروشگاه خود را ثبت کرده‌اید", existing: true };
    }
  }

  // اگر کاربر وارد نشده باشد، اطلاعات حساب جدید را هم اعتبارسنجی می‌کنیم
  let newAccount: { name: string; email: string; phone: string; passwordHash: string } | null = null;
  if (!currentUser) {
    const ownerName = String(formData.get("ownerName") ?? "").trim();
    const ownerEmail = String(formData.get("ownerEmail") ?? "").trim().toLowerCase();
    const ownerPhone = toEnDigits(String(formData.get("ownerPhone") ?? "")).replace(/\D/g, "");
    const ownerPassword = String(formData.get("ownerPassword") ?? "");

    const accSchema = z.object({
      name: z.string().min(2, "نام و نام خانوادگی حداقل ۲ حرف باشد").max(80),
      email: z.string().email("ایمیل معتبر وارد کنید"),
      phone: z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر نیست (مثال: 09121234567)"),
      password: z.string().min(6, "رمز عبور حداقل ۶ کاراکتر باشد").max(72, "رمز عبور حداکثر ۷۲ کاراکتر باشد"),
    });
    const accParsed = accSchema.safeParse({
      name: ownerName,
      email: ownerEmail,
      phone: ownerPhone,
      password: ownerPassword,
    });
    if (!accParsed.success) {
      return { error: accParsed.error.issues[0]?.message ?? "اطلاعات حساب کاربری معتبر نیست" };
    }

    const dupEmail = await db.user.findUnique({ where: { email: accParsed.data.email } });
    if (dupEmail) {
      return { error: "این ایمیل قبلاً ثبت‌نام شده است. لطفاً ابتدا وارد حساب خود شوید و سپس فروشگاه بسازید." };
    }
    const dupPhone = await db.user.findFirst({ where: { phone: accParsed.data.phone } });
    if (dupPhone) {
      return { error: "این شماره موبایل قبلاً در سیستم ثبت شده است. لطفاً وارد حساب خود شوید و سپس فروشگاه بسازید." };
    }
    newAccount = {
      name: accParsed.data.name,
      email: accParsed.data.email,
      phone: accParsed.data.phone,
      passwordHash: await bcrypt.hash(accParsed.data.password, 10),
    };
  }

  const rawSlug = String(formData.get("slug") ?? "").trim() || String(formData.get("name") ?? "");
  const slug = normalizeVendorSlug(rawSlug);
  if (isReservedVendorSlug(slug)) {
    return { error: "این آدرس رزرو شده است؛ لطفاً آدرس دیگری برای فروشگاه انتخاب کنید" };
  }

  const parsed = vendorSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    slug,
    tagline: String(formData.get("tagline") ?? ""),
    description: String(formData.get("description") ?? ""),
    city: String(formData.get("city") ?? ""),
    phone: toEnDigits(String(formData.get("phone") ?? "")) || newAccount?.phone || "",
    address: String(formData.get("address") ?? ""),
    instagram: String(formData.get("instagram") ?? ""),
    telegram: String(formData.get("telegram") ?? ""),
    whatsapp: String(formData.get("whatsapp") ?? ""),
    iban: toEnDigits(String(formData.get("iban") ?? "")).toUpperCase(),
    bankAccountName: String(formData.get("bankAccountName") ?? "") || newAccount?.name || "",
    accentColor: String(formData.get("accentColor") ?? ""),
    logo: currentUser ? String(formData.get("logo") ?? "") : "",
    banner: currentUser ? String(formData.get("banner") ?? "") : "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات فروشگاه معتبر نیست" };
  }

  const dupSlug = await db.vendor.findUnique({ where: { slug: parsed.data.slug } });
  if (dupSlug) {
    return { error: "این آدرس فروشگاه قبلاً توسط فروشنده دیگری ثبت شده است" };
  }

  const s = await getSettings();
  const autoApprove = setting(s, "vendor_auto_approve", "false") === "true" || currentUser?.role === "ADMIN";
  const defaultCommission = Math.min(50, Math.max(0, Number(setting(s, "default_vendor_commission", "10")) || 10));
  const defaultShipFee = Math.max(0, Number(setting(s, "default_vendor_shipping_fee", "35000")) || 35000);
  const rawShipFee = toEnDigits(String(formData.get("shippingFee") ?? "")).trim();
  const rawFreeMin = toEnDigits(String(formData.get("freeShippingThreshold") ?? "")).trim();
  const shippingFee =
    rawShipFee !== ""
      ? Math.min(50_000_000, Math.max(0, Math.round(Number(rawShipFee) || 0)))
      : defaultShipFee;
  const freeShippingThreshold =
    rawFreeMin !== ""
      ? Math.min(MAX_PG_INT, Math.max(0, Math.round(Number(rawFreeMin) || 0)))
      : 2_000_000;
  const safeLogo = isSafeLocalUploadUrl(parsed.data.logo) ? parsed.data.logo! : null;
  const safeBanner = isSafeLocalUploadUrl(parsed.data.banner) ? parsed.data.banner! : null;
  const shippingNote = String(formData.get("shippingNote") ?? "").trim().slice(0, 180) || null;
  const accentColor = isValidHexColor(parsed.data.accentColor ?? "") ? parsed.data.accentColor! : "#18181b";

  const { userRecord, vendor } = await db.$transaction(async (tx) => {
    let targetUser: { id: string; name: string; role: "USER" | "SELLER" | "ADMIN"; tokenVersion: number };

    if (currentUser) {
      targetUser = {
        id: currentUser.id,
        name: currentUser.name,
        role: currentUser.role,
        tokenVersion: 0,
      };
    } else {
      const createdUser = await tx.user.create({
        data: {
          name: newAccount!.name,
          email: newAccount!.email,
          phone: newAccount!.phone,
          password: newAccount!.passwordHash,
          role: autoApprove ? "SELLER" : "USER",
        },
        select: { id: true, name: true, role: true, tokenVersion: true },
      });
      targetUser = createdUser;
    }

    const createdVendor = await tx.vendor.create({
      data: {
        userId: targetUser.id,
        name: parsed.data.name,
        slug: parsed.data.slug,
        tagline: parsed.data.tagline || null,
        description: parsed.data.description || null,
        city: parsed.data.city || null,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
        instagram: parsed.data.instagram || null,
        telegram: parsed.data.telegram || null,
        whatsapp: parsed.data.whatsapp || null,
        iban: parsed.data.iban || null,
        bankAccountName: parsed.data.bankAccountName || null,
        accentColor,
        logo: safeLogo,
        banner: safeBanner,
        shippingFee,
        freeShippingThreshold,
        shippingNote,
        commissionRate: defaultCommission,
        status: autoApprove ? "APPROVED" : "PENDING",
      },
    });

    if (currentUser && autoApprove && currentUser.role === "USER") {
      await tx.user.update({ where: { id: currentUser.id }, data: { role: "SELLER" } });
    }

    return { userRecord: targetUser, vendor: createdVendor };
  });

  // اگر کاربر مهمان بود، بلافاصله وارد حساب جدیدش می‌شود
  if (!currentUser) {
    await createSession(userRecord.id, userRecord.role, userRecord.tokenVersion);
  }

  await notify(
    userRecord.id,
    autoApprove ? "فروشگاه شما فعال شد 🎉" : "درخواست فروشندگی ثبت شد 🏪",
    autoApprove
      ? `فروشگاه «${vendor.name}» با موفقیت ایجاد و فعال شد. اکنون می‌توانید محصولات خود را ثبت کنید.`
      : `درخواست راه‌اندازی فروشگاه «${vendor.name}» ثبت شد و پس از تایید مدیریت فعال می‌شود.`,
    "INFO"
  );

  await notifyAdmins(
    "درخواست فروشگاه جدید 🏪",
    `${userRecord.name} درخواست ایجاد فروشگاه «${vendor.name}» (/stores/${vendor.slug}) را ثبت کرد.`,
    "INFO"
  );

  clearPublicCache();
  revalidatePath("/", "layout");
  revalidatePath("/stores");
  revalidatePath("/seller");
  revalidatePath("/admin/vendors");
  return { ok: true, slug: vendor.slug, status: vendor.status };
}

export async function updateVendorProfile(formData: FormData) {
  const { vendor } = await requireSeller();

  const rawSlug = String(formData.get("slug") ?? vendor.slug).trim();
  const slug = normalizeVendorSlug(rawSlug);
  if (isReservedVendorSlug(slug)) {
    return { error: "این آدرس رزرو شده است" };
  }

  const parsed = vendorSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    slug,
    tagline: String(formData.get("tagline") ?? ""),
    description: String(formData.get("description") ?? ""),
    city: String(formData.get("city") ?? ""),
    phone: toEnDigits(String(formData.get("phone") ?? "")),
    address: String(formData.get("address") ?? ""),
    instagram: String(formData.get("instagram") ?? ""),
    telegram: String(formData.get("telegram") ?? ""),
    whatsapp: String(formData.get("whatsapp") ?? ""),
    iban: toEnDigits(String(formData.get("iban") ?? "")).toUpperCase(),
    bankAccountName: String(formData.get("bankAccountName") ?? ""),
    accentColor: String(formData.get("accentColor") ?? ""),
    logo: String(formData.get("logo") ?? ""),
    banner: String(formData.get("banner") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات معتبر نیست" };
  }

  if (parsed.data.slug !== vendor.slug) {
    const dup = await db.vendor.findFirst({ where: { slug: parsed.data.slug, id: { not: vendor.id } } });
    if (dup) return { error: "این آدرس فروشگاه قبلاً استفاده شده است" };
  }

  const accentColor = isValidHexColor(parsed.data.accentColor ?? "")
    ? parsed.data.accentColor!
    : vendor.accentColor;

  const rawShipFee = toEnDigits(String(formData.get("shippingFee") ?? "")).trim();
  const rawFreeMin = toEnDigits(String(formData.get("freeShippingThreshold") ?? "")).trim();
  const shippingFee =
    rawShipFee !== ""
      ? Math.min(50_000_000, Math.max(0, Math.round(Number(rawShipFee) || 0)))
      : vendor.shippingFee;
  const freeShippingThreshold =
    rawFreeMin !== ""
      ? Math.min(MAX_PG_INT, Math.max(0, Math.round(Number(rawFreeMin) || 0)))
      : vendor.freeShippingThreshold;
  const shippingNote = String(formData.get("shippingNote") ?? "").trim().slice(0, 180) || null;
  const safeLogo = isSafeLocalUploadUrl(parsed.data.logo) ? parsed.data.logo! : null;
  const safeBanner = isSafeLocalUploadUrl(parsed.data.banner) ? parsed.data.banner! : null;

  await db.vendor.update({
    where: { id: vendor.id },
    data: {
      name: parsed.data.name,
      slug: parsed.data.slug,
      tagline: parsed.data.tagline || null,
      description: parsed.data.description || null,
      city: parsed.data.city || null,
      phone: parsed.data.phone || null,
      address: parsed.data.address || null,
      instagram: parsed.data.instagram || null,
      telegram: parsed.data.telegram || null,
      whatsapp: parsed.data.whatsapp || null,
      iban: parsed.data.iban || null,
      bankAccountName: parsed.data.bankAccountName || null,
      accentColor,
      logo: safeLogo,
      banner: safeBanner,
      shippingFee,
      freeShippingThreshold,
      shippingNote,
    },
  });

  clearPublicCache();
  revalidatePath("/", "layout");
  revalidatePath("/stores");
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath(`/stores/${parsed.data.slug}`);
  revalidatePath("/cart");
  revalidatePath("/checkout");
  revalidatePath("/seller");
  revalidatePath("/seller/store");
  revalidatePath("/admin/vendors");
  revalidatePath(`/admin/vendors/${vendor.id}`);
  return { ok: true, slug: parsed.data.slug };
}

function makeProductSlug(raw: string, fallbackPrefix: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s_-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return cleaned || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export async function saveSellerProduct(input: {
  id?: string;
  name: string;
  slug?: string;
  sku?: string;
  brand?: string;
  description?: string;
  specs?: SellerProductSpecInput[];
  price: number;
  salePrice?: number | string | null;
  stock: number;
  lowStockThreshold?: number;
  categoryId?: string | null;
  active: boolean;
  images: { url: string; alt?: string }[];
}) {
  const { vendor } = await requireSeller();
  if (vendor.status !== "APPROVED") {
    return { error: "تا زمان تایید فروشگاه توسط مدیر سایت، امکان ثبت یا ویرایش محصول وجود ندارد" };
  }

  const name = input.name.trim();
  if (name.length < 2) return { error: "نام محصول حداقل ۲ حرف باشد" };

  const price = Math.round(Number(input.price));
  if (!isValidBoundedInt(price, 1, MAX_PG_INT)) return { error: "قیمت محصول معتبر نیست" };

  const saleRaw = input.salePrice !== null && input.salePrice !== undefined && String(input.salePrice).trim() !== ""
    ? Math.round(Number(input.salePrice))
    : null;
  if (saleRaw !== null && (!isValidBoundedInt(saleRaw, 1, MAX_PG_INT) || saleRaw >= price)) {
    return { error: "قیمت تخفیف‌خورده باید کمتر از قیمت اصلی و بزرگ‌تر از صفر باشد" };
  }

  const stock = Math.min(1_000_000, Math.max(0, Math.round(Number(input.stock) || 0)));
  const lowStockThreshold = Math.min(1000, Math.max(1, Math.round(Number(input.lowStockThreshold) || 3)));
  const cleanSpecs = (input.specs ?? [])
    .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
    .filter((s) => s.label && s.value);

  const cleanImages = (input.images ?? [])
    .map((img) => ({ url: img.url.trim(), alt: (img.alt ?? "").trim() }))
    .filter((img) => isSafeLocalUploadUrl(img.url));

  if (cleanImages.length === 0) {
    return { error: "لطفاً حداقل یک تصویر واقعی برای محصول آپلود کنید" };
  }

  // بررسی مجاز بودن دسته‌بندی (یا دسته‌بندی اصلی سایت باشد یا متعلق به همین فروشنده)
  let validCategoryId: string | null = null;
  if (input.categoryId?.trim()) {
    const cat = await db.category.findFirst({
      where: {
        id: input.categoryId.trim(),
        OR: [{ vendorId: null }, { vendorId: vendor.id }],
      },
      select: { id: true },
    });
    if (!cat) {
      return { error: "دسته‌بندی انتخاب‌شده معتبر نیست یا متعلق به فروشگاه دیگری است" };
    }
    validCategoryId = cat.id;
  }

  let slug = makeProductSlug(input.slug?.trim() || name, vendor.slug);

  if (input.id) {
    // بررسی مالکیت سخت‌گیرانه (جلوگیری کامل از IDOR)
    const existing = await db.product.findFirst({
      where: { id: input.id, vendorId: vendor.id },
    });
    if (!existing) return { error: "محصول یافت نشد یا متعلق به فروشگاه شما نیست" };

    const dupSlug = await db.product.findFirst({ where: { slug, id: { not: existing.id } } });
    if (dupSlug) slug = `${slug}-${existing.id.slice(-4)}`;

    await db.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: existing.id },
        data: {
          name,
          slug,
          sku: input.sku?.trim() || null,
          brand: input.brand?.trim() || vendor.name,
          description: input.description?.trim() || null,
          specs: cleanSpecs,
          price,
          salePrice: saleRaw,
          stock,
          lowStockThreshold,
          categoryId: validCategoryId,
          active: Boolean(input.active),
        },
      });
      await tx.productImage.deleteMany({ where: { productId: existing.id } });
      await tx.productImage.createMany({
        data: cleanImages.map((img, idx) => ({
          productId: existing.id,
          url: img.url,
          alt: img.alt || name,
          sortOrder: idx,
        })),
      });
    });
  } else {
    const dupSlug = await db.product.findUnique({ where: { slug } });
    if (dupSlug) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

    await db.product.create({
      data: {
        name,
        slug,
        sku: input.sku?.trim() || null,
        brand: input.brand?.trim() || vendor.name,
        description: input.description?.trim() || null,
        specs: cleanSpecs,
        price,
        salePrice: saleRaw,
        stock,
        lowStockThreshold,
        categoryId: validCategoryId,
        vendorId: vendor.id,
        active: Boolean(input.active),
        images: {
          create: cleanImages.map((img, idx) => ({
            url: img.url,
            alt: img.alt || name,
            sortOrder: idx,
          })),
        },
      },
    });
  }

  clearPublicCache();
  revalidatePath("/", "layout");
  revalidatePath("/products");
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath("/seller");
  revalidatePath("/seller/products");
  return { ok: true, slug };
}

export async function toggleSellerProductActive(productId: string) {
  const { vendor } = await requireSeller();
  if (vendor.status !== "APPROVED") return { error: "فروشگاه شما فعال نیست" };

  const prod = await db.product.findFirst({ where: { id: productId, vendorId: vendor.id } });
  if (!prod) return { error: "محصول یافت نشد" };

  await db.product.update({ where: { id: prod.id }, data: { active: !prod.active } });
  clearPublicCache();
  revalidatePath("/", "layout");
  revalidatePath("/products");
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath("/seller/products");
  return { ok: true, active: !prod.active };
}

export async function deleteSellerProduct(productId: string) {
  const { vendor } = await requireSeller();
  const prod = await db.product.findFirst({ where: { id: productId, vendorId: vendor.id } });
  if (!prod) return { error: "محصول یافت نشد" };

  await db.product.delete({ where: { id: prod.id } });
  clearPublicCache();
  revalidatePath("/", "layout");
  revalidatePath("/products");
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath("/seller/products");
  return { ok: true };
}

export async function updateSellerOrderItemFulfillment(
  itemId: string,
  fulfillmentStatus: ItemFulfillmentStatus,
  trackingCode = "",
  shippingCarrier = ""
) {
  const { vendor } = await requireSeller();
  if (vendor.status !== "APPROVED") return { error: "فروشگاه شما فعال نیست" };
  const allowed: ItemFulfillmentStatus[] = ["PENDING", "PREPARING", "SHIPPED", "DELIVERED"];
  if (!allowed.includes(fulfillmentStatus)) return { error: "وضعیت نامعتبر است" };

  const item = await db.orderItem.findFirst({
    where: { id: itemId, vendorId: vendor.id },
    include: { order: true },
  });
  if (!item) return { error: "آیتم سفارش یافت نشد" };
  if (item.order.status === "PENDING" || item.order.status === "CANCELLED") {
    return { error: "سفارش هنوز پرداخت نشده یا لغو شده است" };
  }

  const cleanCode = trackingCode.trim() || null;
  const cleanCarrier = shippingCarrier.trim() || null;

  await db.orderItem.update({
    where: { id: item.id },
    data: {
      fulfillmentStatus,
      trackingCode: cleanCode,
      shippingCarrier: cleanCarrier,
    },
  });

  if (item.order.userId && (fulfillmentStatus === "SHIPPED" || fulfillmentStatus === "DELIVERED")) {
    await notify(
      item.order.userId,
      fulfillmentStatus === "SHIPPED" ? "مرسوله فروشنده ارسال شد 🚚" : "مرسوله تحویل داده شد ✅",
      `کالای «${item.productName}» از فروشگاه «${vendor.name}» در سفارش #${item.order.orderNumber} ${
        fulfillmentStatus === "SHIPPED" ? "ارسال شد" : "تحویل داده شد"
      }${cleanCode ? ` — کد رهگیری: ${cleanCode}` : ""}.`,
      "STATUS",
      item.order.id
    );
  }

  revalidatePath("/seller/orders");
  revalidatePath(`/account/orders/${item.order.id}`);
  revalidatePath(`/admin/orders/${item.order.id}`);
  return { ok: true };
}

export async function requestVendorPayout(formData: FormData) {
  const { user, vendor } = await requireSeller();
  if (vendor.status !== "APPROVED") {
    return { error: "برای ثبت درخواست تسویه، فروشگاه شما باید فعال باشد" };
  }
  if (!checkRateLimit("vendor-payout", vendor.id, 3, 60_000)) {
    return { error: "لطفاً کمی بعد دوباره تلاش کنید" };
  }

  const amount = Math.round(Number(toEnDigits(String(formData.get("amount") ?? "0"))));
  const iban = toEnDigits(String(formData.get("iban") ?? vendor.iban ?? "")).trim().toUpperCase();
  const bankAccountName = String(formData.get("bankAccountName") ?? vendor.bankAccountName ?? "").trim();
  const note = String(formData.get("note") ?? "").trim().slice(0, 300);

  if (!isValidBoundedInt(amount, 50_000, MAX_PG_INT)) {
    return { error: "حداقل مبلغ قابل برداشت ۵۰,۰۰۰ تومان است" };
  }
  if (iban.length < 16) {
    return { error: "شماره شبا یا کارت معتبر وارد کنید" };
  }

  // قفل ردیف فروشنده داخل تراکنش برای جلوگیری کامل از برداشت هم‌زمان (Double-Spend Race Condition)
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "Vendor" WHERE id = ${vendor.id}::text FOR UPDATE`;

      const [paidItems, paidShipments, existingPayouts] = await Promise.all([
        tx.orderItem.findMany({
          where: {
            vendorId: vendor.id,
            fulfillmentStatus: { not: "CANCELLED" },
            order: { status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
          },
          select: { price: true, quantity: true, commissionAmount: true, vendorNetAmount: true },
        }),
        tx.orderShipment.findMany({
          where: {
            vendorId: vendor.id,
            status: { not: "CANCELLED" },
            order: { status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
          },
          select: { shippingCost: true },
        }),
        tx.vendorPayout.findMany({
          where: { vendorId: vendor.id, status: { in: ["PAID", "PENDING"] } },
          select: { amount: true },
        }),
      ]);

      let itemsNet = 0;
      for (const it of paidItems) {
        const line = it.price * it.quantity;
        itemsNet += it.vendorNetAmount > 0 ? it.vendorNetAmount : Math.max(0, line - it.commissionAmount);
      }
      const shipNet = paidShipments.reduce((s, sh) => s + sh.shippingCost, 0);
      const lockedOut = existingPayouts.reduce((s, p) => s + p.amount, 0);
      const available = Math.max(0, itemsNet + shipNet - lockedOut);

      if (amount > available) {
        throw new Error("مبلغ درخواستی بیشتر از موجودی قابل برداشت شماست");
      }

      await tx.vendorPayout.create({
        data: {
          vendorId: vendor.id,
          amount,
          iban,
          bankAccountName: bankAccountName || user.name,
          note: note || null,
          status: "PENDING",
        },
      });
    });
  } catch (e) {
    return { error: (e as Error).message || "خطا در ثبت درخواست تسویه" };
  }

  await notifyAdmins(
    "درخواست تسویه‌حساب فروشنده 💰",
    `فروشگاه «${vendor.name}» درخواست تسویه به مبلغ ${amount.toLocaleString("fa-IR")} تومان ثبت کرد.`,
    "INFO"
  );

  revalidatePath("/seller");
  revalidatePath("/seller/payouts");
  revalidatePath("/admin/payouts");
  return { ok: true };
}

export async function updateSellerShipmentFulfillment(
  shipmentId: string,
  status: ItemFulfillmentStatus,
  trackingCode = "",
  shippingCarrier = ""
) {
  const { vendor } = await requireSeller();
  if (vendor.status !== "APPROVED") return { error: "فروشگاه شما فعال نیست" };
  const allowed: ItemFulfillmentStatus[] = ["PENDING", "PREPARING", "SHIPPED", "DELIVERED"];
  if (!allowed.includes(status)) return { error: "وضعیت ارسال نامعتبر است" };

  const shipment = await db.orderShipment.findFirst({
    where: { id: shipmentId, vendorId: vendor.id },
    include: { order: true },
  });
  if (!shipment) return { error: "مرسوله یافت نشد یا متعلق به فروشگاه شما نیست" };
  if (shipment.order.status === "PENDING" || shipment.order.status === "CANCELLED") {
    return { error: "این سفارش هنوز پرداخت نشده یا لغو شده است" };
  }

  const cleanCode = trackingCode.trim().slice(0, 80) || null;
  const cleanCarrier = shippingCarrier.trim().slice(0, 80) || null;

  await db.$transaction([
    db.orderShipment.update({
      where: { id: shipment.id },
      data: {
        status,
        trackingCode: cleanCode,
        shippingCarrier: cleanCarrier,
        ...(status === "SHIPPED" && !shipment.shippedAt ? { shippedAt: new Date() } : {}),
        ...(status === "DELIVERED" && !shipment.deliveredAt ? { deliveredAt: new Date() } : {}),
      },
    }),
    db.orderItem.updateMany({
      where: { shipmentId: shipment.id },
      data: {
        fulfillmentStatus: status,
        trackingCode: cleanCode,
        shippingCarrier: cleanCarrier,
      },
    }),
  ]);

  await syncOrderStatusFromShipments(shipment.orderId, `فروشگاه ${vendor.name}`);

  if (shipment.order.userId && (status === "SHIPPED" || status === "DELIVERED")) {
    await notify(
      shipment.order.userId,
      status === "SHIPPED" ? `مرسوله فروشگاه ${vendor.name} ارسال شد 🚚` : `مرسوله فروشگاه ${vendor.name} تحویل شد ✅`,
      `سفارش #${shipment.order.orderNumber} — بسته فروشگاه «${vendor.name}» ${
        status === "SHIPPED" ? "ارسال شد" : "تحویل داده شد"
      }${cleanCarrier ? ` (${cleanCarrier})` : ""}${cleanCode ? ` — کد رهگیری: ${cleanCode}` : ""}.`,
      "STATUS",
      shipment.orderId
    );
  }

  await notifyAdmins(
    `به‌روزرسانی ارسال توسط «${vendor.name}»`,
    `وضعیت مرسوله فروشگاه «${vendor.name}» در سفارش #${shipment.order.orderNumber} به ${status} تغییر یافت${
      cleanCode ? ` (کد رهگیری: ${cleanCode})` : ""
    }.`,
    "STATUS",
    shipment.orderId
  );

  revalidatePath("/seller");
  revalidatePath("/seller/orders");
  revalidatePath(`/account/orders/${shipment.orderId}`);
  revalidatePath("/account/orders");
  revalidatePath(`/admin/orders/${shipment.orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/vendors/${vendor.id}`);
  return { ok: true };
}

export async function quickUpdateSellerInventory(
  productId: string,
  payload: { stock: number; price: number; salePrice: number | null; active: boolean }
) {
  const { vendor } = await requireSeller();
  if (vendor.status !== "APPROVED") {
    return { error: "فروشگاه شما هنوز تایید نشده است" };
  }

  const prod = await db.product.findFirst({ where: { id: productId, vendorId: vendor.id } });
  if (!prod) return { error: "محصول یافت نشد یا متعلق به فروشگاه شما نیست" };

  if (!isValidBoundedInt(payload.stock, 0, 1_000_000)) return { error: "موجودی نامعتبر است" };
  if (!isValidBoundedInt(payload.price, 1, MAX_PG_INT)) return { error: "قیمت نامعتبر است" };
  if (
    payload.salePrice !== null &&
    (!isValidBoundedInt(payload.salePrice, 1, MAX_PG_INT) || payload.salePrice >= payload.price)
  ) {
    return { error: "قیمت تخفیف باید عدد صحیح و کمتر از قیمت اصلی باشد" };
  }

  await db.product.update({
    where: { id: prod.id },
    data: {
      stock: payload.stock,
      price: payload.price,
      salePrice: payload.salePrice,
      active: Boolean(payload.active),
    },
  });

  clearPublicCache();
  revalidatePath("/seller/inventory");
  revalidatePath("/seller/products");
  revalidatePath(`/products/${prod.slug}`);
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath("/admin/products");
  revalidatePath(`/admin/vendors/${vendor.id}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function replyToSellerQuestion(questionId: string, answer: string) {
  const { vendor } = await requireSeller();
  if (vendor.status !== "APPROVED") return { error: "فروشگاه شما فعال نیست" };
  const clean = answer.trim();
  if (clean.length < 2) return { error: "متن پاسخ را وارد کنید" };

  const q = await db.productQuestion.findFirst({
    where: { id: questionId, product: { vendorId: vendor.id } },
    include: { product: { select: { name: true, slug: true } } },
  });
  if (!q) return { error: "پرسش یافت نشد یا متعلق به محصولات فروشگاه شما نیست" };

  await db.productQuestion.update({
    where: { id: q.id },
    data: {
      answer: `${clean} (پاسخ فروشگاه ${vendor.name})`,
      answeredAt: new Date(),
      status: "APPROVED",
    },
  });

  await notify(
    q.userId,
    `پاسخ فروشگاه ${vendor.name} به پرسش شما 💬`,
    `فروشگاه «${vendor.name}» به پرسش شما در صفحه «${q.product.name}» پاسخ داد.`,
    "INFO"
  );

  revalidatePath("/seller/reviews");
  revalidatePath(`/products/${q.product.slug}`);
  revalidatePath("/admin/reviews");
  return { ok: true };
}

// ---------------- دسته‌بندی‌های اختصاصی فروشنده ----------------

async function isDescendantSellerCategory(possibleDescendantId: string, ancestorId: string): Promise<boolean> {
  let currId: string | null = possibleDescendantId;
  const visited = new Set<string>();
  while (currId) {
    if (currId === ancestorId) return true;
    if (visited.has(currId)) break;
    visited.add(currId);
    const cat: { parentId: string | null } | null = await db.category.findUnique({
      where: { id: currId },
      select: { parentId: true },
    });
    currId = cat?.parentId ?? null;
  }
  return false;
}

export async function saveSellerCategory(formData: FormData) {
  const { vendor } = await requireSeller();
  if (vendor.status !== "APPROVED") {
    return { error: "تا زمان تایید فروشگاه شما توسط مدیر سایت، امکان ایجاد یا ویرایش دسته‌بندی وجود ندارد" };
  }

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const parentIdRaw = String(formData.get("parentId") ?? "").trim();
  const parentId = parentIdRaw || null;
  const imageRaw = String(formData.get("image") ?? "").trim();
  const image = isSafeLocalUploadUrl(imageRaw) ? imageRaw : null;
  const sortOrder = Math.max(0, Math.min(999, Math.round(Number(toEnDigits(String(formData.get("sortOrder") ?? "0"))) || 0)));

  if (name.length < 2 || name.length > 60) {
    return { error: "نام دسته‌بندی باید بین ۲ تا ۶۰ کاراکتر باشد" };
  }

  // اگر در حال ویرایش است، حتماً متعلق به همین فروشنده باشد
  if (id) {
    const existing = await db.category.findFirst({ where: { id, vendorId: vendor.id } });
    if (!existing) return { error: "دسته‌بندی یافت نشد یا متعلق به فروشگاه شما نیست" };
  }

  // اگر والد انتخاب شده، حتماً باید متعلق به همین فروشنده باشد و حلقه ایجاد نکند
  let parentName: string | null = null;
  if (parentId) {
    const parentCat = await db.category.findFirst({
      where: { id: parentId, vendorId: vendor.id },
      select: { id: true, name: true },
    });
    if (!parentCat) {
      return { error: "دسته‌بندی والد فقط می‌تواند از میان دسته‌بندی‌های خود فروشگاه شما باشد" };
    }
    if (id && (parentId === id || (await isDescendantSellerCategory(parentId, id)))) {
      return { error: "یک دسته‌بندی نمی‌تواند زیرمجموعه خودش یا فرزندانش باشد" };
    }
    parentName = parentCat.name;
  }

  let slug = makeProductSlug(rawSlug || name, `${vendor.slug}-cat`);
  const dup = await db.category.findFirst({
    where: { slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (dup) {
    slug = makeProductSlug(`${vendor.slug}-${slug}`, `${vendor.slug}-cat`);
    const dup2 = await db.category.findFirst({
      where: { slug, ...(id ? { id: { not: id } } : {}) },
      select: { id: true },
    });
    if (dup2) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
  }

  try {
    let saved: { id: string; name: string; slug: string };
    if (id) {
      saved = await db.category.update({
        where: { id },
        data: { name, slug, parentId, image, sortOrder },
        select: { id: true, name: true, slug: true },
      });
    } else {
      saved = await db.category.create({
        data: { name, slug, parentId, image, sortOrder, vendorId: vendor.id },
        select: { id: true, name: true, slug: true },
      });
    }

    clearPublicCache();
    revalidatePath("/seller/categories");
    revalidatePath("/seller/products");
    revalidatePath("/seller/products/new");
    revalidatePath(`/stores/${vendor.slug}`);
    revalidatePath("/admin/categories");
    revalidatePath(`/admin/vendors/${vendor.id}`);
    return { ok: true, category: { id: saved.id, name: saved.name, slug: saved.slug, parentName } };
  } catch {
    return { error: "خطا در ذخیره دسته‌بندی. لطفاً نام دیگری امتحان کنید." };
  }
}

export async function deleteSellerCategory(categoryId: string) {
  const { vendor } = await requireSeller();
  const cat = await db.category.findFirst({
    where: { id: categoryId, vendorId: vendor.id },
    select: { id: true },
  });
  if (!cat) return { error: "دسته‌بندی یافت نشد یا متعلق به فروشگاه شما نیست" };

  await db.category.delete({ where: { id: cat.id } });

  clearPublicCache();
  revalidatePath("/seller/categories");
  revalidatePath("/seller/products");
  revalidatePath("/seller/products/new");
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath("/admin/categories");
  revalidatePath(`/admin/vendors/${vendor.id}`);
  return { ok: true };
}
