"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { toSlug, toEnDigits } from "@/lib/format";
import { setSetting, getSettings, setting } from "@/lib/settings";
import { clearPublicCache } from "@/lib/public-cache";
import { resetEmailCache, sendEmail, orderStatusHtml, ticketReplyHtml } from "@/lib/email";
import { notify } from "@/lib/notify";
import { logAudit } from "@/lib/audit";
import { APPEARANCE_TEXT_KEYS, APPEARANCE_BOOL_KEYS, isSafeFontUrl, isValidHexColor } from "@/lib/theme";
import { safeRemoveLocalUpload, isSafeHref, isValidBoundedInt, MAX_PG_INT } from "@/lib/security";
import { syncOrderStatusFromShipments } from "@/lib/vendor";
import type { BannerPosition, ItemFulfillmentStatus, OrderStatus, TicketPriority, TicketStatus } from "@/generated/prisma/enums";

async function guard() {
  return requireAdmin();
}

function removeLocalUpload(url: string | null | undefined) {
  safeRemoveLocalUpload(url);
}

// ---------------- محصولات ----------------

export type ProductSpecInput = { label: string; value: string };
export type ProductImageInput = { url: string; alt?: string };

export type ProductInput = {
  id?: string;
  name: string;
  slug?: string;
  sku?: string;
  brand?: string;
  description: string;
  specs?: ProductSpecInput[];
  price: number;
  salePrice: string;
  stock: number;
  lowStockThreshold?: number;
  categoryId: string;
  featured: boolean;
  active: boolean;
  images: (string | ProductImageInput)[];
};

export async function saveProduct(input: ProductInput) {
  const admin = await guard();
  const schema = z.object({
    name: z.string().trim().min(2, "نام محصول حداقل ۲ حرف باشد"),
    price: z.number().int().positive("قیمت باید عدد مثبت باشد"),
    stock: z.number().int().min(0, "موجودی نمی‌تواند منفی باشد"),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "خطا در اطلاعات واردشده" };

  const salePriceRaw = input.salePrice?.trim() ? Number(toEnDigits(input.salePrice)) : null;
  if (salePriceRaw !== null) {
    if (!Number.isFinite(salePriceRaw) || salePriceRaw <= 0) {
      return { error: "قیمت با تخفیف معتبر نیست" };
    }
    if (salePriceRaw >= input.price) {
      return { error: "قیمت با تخفیف باید کمتر از قیمت اصلی باشد" };
    }
  }

  let slug = toSlug(input.slug?.trim() || input.name);
  if (!slug) slug = `product-${Date.now()}`;

  // بررسی تکراری نبودن اسلاگ
  const dupSlug = await db.product.findFirst({
    where: { slug, ...(input.id ? { id: { not: input.id } } : {}) },
    select: { id: true },
  });
  if (dupSlug) {
    if (input.slug?.trim()) {
      return { error: "این نامک (Slug) قبلاً برای محصول دیگری ثبت شده است" };
    }
    slug = `${slug}-${Date.now().toString().slice(-4)}`;
  }

  const sku = input.sku?.trim() || null;
  if (sku) {
    const dupSku = await db.product.findFirst({
      where: { sku, ...(input.id ? { id: { not: input.id } } : {}) },
      select: { id: true },
    });
    if (dupSku) return { error: "این کد کالا (SKU) قبلاً ثبت شده است" };
  }

  const cleanSpecs = (input.specs ?? [])
    .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
    .filter((s) => s.label && s.value);

  const normalizedImages: ProductImageInput[] = (input.images ?? [])
    .map((img) => (typeof img === "string" ? { url: img, alt: input.name } : { url: img.url, alt: img.alt?.trim() || input.name }))
    .filter((img) => Boolean(img.url));

  if (normalizedImages.length === 0) {
    return { error: "هر محصول باید حداقل یک تصویر داشته باشد" };
  }

  const data = {
    name: parsed.data.name,
    slug,
    sku,
    brand: input.brand?.trim() || null,
    description: input.description?.trim() || null,
    specs: cleanSpecs.length > 0 ? cleanSpecs : undefined,
    price: parsed.data.price,
    salePrice: salePriceRaw ? Math.round(salePriceRaw) : null,
    stock: parsed.data.stock,
    lowStockThreshold: Math.max(0, Number(input.lowStockThreshold ?? 3) || 3),
    categoryId: input.categoryId || null,
    featured: Boolean(input.featured),
    active: Boolean(input.active),
  };

  try {
    let targetId = input.id;
    if (input.id) {
      const existing = await db.product.findUnique({
        where: { id: input.id },
        include: { images: true },
      });
      if (!existing) return { error: "محصول یافت نشد" };

      const newUrls = new Set(normalizedImages.map((i) => i.url));
      const removedUrls = existing.images.map((i) => i.url).filter((u) => !newUrls.has(u));

      await db.$transaction(async (tx) => {
        await tx.product.update({ where: { id: input.id }, data });
        await tx.productImage.deleteMany({ where: { productId: input.id } });
        if (normalizedImages.length > 0) {
          await tx.productImage.createMany({
            data: normalizedImages.map((img, idx) => ({
              url: img.url,
              alt: img.alt ?? parsed.data.name,
              productId: input.id!,
              sortOrder: idx,
            })),
          });
        }
      });

      removedUrls.forEach(removeLocalUpload);
      await logAudit({
        actorId: admin.id,
        actorName: admin.name,
        action: "UPDATE",
        entityType: "PRODUCT",
        entityId: input.id,
        details: `ویرایش محصول «${parsed.data.name}»`,
      });
    } else {
      const created = await db.$transaction(async (tx) => {
        const product = await tx.product.create({ data });
        if (normalizedImages.length > 0) {
          await tx.productImage.createMany({
            data: normalizedImages.map((img, idx) => ({
              url: img.url,
              alt: img.alt ?? parsed.data.name,
              productId: product.id,
              sortOrder: idx,
            })),
          });
        }
        return product;
      });
      targetId = created.id;
      await logAudit({
        actorId: admin.id,
        actorName: admin.name,
        action: "CREATE",
        entityType: "PRODUCT",
        entityId: created.id,
        details: `ایجاد محصول جدید «${parsed.data.name}»`,
      });
    }

    clearPublicCache();
    revalidatePath("/", "layout");
    revalidatePath("/products");
    revalidatePath(`/products/${slug}`);
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    return { ok: true, id: targetId };
  } catch (e) {
    console.error("[saveProduct]", e);
    return { error: "خطا در ذخیره محصول. لطفاً مقادیر را بررسی کنید." };
  }
}

export async function duplicateProduct(id: string) {
  const admin = await guard();
  const src = await db.product.findUnique({ where: { id }, include: { images: true } });
  if (!src) return { error: "محصول یافت نشد" };

  const suffix = Date.now().toString().slice(-4);
  const created = await db.product.create({
    data: {
      name: `${src.name} (کپی)`,
      slug: `${src.slug}-copy-${suffix}`,
      sku: src.sku ? `${src.sku}-${suffix}` : null,
      brand: src.brand,
      description: src.description,
      specs: src.specs ?? undefined,
      price: src.price,
      salePrice: src.salePrice,
      stock: src.stock,
      lowStockThreshold: src.lowStockThreshold,
      featured: false,
      active: false,
      categoryId: src.categoryId,
      images: {
        create: src.images.map((img) => ({ url: img.url, alt: img.alt, sortOrder: img.sortOrder })),
      },
    },
  });

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "DUPLICATE",
    entityType: "PRODUCT",
    entityId: created.id,
    details: `کپی از محصول «${src.name}»`,
  });

  revalidatePath("/admin/products");
  return { ok: true, id: created.id };
}

export async function quickUpdateProductStockPrice(
  id: string,
  payload: { stock: number; price: number; salePrice: number | null; active: boolean }
) {
  const admin = await guard();
  if (!isValidBoundedInt(payload.stock, 0, MAX_PG_INT)) return { error: "موجودی نامعتبر است" };
  if (!isValidBoundedInt(payload.price, 1, MAX_PG_INT)) return { error: "قیمت نامعتبر است" };
  if (
    payload.salePrice !== null &&
    (!isValidBoundedInt(payload.salePrice, 1, MAX_PG_INT) || payload.salePrice >= payload.price)
  ) {
    return { error: "قیمت تخفیف باید عدد صحیح و کمتر از قیمت اصلی باشد" };
  }

  const product = await db.product.update({
    where: { id },
    data: {
      stock: payload.stock,
      price: payload.price,
      salePrice: payload.salePrice,
      active: payload.active,
    },
  });

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "QUICK_UPDATE",
    entityType: "PRODUCT",
    entityId: product.id,
    details: `بروزرسانی سریع «${product.name}» — موجودی: ${payload.stock}، قیمت: ${payload.price.toLocaleString("fa-IR")}`,
  });

  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products");
  revalidatePath(`/products/${product.slug}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteProduct(id: string) {
  const admin = await guard();
  const product = await db.product.findUnique({ where: { id }, include: { images: true } });
  if (!product) return { error: "محصول یافت نشد" };

  await db.product.delete({ where: { id } });
  product.images.forEach((img) => removeLocalUpload(img.url));

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "DELETE",
    entityType: "PRODUCT",
    entityId: id,
    details: `حذف محصول «${product.name}»`,
  });

  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------- دسته‌بندی ----------------

async function isDescendantCategory(possibleDescendantId: string, ancestorId: string): Promise<boolean> {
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

export async function saveCategory(formData: FormData) {
  const admin = await guard();
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const parentId = String(formData.get("parentId") ?? "").trim() || null;
  const image = String(formData.get("image") ?? "").trim() || null;
  const sortOrder = Number(formData.get("sortOrder") ?? 0) || 0;

  if (name.length < 2) return { error: "نام دسته حداقل ۲ حرف باشد" };

  if (id && parentId) {
    if (parentId === id || (await isDescendantCategory(parentId, id))) {
      return { error: "دسته نمی‌تواند زیرمجموعه خودش یا فرزندانش باشد" };
    }
  }

  let slug = toSlug(rawSlug || name);
  if (!slug) slug = `cat-${Date.now()}`;

  const dup = await db.category.findFirst({
    where: { slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (dup) {
    if (parentId) {
      const parent = await db.category.findUnique({ where: { id: parentId }, select: { slug: true } });
      slug = parent ? `${parent.slug}-${slug}` : `${slug}-${Date.now().toString().slice(-4)}`;
    } else {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }
  }

  try {
    if (id) {
      await db.category.update({ where: { id }, data: { name, slug, parentId, image, sortOrder } });
      await logAudit({
        actorId: admin.id,
        actorName: admin.name,
        action: "UPDATE",
        entityType: "CATEGORY",
        entityId: id,
        details: `ویرایش دسته‌بندی «${name}»`,
      });
    } else {
      const created = await db.category.create({ data: { name, slug, parentId, image, sortOrder } });
      await logAudit({
        actorId: admin.id,
        actorName: admin.name,
        action: "CREATE",
        entityType: "CATEGORY",
        entityId: created.id,
        details: `ایجاد دسته‌بندی «${name}»`,
      });
    }
    clearPublicCache();
    revalidatePath("/admin/categories");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { error: "خطا در ذخیره دسته‌بندی (احتمالاً نامک تکراری است)" };
  }
}

export async function deleteCategory(id: string) {
  const admin = await guard();
  const cat = await db.category.findUnique({ where: { id }, select: { name: true, image: true } });
  if (!cat) return { error: "دسته‌بندی یافت نشد" };
  await db.category.delete({ where: { id } });
  removeLocalUpload(cat.image);
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "DELETE",
    entityType: "CATEGORY",
    entityId: id,
    details: `حذف دسته‌بندی «${cat.name}»`,
  });
  clearPublicCache();
  revalidatePath("/admin/categories");
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------- سفارش‌ها ----------------

export async function updateOrderStatus(orderId: string, status: string, note = "") {
  const admin = await guard();
  const allowed: OrderStatus[] = ["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"];
  if (!allowed.includes(status as OrderStatus)) return { error: "وضعیت نامعتبر است" };

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      shipments: {
        include: {
          vendor: { select: { id: true, userId: true, name: true } },
        },
      },
    },
  });
  if (!order) return { error: "سفارش یافت نشد" };
  if (order.status === status) return { ok: true };

  const nextStatus = status as OrderStatus;
  const wasDeducted =
    order.status === "PAID" ||
    order.status === "SHIPPED" ||
    order.status === "DELIVERED" ||
    (order.status === "PENDING" && order.paymentGateway === "cod");
  const willBeDeducted =
    nextStatus === "PAID" ||
    nextStatus === "SHIPPED" ||
    nextStatus === "DELIVERED" ||
    (nextStatus === "PENDING" && order.paymentGateway === "cod");

  const timestamps: Record<string, Date> = {};
  if (nextStatus === "PAID" && !order.paidAt) timestamps.paidAt = new Date();
  if (nextStatus === "SHIPPED" && !order.shippedAt) timestamps.shippedAt = new Date();
  if (nextStatus === "DELIVERED" && !order.deliveredAt) timestamps.deliveredAt = new Date();
  if (nextStatus === "CANCELLED") timestamps.cancelledAt = new Date();

  try {
    await db.$transaction(async (tx) => {
      // قفل خوش‌بینانه برای جلوگیری از تداخل تغییر وضعیت هم‌زمان و کسر/بازگشت تکراری موجودی
      const claimed = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: { status: nextStatus, ...timestamps },
      });
      if (claimed.count !== 1) {
        throw new Error("وضعیت این سفارش هم‌زمان تغییر کرده است؛ صفحه را تازه‌سازی کنید");
      }

      if (wasDeducted && !willBeDeducted) {
        // بازگرداندن موجودی هنگام لغو سفارش
        for (const item of order.items) {
          if (item.productId) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      } else if (!wasDeducted && willBeDeducted) {
        // کسر مجدد موجودی اگر سفارش از لغو یا معلق به پرداخت‌شده برگشت
        for (const item of order.items) {
          if (item.productId) {
            const updated = await tx.$executeRaw`
              UPDATE "Product" SET stock = stock - ${item.quantity}
              WHERE id = ${item.productId}::text AND stock >= ${item.quantity}
            `;
            if (updated === 0) throw new Error(`موجودی «${item.productName}» برای فعال‌سازی مجدد سفارش کافی نیست`);
          }
        }
      }

      // همگام‌سازی مرسوله‌ها و اقلام فروشندگان با تغییر وضعیت ادمین
      if (nextStatus === "SHIPPED") {
        await tx.orderShipment.updateMany({
          where: { orderId, status: { in: ["PENDING", "PREPARING"] } },
          data: { status: "SHIPPED", shippedAt: new Date() },
        });
        await tx.orderItem.updateMany({
          where: { orderId, fulfillmentStatus: { in: ["PENDING", "PREPARING"] } },
          data: { fulfillmentStatus: "SHIPPED" },
        });
      } else if (nextStatus === "DELIVERED") {
        await tx.orderShipment.updateMany({
          where: { orderId, status: { not: "CANCELLED" } },
          data: { status: "DELIVERED", deliveredAt: new Date() },
        });
        await tx.orderItem.updateMany({
          where: { orderId, fulfillmentStatus: { not: "CANCELLED" } },
          data: { fulfillmentStatus: "DELIVERED" },
        });
      } else if (nextStatus === "CANCELLED") {
        await tx.orderShipment.updateMany({
          where: { orderId },
          data: { status: "CANCELLED" },
        });
        await tx.orderItem.updateMany({
          where: { orderId },
          data: { fulfillmentStatus: "CANCELLED" },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: nextStatus,
          note: note.trim() || `تغییر وضعیت توسط مدیریت (${admin.name})`,
          changedBy: admin.name,
        },
      });
    });
  } catch (e) {
    return { error: (e as Error).message || "خطا در تغییر وضعیت سفارش" };
  }

  const labels: Record<string, string> = {
    PENDING: "در انتظار پرداخت",
    PAID: "پرداخت شده",
    SHIPPED: "ارسال شده 🚚",
    DELIVERED: "تحویل شده ✅",
    CANCELLED: "لغو شده",
  };

  if (order.userId) {
    await notify(
      order.userId,
      "به‌روزرسانی سفارش 📦",
      `وضعیت سفارش #${order.orderNumber} به «${labels[nextStatus] ?? nextStatus}» تغییر کرد.`,
      "STATUS",
      order.id
    );
  } else if (order.customerEmail) {
    await sendEmail(
      order.customerEmail,
      `تغییر وضعیت سفارش #${order.orderNumber}`,
      orderStatusHtml(order.customerName, order.orderNumber, nextStatus, order.trackingCode)
    ).catch(() => {});
  }

  // اطلاع‌رسانی خودکار به فروشندگان درگیر در این سفارش
  const notifiedVendorUsers = new Set<string>();
  for (const sh of order.shipments) {
    if (!sh.vendor?.userId || notifiedVendorUsers.has(sh.vendor.userId)) continue;
    notifiedVendorUsers.add(sh.vendor.userId);
    if (nextStatus === "PAID") {
      await notify(
        sh.vendor.userId,
        `سفارش جدید پرداخت شد — آماده ارسال 📦`,
        `پرداخت سفارش #${order.orderNumber} برای فروشگاه «${sh.vendor.name}» تایید شد. لطفاً از پنل فروشندگان اقدام به بسته‌بندی و ثبت کد رهگیری کنید.`,
        "ORDER",
        order.id
      );
    } else if (nextStatus === "CANCELLED") {
      await notify(
        sh.vendor.userId,
        `لغو سفارش #${order.orderNumber}`,
        `سفارش #${order.orderNumber} توسط مدیریت لغو شد. لطفاً مرسوله مربوط به «${sh.vendor.name}» را ارسال نکنید.`,
        "STATUS",
        order.id
      );
    } else if (nextStatus === "SHIPPED" || nextStatus === "DELIVERED") {
      await notify(
        sh.vendor.userId,
        `به‌روزرسانی وضعیت سفارش #${order.orderNumber}`,
        `مدیریت وضعیت سفارش #${order.orderNumber} را به «${labels[nextStatus] ?? nextStatus}» تغییر داد.`,
        "STATUS",
        order.id
      );
    }
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "STATUS_CHANGE",
    entityType: "ORDER",
    entityId: order.id,
    details: `تغییر وضعیت سفارش #${order.orderNumber} از ${order.status} به ${nextStatus}`,
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${orderId}`);
  revalidatePath("/seller");
  revalidatePath("/seller/orders");
  revalidatePath("/seller/payouts");
  revalidatePath("/admin/vendors");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateOrderTracking(
  orderId: string,
  trackingCode: string,
  shippingCarrier: string,
  markAsShipped = false
) {
  const admin = await guard();
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { error: "سفارش یافت نشد" };

  const code = trackingCode.trim() || null;
  const carrier = shippingCarrier.trim() || null;

  await db.order.update({
    where: { id: orderId },
    data: { trackingCode: code, shippingCarrier: carrier },
  });

  if (markAsShipped && order.status === "PAID") {
    await updateOrderStatus(orderId, "SHIPPED", `ارسال با ${carrier ?? "پست"} — کد رهگیری: ${code ?? "-"}`);
  } else if (order.userId && code) {
    await notify(
      order.userId,
      "کد رهگیری مرسوله ثبت شد 🚚",
      `کد رهگیری سفارش #${order.orderNumber}${carrier ? ` (${carrier})` : ""}: ${code}`,
      "STATUS",
      order.id
    );
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "TRACKING_UPDATE",
    entityType: "ORDER",
    entityId: order.id,
    details: `ثبت کد رهگیری سفارش #${order.orderNumber}: ${code ?? "حذف"}`,
  });

  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath(`/account/orders/${orderId}`);
  return { ok: true };
}

export async function updateOrderAdminNote(orderId: string, adminNote: string) {
  const admin = await guard();
  await db.order.update({
    where: { id: orderId },
    data: { adminNote: adminNote.trim() || null },
  });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "NOTE_UPDATE",
    entityType: "ORDER",
    entityId: orderId,
    details: "بروزرسانی یادداشت داخلی سفارش",
  });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}

export async function bulkUpdateOrderStatus(ids: string[], status: string) {
  await guard();
  if (!ids.length || ids.length > 100) return { error: "تعداد سفارش‌های انتخابی نامعتبر است" };
  let updated = 0;
  for (const id of ids) {
    const res = await updateOrderStatus(id, status);
    if (res.ok) updated++;
  }
  revalidatePath("/admin/orders");
  return { ok: true, updated };
}

export async function cancelStaleCodOrders() {
  const admin = await guard();
  const s = await getSettings();
  const hours = Math.max(1, Number(setting(s, "cod_cancel_hours", "24")) || 24);
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);

  const staleOrders = await db.order.findMany({
    where: {
      status: "PENDING",
      createdAt: { lt: cutoff },
    },
    select: { id: true },
  });

  let cancelled = 0;
  for (const order of staleOrders) {
    const res = await updateOrderStatus(order.id, "CANCELLED", `لغو خودکار پس از ${hours} ساعت عدم پرداخت`);
    if (res.ok) cancelled++;
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "BULK_CANCEL_STALE",
    entityType: "ORDER",
    details: `لغو ${cancelled} سفارش معلق قدیمی‌تر از ${hours} ساعت`,
  });

  revalidatePath("/admin/orders");
  return { ok: true, cancelled };
}

// ---------------- کد تخفیف ----------------

export type DiscountInput = {
  id?: string;
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  maxAmount: string;
  minAmount: string;
  usageLimit: string;
  expiresAt: string;
  active: boolean;
};

export async function saveDiscount(input: DiscountInput) {
  const admin = await guard();
  const code = toEnDigits(input.code).trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    return { error: "کد تخفیف نامعتبر است (حروف انگلیسی، عدد یا - _، بین ۳ تا ۳۰ کاراکتر)" };
  }
  if (!Number.isFinite(input.value) || input.value <= 0) return { error: "مقدار تخفیف باید بیشتر از صفر باشد" };
  if (input.type === "PERCENT" && input.value > 100) return { error: "درصد تخفیف حداکثر ۱۰۰ است" };

  const maxAmount = input.maxAmount.trim() ? Number(toEnDigits(input.maxAmount)) : null;
  const minAmount = input.minAmount.trim() ? Number(toEnDigits(input.minAmount)) : null;
  const usageLimit = input.usageLimit.trim() ? Number(toEnDigits(input.usageLimit)) : null;

  if ((maxAmount !== null && maxAmount < 0) || (minAmount !== null && minAmount < 0) || (usageLimit !== null && usageLimit < 1)) {
    return { error: "مقادیر عددی محدودیت‌ها نمی‌توانند منفی یا صفر باشند" };
  }

  let expiresAt: Date | null = null;
  if (input.expiresAt.trim()) {
    const parsedDate = new Date(input.expiresAt);
    if (Number.isNaN(parsedDate.getTime())) return { error: "تاریخ انقضا معتبر نیست" };
    expiresAt = parsedDate;
  }

  const dup = await db.discountCode.findFirst({
    where: { code, ...(input.id ? { id: { not: input.id } } : {}) },
    select: { id: true },
  });
  if (dup) return { error: "این کد تخفیف قبلاً ثبت شده است" };

  const data = {
    code,
    type: input.type,
    value: Math.round(input.value),
    maxAmount: maxAmount ? Math.round(maxAmount) : null,
    minAmount: minAmount ? Math.round(minAmount) : null,
    usageLimit: usageLimit ? Math.round(usageLimit) : null,
    expiresAt,
    active: Boolean(input.active),
  };

  if (input.id) {
    await db.discountCode.update({ where: { id: input.id }, data });
    await logAudit({
      actorId: admin.id,
      actorName: admin.name,
      action: "UPDATE",
      entityType: "DISCOUNT",
      entityId: input.id,
      details: `ویرایش کد تخفیف ${code}`,
    });
  } else {
    const created = await db.discountCode.create({ data });
    await logAudit({
      actorId: admin.id,
      actorName: admin.name,
      action: "CREATE",
      entityType: "DISCOUNT",
      entityId: created.id,
      details: `ایجاد کد تخفیف ${code}`,
    });
  }
  revalidatePath("/admin/discounts");
  revalidatePath("/account/coupons");
  return { ok: true };
}

export async function toggleDiscountActive(id: string, active: boolean) {
  const admin = await guard();
  const d = await db.discountCode.update({ where: { id }, data: { active } });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "TOGGLE",
    entityType: "DISCOUNT",
    entityId: id,
    details: `${active ? "فعال‌سازی" : "غیرفعال‌سازی"} کد تخفیف ${d.code}`,
  });
  revalidatePath("/admin/discounts");
  revalidatePath("/account/coupons");
  return { ok: true };
}

export async function deleteDiscount(id: string) {
  const admin = await guard();
  const d = await db.discountCode.findUnique({ where: { id }, select: { code: true } });
  if (!d) return { error: "کد تخفیف یافت نشد" };
  await db.discountCode.delete({ where: { id } });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "DELETE",
    entityType: "DISCOUNT",
    entityId: id,
    details: `حذف کد تخفیف ${d.code}`,
  });
  revalidatePath("/admin/discounts");
  revalidatePath("/account/coupons");
  return { ok: true };
}

// ---------------- نظرات و پرسش‌ها ----------------

export async function updateReviewStatus(id: string, status: string) {
  const admin = await guard();
  if (!["PENDING", "APPROVED", "REJECTED"].includes(status)) return { error: "وضعیت نامعتبر است" };
  const review = await db.review.update({
    where: { id },
    data: { status },
    include: { product: { select: { name: true, slug: true } } },
  });

  if (status === "APPROVED" || status === "REJECTED") {
    await notify(
      review.userId,
      status === "APPROVED" ? "نظر شما تایید و منتشر شد ⭐" : "وضعیت نظر شما",
      status === "APPROVED"
        ? `دیدگاه شما برای «${review.product.name}» در صفحه محصول منتشر شد.`
        : `دیدگاه شما برای «${review.product.name}» تایید نشد.`,
      "INFO"
    );
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "MODERATE",
    entityType: "REVIEW",
    entityId: id,
    details: `تغییر وضعیت نظر محصول «${review.product.name}» به ${status}`,
  });

  revalidatePath("/admin/reviews");
  revalidatePath(`/products/${review.product.slug}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function replyToReview(id: string, reply: string) {
  const admin = await guard();
  const clean = reply.trim();
  const review = await db.review.update({
    where: { id },
    data: { adminReply: clean || null, repliedAt: clean ? new Date() : null, status: "APPROVED" },
    include: { product: { select: { name: true, slug: true } } },
  });

  if (clean) {
    await notify(
      review.userId,
      "پاسخ مدیریت به نظر شما 💬",
      `مدیریت فروشگاه به دیدگاه شما در محصول «${review.product.name}» پاسخ داد.`,
      "INFO"
    );
  }

  revalidatePath("/admin/reviews");
  revalidatePath(`/products/${review.product.slug}`);
  revalidatePath("/account/reviews");
  return { ok: true };
}

export async function bulkUpdateReviews(ids: string[], status: "APPROVED" | "REJECTED" | "DELETE") {
  await guard();
  if (!ids.length || ids.length > 100) return { error: "انتخاب نامعتبر است" };
  if (status === "DELETE") {
    await db.review.deleteMany({ where: { id: { in: ids } } });
  } else {
    await db.review.updateMany({ where: { id: { in: ids } }, data: { status } });
  }
  revalidatePath("/admin/reviews");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteReview(id: string) {
  const admin = await guard();
  await db.review.delete({ where: { id } });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "DELETE",
    entityType: "REVIEW",
    entityId: id,
    details: "حذف نظر کاربر",
  });
  revalidatePath("/admin/reviews");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function answerProductQuestion(id: string, answer: string, status: "APPROVED" | "REJECTED" = "APPROVED") {
  const admin = await guard();
  const clean = answer.trim();
  const q = await db.productQuestion.update({
    where: { id },
    data: { answer: clean || null, answeredAt: clean ? new Date() : null, status },
    include: { product: { select: { name: true, slug: true } } },
  });

  if (clean && status === "APPROVED") {
    await notify(
      q.userId,
      "پاسخ به پرسش شما ❓",
      `به پرسش شما درباره «${q.product.name}» پاسخ داده شد.`,
      "INFO"
    );
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "ANSWER",
    entityType: "QUESTION",
    entityId: id,
    details: `پاسخ به پرسش در محصول «${q.product.name}»`,
  });

  revalidatePath("/admin/reviews");
  revalidatePath(`/products/${q.product.slug}`);
  revalidatePath("/account/reviews");
  return { ok: true };
}

export async function deleteProductQuestion(id: string) {
  await guard();
  await db.productQuestion.delete({ where: { id } });
  revalidatePath("/admin/reviews");
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------- کاربران ----------------

export async function updateUserRole(userId: string, role: string) {
  const admin = await guard();
  if (admin.id === userId) return { error: "نمی‌توانید نقش خودتان را تغییر دهید" };
  if (role !== "USER" && role !== "SELLER" && role !== "ADMIN") return { error: "نقش نامعتبر است" };
  const user = await db.user.update({
    where: { id: userId },
    data: { role: role as "USER" | "SELLER" | "ADMIN", tokenVersion: { increment: 1 } },
  });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "ROLE_CHANGE",
    entityType: "USER",
    entityId: userId,
    details: `تغییر نقش «${user.name}» به ${role}`,
  });
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true };
}

export async function toggleUserBan(userId: string, isBanned: boolean) {
  const admin = await guard();
  if (admin.id === userId) return { error: "نمی‌توانید خودتان را مسدود کنید" };
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { error: "کاربر یافت نشد" };
  if (target.role === "ADMIN" && isBanned) return { error: "ابتدا نقش ادمین را بردارید سپس مسدود کنید" };

  await db.user.update({ where: { id: userId }, data: { isBanned, tokenVersion: { increment: 1 } } });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: isBanned ? "BAN" : "UNBAN",
    entityType: "USER",
    entityId: userId,
    details: `${isBanned ? "مسدودسازی" : "رفع مسدودیت"} کاربر «${target.name}»`,
  });
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true };
}

export async function updateUserDetails(userId: string, formData: FormData) {
  const admin = await guard();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = toEnDigits(String(formData.get("phone") ?? "").trim());

  if (name.length < 2) return { error: "نام حداقل ۲ حرف باشد" };
  if (!email.includes("@")) return { error: "ایمیل معتبر نیست" };

  const dup = await db.user.findFirst({ where: { email, id: { not: userId } } });
  if (dup) return { error: "این ایمیل قبلاً ثبت شده است" };

  if (phone) {
    const dupPhone = await db.user.findFirst({ where: { phone, id: { not: userId } } });
    if (dupPhone) return { error: "این شماره موبایل قبلاً در حساب دیگری ثبت شده است" };
  }

  await db.user.update({
    where: { id: userId },
    data: { name, email, phone: phone || null },
  });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "UPDATE",
    entityType: "USER",
    entityId: userId,
    details: `ویرایش مشخصات کاربر «${name}»`,
  });
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true };
}

export async function adminResetUserPassword(userId: string, newPassword: string) {
  const admin = await guard();
  if (newPassword.length < 6 || newPassword.length > 72) return { error: "رمز عبور باید بین ۶ تا ۷۲ کاراکتر باشد" };
  const user = await db.user.update({
    where: { id: userId },
    data: { password: await bcrypt.hash(newPassword, 10), tokenVersion: { increment: 1 } },
  });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "RESET_PASSWORD",
    entityType: "USER",
    entityId: userId,
    details: `تغییر رمز عبور کاربر «${user.name}» توسط ادمین`,
  });
  return { ok: true };
}

export async function sendDirectUserNotification(userId: string, title: string, message: string) {
  const admin = await guard();
  if (title.trim().length < 2 || message.trim().length < 3) {
    return { error: "عنوان و متن پیام را وارد کنید" };
  }
  await notify(userId, title.trim(), message.trim(), "INFO");
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "NOTIFY_USER",
    entityType: "USER",
    entityId: userId,
    details: `ارسال اعلان مستقیم: ${title.trim()}`,
  });
  return { ok: true };
}

export async function deleteUser(userId: string) {
  const admin = await guard();
  if (admin.id === userId) return { error: "نمی‌توانید خودتان را حذف کنید" };
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { error: "کاربر یافت نشد" };
  if (user.role === "ADMIN") return { error: "کاربر ادمین قابل حذف نیست" };
  await db.user.delete({ where: { id: userId } });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "DELETE",
    entityType: "USER",
    entityId: userId,
    details: `حذف کاربر «${user.name}» (${user.email})`,
  });
  revalidatePath("/admin/users");
  return { ok: true };
}

// ---------------- تیکت‌های پشتیبانی ----------------

export async function replyToSupportTicket(ticketId: string, message: string) {
  const admin = await guard();
  const clean = message.trim();
  if (clean.length < 2) return { error: "متن پاسخ را وارد کنید" };

  const ticket = await db.supportTicket.findUnique({
    where: { id: ticketId },
    include: { user: { select: { id: true, name: true, email: true, emailNotifications: true } } },
  });
  if (!ticket) return { error: "تیکت یافت نشد" };

  await db.$transaction([
    db.ticketMessage.create({
      data: { ticketId: ticket.id, senderId: admin.id, isAdmin: true, message: clean },
    }),
    db.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "ANSWERED" },
    }),
  ]);

  await notify(
    ticket.userId,
    `پاسخ جدید به تیکت #${ticket.ticketNumber} 🎫`,
    `پشتیبانی به تیکت «${ticket.subject}» پاسخ داد.`,
    "TICKET"
  );

  if (ticket.user.emailNotifications) {
    await sendEmail(
      ticket.user.email,
      `پاسخ پشتیبانی به تیکت #${ticket.ticketNumber}`,
      ticketReplyHtml(ticket.user.name, ticket.ticketNumber, ticket.subject, clean)
    ).catch(() => {});
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "REPLY",
    entityType: "TICKET",
    entityId: ticket.id,
    details: `پاسخ به تیکت #${ticket.ticketNumber}`,
  });

  revalidatePath(`/admin/tickets/${ticket.id}`);
  revalidatePath("/admin/tickets");
  revalidatePath(`/account/tickets/${ticket.id}`);
  revalidatePath("/account/tickets");
  return { ok: true };
}

export async function updateTicketStatusPriority(
  ticketId: string,
  status: TicketStatus,
  priority?: TicketPriority
) {
  const admin = await guard();
  const tk = await db.supportTicket.update({
    where: { id: ticketId },
    data: { status, ...(priority ? { priority } : {}) },
  });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "UPDATE",
    entityType: "TICKET",
    entityId: ticketId,
    details: `تغییر وضعیت تیکت #${tk.ticketNumber} به ${status}`,
  });
  revalidatePath(`/admin/tickets/${ticketId}`);
  revalidatePath("/admin/tickets");
  revalidatePath(`/account/tickets/${ticketId}`);
  return { ok: true };
}

// ---------------- پیام‌های تماس ----------------

export async function updateContactMessageStatus(id: string, status: string, adminNote?: string) {
  await guard();
  if (!["NEW", "READ", "REPLIED"].includes(status)) return { error: "وضعیت نامعتبر" };
  await db.contactMessage.update({
    where: { id },
    data: { status, ...(adminNote !== undefined ? { adminNote: adminNote.trim() || null } : {}) },
  });
  revalidatePath("/admin/messages");
  return { ok: true };
}

export async function deleteContactMessage(id: string) {
  await guard();
  await db.contactMessage.delete({ where: { id } });
  revalidatePath("/admin/messages");
  return { ok: true };
}

// ---------------- بنرها و صفحه اصلی ----------------

export async function saveBanner(formData: FormData) {
  const admin = await guard();
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const subtitle = String(formData.get("subtitle") ?? "").trim() || null;
  const imageUrl = String(formData.get("imageUrl") ?? "").trim() || null;
  const linkUrlRaw = String(formData.get("linkUrl") ?? "").trim() || null;
  if (linkUrlRaw && !isSafeHref(linkUrlRaw)) {
    return { error: "لینک بنر باید آدرس نسبی (/...) یا http(s) معتبر باشد" };
  }
  const linkUrl = linkUrlRaw;
  const buttonText = String(formData.get("buttonText") ?? "").trim() || null;
  const bgFromRaw = String(formData.get("bgFrom") ?? "#4f46e5").trim();
  const bgToRaw = String(formData.get("bgTo") ?? "#7c3aed").trim();
  const bgFrom = isValidHexColor(bgFromRaw) ? bgFromRaw : "#4f46e5";
  const bgTo = isValidHexColor(bgToRaw) ? bgToRaw : "#7c3aed";
  const position = String(formData.get("position") ?? "HERO") as BannerPosition;
  const sortOrder = Number(formData.get("sortOrder") ?? 0) || 0;
  const active = formData.get("active") === "on";

  if (title.length < 2) return { error: "عنوان بنر حداقل ۲ حرف باشد" };
  if (!["HERO", "MIDDLE", "BOTTOM"].includes(position)) return { error: "موقعیت نامعتبر است" };

  const data = { title, subtitle, imageUrl, linkUrl, buttonText, bgFrom, bgTo, position, sortOrder, active };

  if (id) {
    await db.banner.update({ where: { id }, data });
    await logAudit({
      actorId: admin.id,
      actorName: admin.name,
      action: "UPDATE",
      entityType: "BANNER",
      entityId: id,
      details: `ویرایش بنر «${title}»`,
    });
  } else {
    const created = await db.banner.create({ data });
    await logAudit({
      actorId: admin.id,
      actorName: admin.name,
      action: "CREATE",
      entityType: "BANNER",
      entityId: created.id,
      details: `ایجاد بنر «${title}»`,
    });
  }

  clearPublicCache();
  revalidatePath("/admin/banners");
  revalidatePath("/");
  return { ok: true };
}

export async function toggleBannerActive(id: string, active: boolean) {
  await guard();
  await db.banner.update({ where: { id }, data: { active } });
  clearPublicCache();
  revalidatePath("/admin/banners");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteBanner(id: string) {
  const admin = await guard();
  const b = await db.banner.findUnique({ where: { id } });
  if (!b) return { error: "بنر یافت نشد" };
  await db.banner.delete({ where: { id } });
  removeLocalUpload(b.imageUrl);
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "DELETE",
    entityType: "BANNER",
    entityId: id,
    details: `حذف بنر «${b.title}»`,
  });
  clearPublicCache();
  revalidatePath("/admin/banners");
  revalidatePath("/");
  return { ok: true };
}

// ---------------- ارسال اعلان همگانی ----------------

export async function broadcastNotification(formData: FormData) {
  const admin = await guard();
  const audience = String(formData.get("audience") ?? "ALL"); // ALL | BUYERS | ADMINS
  const type = String(formData.get("type") ?? "PROMO");
  const title = String(formData.get("title") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (title.length < 2 || message.length < 5) {
    return { error: "عنوان و متن اعلان را کامل وارد کنید" };
  }

  let where: Record<string, unknown> = { isBanned: false };
  if (audience === "BUYERS") {
    where = { isBanned: false, orders: { some: { status: { in: ["PAID", "SHIPPED", "DELIVERED"] } } } };
  } else if (audience === "ADMINS") {
    where = { isBanned: false, role: "ADMIN" };
  }
  if (type === "PROMO") {
    where.promoNotifications = true;
  }

  const recipients = await db.user.findMany({ where, select: { id: true } });
  if (recipients.length === 0) return { error: "کاربری در این گروه هدف یافت نشد" };

  await db.notification.createMany({
    data: recipients.map((u) => ({
      userId: u.id,
      title,
      message,
      type,
    })),
  });

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "BROADCAST",
    entityType: "NOTIFICATION",
    details: `ارسال اعلان «${title}» برای ${recipients.length} کاربر (${audience})`,
  });

  revalidatePath("/admin/notifications");
  return { ok: true, count: recipients.length };
}

// ---------------- عملیات دسته‌ای محصولات ----------------

export async function bulkDeleteProducts(ids: string[]) {
  const admin = await guard();
  if (!ids.length || ids.length > 100) return { error: "تعداد آیتم‌ها نامعتبر است" };
  const imgs = await db.productImage.findMany({ where: { productId: { in: ids } }, select: { url: true } });
  await db.product.deleteMany({ where: { id: { in: ids } } });
  imgs.forEach((i) => removeLocalUpload(i.url));
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "BULK_DELETE",
    entityType: "PRODUCT",
    details: `حذف دسته‌ای ${ids.length} محصول`,
  });
  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function bulkToggleProducts(ids: string[], active: boolean) {
  const admin = await guard();
  if (!ids.length || ids.length > 100) return { error: "تعداد آیتم‌ها نامعتبر است" };
  await db.product.updateMany({ where: { id: { in: ids } }, data: { active } });
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: active ? "BULK_ACTIVATE" : "BULK_DEACTIVATE",
    entityType: "PRODUCT",
    details: `${active ? "فعال‌سازی" : "غیرفعال‌سازی"} دسته‌ای ${ids.length} محصول`,
  });
  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------- تنظیمات ----------------

export async function saveSettings(formData: FormData) {
  const admin = await guard();

  const storeUrl = String(formData.get("store_url") ?? "").trim();
  if (storeUrl) {
    try {
      const parsed = new URL(storeUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { error: "آدرس سایت باید با http:// یا https:// شروع شود" };
      }
    } catch {
      return { error: "آدرس سایت (STORE URL) معتبر نیست (مثال: https://shop.ir)" };
    }
  }

  const textKeys = [
    "store_name",
    "store_tagline",
    "store_logo",
    "seo_title",
    "seo_keywords",
    "og_image",
    "store_description",
    "store_url",
    "store_email",
    "phone",
    "email",
    "address",
    "instagram",
    "telegram",
    "whatsapp",
    "enamad_code",
    "zarinpal_merchant",
    "bank_card_number",
    "bank_card_owner",
    "bank_name",
    "google_client_id",
    "sms_provider",
    "sms_template",
    "sms_sender",
    "smtp_host",
    "smtp_port",
    "smtp_user",
    "shipping_fee",
    "free_shipping_threshold",
    "low_stock_threshold",
    "cod_cancel_hours",
    "default_vendor_commission",
    "default_vendor_shipping_fee",
  ];

  for (const key of textKeys) {
    if (!formData.has(key)) continue;
    const rawVal = String(formData.get(key) ?? "").trim();
    const numericKeys = new Set([
      "shipping_fee",
      "free_shipping_threshold",
      "low_stock_threshold",
      "cod_cancel_hours",
      "smtp_port",
      "default_vendor_commission",
      "default_vendor_shipping_fee",
    ]);
    await setSetting(key, numericKeys.has(key) ? toEnDigits(rawVal) : rawVal);
  }

  // رمز SMTP و Google Client Secret فقط در صورتی که مقدار جدید وارد شده باشد جایگزین شود
  const newSmtpPass = String(formData.get("smtp_pass") ?? "");
  if (newSmtpPass.trim()) {
    await setSetting("smtp_pass", newSmtpPass.trim());
  }
  const newGoogleSecret = String(formData.get("google_client_secret") ?? "");
  if (newGoogleSecret.trim()) {
    await setSetting("google_client_secret", newGoogleSecret.trim());
  }
  const newSmsApiKey = String(formData.get("sms_api_key") ?? "");
  if (newSmsApiKey.trim()) {
    await setSetting("sms_api_key", newSmsApiKey.trim());
  }

  // چک‌باکس‌های بولی
  await setSetting("cod_enabled", formData.get("cod_enabled") === "on" ? "true" : "false");
  await setSetting("card_to_card_enabled", formData.get("card_to_card_enabled") === "on" ? "true" : "false");
  await setSetting("zarinpal_sandbox", formData.get("zarinpal_sandbox") === "on" ? "true" : "false");
  await setSetting("allow_test_payment", formData.get("allow_test_payment") === "on" ? "true" : "false");
  await setSetting("google_auth_enabled", formData.get("google_auth_enabled") === "on" ? "true" : "false");
  await setSetting("otp_login_enabled", formData.get("otp_login_enabled") === "on" ? "true" : "false");
  await setSetting("otp_sandbox", formData.get("otp_sandbox") === "on" ? "true" : "false");
  await setSetting("maintenance_mode", formData.get("maintenance_mode") === "on" ? "true" : "false");
  await setSetting("vendor_auto_approve", formData.get("vendor_auto_approve") === "on" ? "true" : "false");

  clearPublicCache();
  resetEmailCache();

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "UPDATE",
    entityType: "SETTINGS",
    details: "بروزرسانی تنظیمات فروشگاه، برندینگ و سئو",
  });

  revalidatePath("/admin/settings");
  revalidatePath("/admin/appearance");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveAppearance(formData: FormData) {
  const admin = await guard();

  for (const key of APPEARANCE_TEXT_KEYS) {
    if (!formData.has(key)) continue;
    let val = String(formData.get(key) ?? "").trim();
    if (key === "custom_font_url" && val && !isSafeFontUrl(val)) {
      val = "";
    }
    if (key === "hero_button_link" && val && !isSafeHref(val)) {
      val = "/products";
    }
    await setSetting(key, val);
  }

  for (const key of APPEARANCE_BOOL_KEYS) {
    await setSetting(key, formData.get(key) === "on" || formData.get(key) === "true" ? "true" : "false");
  }

  clearPublicCache();
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "UPDATE",
    entityType: "APPEARANCE",
    details: `بروزرسانی طراحی و ظاهر سایت (پوسته: ${String(formData.get("theme_preset") ?? "")}، فونت: ${String(formData.get("font_body") ?? "")})`,
  });

  revalidatePath("/admin/appearance");
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveAppearanceRecord(patch: Record<string, string>) {
  const admin = await guard();
  const allowed = new Set<string>([...APPEARANCE_TEXT_KEYS, ...APPEARANCE_BOOL_KEYS]);

  for (const [k, v] of Object.entries(patch)) {
    if (!allowed.has(k)) continue;
    let val = String(v ?? "").trim();
    if (k === "custom_font_url" && val && !isSafeFontUrl(val)) {
      val = "";
    }
    if (k === "hero_button_link" && val && !isSafeHref(val)) {
      val = "/products";
    }
    await setSetting(k, val);
  }

  clearPublicCache();
  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "UPDATE",
    entityType: "APPEARANCE",
    details: "ذخیره سریع تغییرات از ویرایشگر زنده یا ایمپورت قالب",
  });

  revalidatePath("/admin/appearance");
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------- مدیریت فروشندگان و تسویه‌حساب مارکت‌پلیس ----------------

export async function updateVendorByAdmin(
  vendorId: string,
  input: {
    status: "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";
    isVerified: boolean;
    commissionRate: number;
    rejectionReason?: string;
  }
) {
  const admin = await guard();
  const vendor = await db.vendor.findUnique({
    where: { id: vendorId },
    include: { user: { select: { id: true, role: true } } },
  });
  if (!vendor) return { error: "فروشگاه یافت نشد" };

  const rate = Math.min(50, Math.max(0, Math.round(Number(input.commissionRate) || 0)));
  const cleanReason = (input.rejectionReason ?? "").trim().slice(0, 300) || null;

  await db.$transaction(async (tx) => {
    await tx.vendor.update({
      where: { id: vendor.id },
      data: {
        status: input.status,
        isVerified: Boolean(input.isVerified),
        commissionRate: rate,
        rejectionReason: input.status === "APPROVED" ? null : cleanReason,
      },
    });

    if (input.status === "APPROVED" && vendor.user.role === "USER") {
      await tx.user.update({
        where: { id: vendor.user.id },
        data: { role: "SELLER" },
      });
    }
  });

  const statusText: Record<string, string> = {
    APPROVED: "تایید و فعال شد 🎉",
    PENDING: "در حالت انتظار بررسی قرار گرفت",
    SUSPENDED: "موقتاً معلق شد",
    REJECTED: "رد شد",
  };

  await notify(
    vendor.userId,
    `وضعیت فروشگاه «${vendor.name}» تغییر کرد`,
    `فروشگاه شما ${statusText[input.status] ?? input.status}${
      cleanReason && input.status !== "APPROVED" ? ` — توضیح مدیریت: ${cleanReason}` : ""
    }`,
    "INFO"
  );

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "VENDOR_UPDATE",
    entityType: "VENDOR",
    entityId: vendor.id,
    details: `وضعیت فروشگاه ${vendor.name} به ${input.status} (کمیسیون ${rate}٪، تاییدشده: ${input.isVerified ? "بله" : "خیر"})`,
  });

  clearPublicCache();
  revalidatePath("/admin/vendors");
  revalidatePath(`/admin/vendors/${vendor.id}`);
  revalidatePath("/stores");
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath("/seller");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminToggleProductField(
  productId: string,
  field: "active" | "featured",
  value: boolean
) {
  const admin = await guard();
  const product = await db.product.findUnique({
    where: { id: productId },
    include: { vendor: { select: { id: true, userId: true, name: true, slug: true } } },
  });
  if (!product) return { error: "محصول یافت نشد" };

  await db.product.update({
    where: { id: productId },
    data: { [field]: Boolean(value) },
  });

  if (field === "active" && !value && product.vendor?.userId) {
    await notify(
      product.vendor.userId,
      `مخفی‌سازی کالا توسط مدیریت`,
      `محصول «${product.name}» از فروشگاه «${product.vendor.name}» توسط مدیریت غیرفعال شد. در صورت نیاز با پشتیبانی هماهنگ کنید.`,
      "INFO"
    );
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: field === "active" ? (value ? "ACTIVATE_PRODUCT" : "DEACTIVATE_PRODUCT") : "FEATURE_PRODUCT",
    entityType: "PRODUCT",
    entityId: product.id,
    details: `${field === "active" ? (value ? "فعال‌سازی" : "غیرفعال‌سازی") : value ? "ویژه‌سازی" : "حذف از ویژه"} محصول «${product.name}»`,
  });

  clearPublicCache();
  revalidatePath("/admin/products");
  revalidatePath("/admin/vendors");
  if (product.vendor) {
    revalidatePath(`/admin/vendors/${product.vendor.id}`);
    revalidatePath(`/stores/${product.vendor.slug}`);
  }
  revalidatePath("/seller/products");
  revalidatePath(`/products/${product.slug}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminUpdateVendorShipping(
  vendorId: string,
  input: { shippingFee: number; freeShippingThreshold: number; shippingNote: string }
) {
  const admin = await guard();
  const vendor = await db.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) return { error: "فروشگاه یافت نشد" };

  const fee = Math.max(0, Math.round(Number(input.shippingFee) || 0));
  const freeMin = Math.max(0, Math.round(Number(input.freeShippingThreshold) || 0));
  const note = input.shippingNote.trim().slice(0, 180) || null;

  await db.vendor.update({
    where: { id: vendor.id },
    data: { shippingFee: fee, freeShippingThreshold: freeMin, shippingNote: note },
  });

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "VENDOR_SHIPPING_UPDATE",
    entityType: "VENDOR",
    entityId: vendor.id,
    details: `بروزرسانی تعرفه ارسال «${vendor.name}»: ${fee.toLocaleString("fa-IR")} تومان (رایگان بالای ${freeMin.toLocaleString("fa-IR")})`,
  });

  clearPublicCache();
  revalidatePath(`/admin/vendors/${vendor.id}`);
  revalidatePath("/admin/vendors");
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath("/seller/store");
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function adminSendVendorMessage(vendorId: string, title: string, message: string) {
  const admin = await guard();
  const cleanTitle = title.trim();
  const cleanMsg = message.trim();
  if (cleanTitle.length < 2 || cleanMsg.length < 3) {
    return { error: "عنوان و متن پیام را کامل وارد کنید" };
  }

  const vendor = await db.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) return { error: "فروشگاه یافت نشد" };

  await notify(vendor.userId, `پیام مدیریت برای «${vendor.name}»: ${cleanTitle}`, cleanMsg, "INFO");

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "NOTIFY_VENDOR",
    entityType: "VENDOR",
    entityId: vendor.id,
    details: `ارسال پیام به فروشگاه ${vendor.name}: ${cleanTitle}`,
  });

  return { ok: true };
}

export async function adminUpdateShipmentFulfillment(
  shipmentId: string,
  status: ItemFulfillmentStatus,
  trackingCode = "",
  shippingCarrier = ""
) {
  const admin = await guard();
  const allowed: ItemFulfillmentStatus[] = ["PENDING", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"];
  if (!allowed.includes(status)) return { error: "وضعیت مرسوله نامعتبر است" };

  const shipment = await db.orderShipment.findUnique({
    where: { id: shipmentId },
    include: {
      order: { select: { id: true, orderNumber: true, userId: true } },
      vendor: { select: { id: true, userId: true, name: true } },
    },
  });
  if (!shipment) return { error: "مرسوله یافت نشد" };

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

  await syncOrderStatusFromShipments(shipment.orderId, admin.name);

  if (shipment.order.userId && (status === "SHIPPED" || status === "DELIVERED")) {
    await notify(
      shipment.order.userId,
      status === "SHIPPED" ? `مرسوله فروشگاه ${shipment.vendorName} ارسال شد 🚚` : `مرسوله فروشگاه ${shipment.vendorName} تحویل شد ✅`,
      `سفارش #${shipment.order.orderNumber} — مرسوله ${shipment.vendorName}${
        cleanCode ? ` (کد رهگیری: ${cleanCode})` : ""
      }`,
      "STATUS",
      shipment.orderId
    );
  }

  if (shipment.vendor?.userId) {
    await notify(
      shipment.vendor.userId,
      `به‌روزرسانی مرسوله سفارش #${shipment.order.orderNumber}`,
      `مدیریت وضعیت مرسوله «${shipment.vendorName}» را به‌روزرسانی کرد.`,
      "STATUS",
      shipment.orderId
    );
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "SHIPMENT_UPDATE",
    entityType: "ORDER",
    entityId: shipment.orderId,
    details: `تغییر وضعیت مرسوله «${shipment.vendorName}» در سفارش #${shipment.order.orderNumber} به ${status}`,
  });

  revalidatePath(`/admin/orders/${shipment.orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/account/orders/${shipment.orderId}`);
  revalidatePath("/seller/orders");
  revalidatePath("/seller");
  if (shipment.vendor) revalidatePath(`/admin/vendors/${shipment.vendor.id}`);
  return { ok: true };
}

export async function processVendorPayout(
  payoutId: string,
  status: "PAID" | "REJECTED",
  referenceCode = "",
  note = ""
) {
  const admin = await guard();
  const payout = await db.vendorPayout.findUnique({
    where: { id: payoutId },
    include: { vendor: { select: { id: true, userId: true, name: true } } },
  });
  if (!payout) return { error: "درخواست تسویه یافت نشد" };
  if (payout.status !== "PENDING") return { error: "این درخواست قبلاً تعیین تکلیف شده است" };

  const cleanRef = referenceCode.trim().slice(0, 80) || null;
  const cleanNote = note.trim().slice(0, 300) || null;

  const updated = await db.vendorPayout.updateMany({
    where: { id: payout.id, status: "PENDING" },
    data: {
      status,
      referenceCode: status === "PAID" ? cleanRef : null,
      note: cleanNote ?? payout.note,
      processedAt: new Date(),
    },
  });
  if (updated.count !== 1) {
    return { error: "این درخواست قبلاً تعیین تکلیف شده است" };
  }

  await notify(
    payout.vendor.userId,
    status === "PAID" ? "تسویه‌حساب واریز شد 💰" : "درخواست تسویه‌حساب رد شد",
    status === "PAID"
      ? `مبلغ ${payout.amount.toLocaleString("fa-IR")} تومان به حساب فروشگاه «${payout.vendor.name}» واریز شد${
          cleanRef ? ` (کد پیگیری: ${cleanRef})` : ""
        }.`
      : `درخواست برداشت ${payout.amount.toLocaleString("fa-IR")} تومان تایید نشد${cleanNote ? `: ${cleanNote}` : "."}`,
    "INFO"
  );

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: status === "PAID" ? "PAYOUT_PAID" : "PAYOUT_REJECTED",
    entityType: "PAYOUT",
    entityId: payout.id,
    details: `${status === "PAID" ? "واریز" : "رد"} تسویه ${payout.amount} تومان برای ${payout.vendor.name}`,
  });

  revalidatePath("/admin/payouts");
  revalidatePath("/seller");
  revalidatePath("/seller/payouts");
  return { ok: true };
}

export async function adminUpdateVendorPriority(
  vendorId: string,
  input: {
    isFeatured: boolean;
    priorityRank: number;
    durationDays?: number | null;
    clearExpiry?: boolean;
    promotionLabel?: string;
    planTitle?: string;
    fee?: number;
    note?: string;
  }
) {
  const admin = await guard();
  const vendor = await db.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) return { error: "فروشگاه یافت نشد" };

  const priorityRank = Math.min(100, Math.max(0, Math.round(Number(input.priorityRank) || 0)));
  const isFeatured = Boolean(input.isFeatured);
  const fee = Math.max(0, Math.round(Number(input.fee) || 0));
  const promotionLabel = (input.promotionLabel ?? "").trim().slice(0, 40) || null;
  const planTitle = (input.planTitle ?? "").trim().slice(0, 80) || (isFeatured ? "پلن غرفه برگزیده و اولویت نمایش" : "تنظیم اولویت نمایش");
  const note = (input.note ?? "").trim().slice(0, 240) || null;

  let featuredUntil: Date | null = vendor.featuredUntil;
  if (!isFeatured && priorityRank === 0) {
    featuredUntil = null;
  } else if (input.clearExpiry) {
    featuredUntil = null;
  } else if (input.durationDays && input.durationDays > 0) {
    featuredUntil = new Date(Date.now() + Math.round(input.durationDays) * 86_400_000);
  }

  await db.$transaction(async (tx) => {
    await tx.vendor.update({
      where: { id: vendor.id },
      data: {
        isFeatured,
        priorityRank,
        featuredUntil,
        promotionLabel: isFeatured || priorityRank > 0 ? promotionLabel : null,
      },
    });

    if (fee > 0 || (isFeatured && input.durationDays && input.durationDays > 0)) {
      await tx.vendorPromotion.create({
        data: {
          vendorId: vendor.id,
          planTitle,
          priorityRank,
          fee,
          startsAt: new Date(),
          endsAt: featuredUntil,
          note,
          createdBy: admin.name,
        },
      });
    }
  });

  if (isFeatured || priorityRank > 0) {
    await notify(
      vendor.userId,
      `ارتقا و اولویت نمایش برای «${vendor.name}» فعال شد ⭐`,
      `فروشگاه شما با امتیاز اولویت ${priorityRank}${
        featuredUntil ? ` تا تاریخ ${new Intl.DateTimeFormat("fa-IR").format(featuredUntil)}` : ""
      } در صدر نتایج و غرفه‌های برگزیده نمایش داده می‌شود.`,
      "PROMO"
    );
  }

  await logAudit({
    actorId: admin.id,
    actorName: admin.name,
    action: "VENDOR_PRIORITY_UPDATE",
    entityType: "VENDOR",
    entityId: vendor.id,
    details: `اولویت «${vendor.name}»: رتبه ${priorityRank}، ویژه=${isFeatured ? "بله" : "خیر"}${
      fee > 0 ? `، درآمد تبلیغاتی ثبت‌شده: ${fee.toLocaleString("fa-IR")} تومان` : ""
    }`,
  });

  clearPublicCache();
  revalidatePath("/", "layout");
  revalidatePath("/stores");
  revalidatePath(`/stores/${vendor.slug}`);
  revalidatePath("/products");
  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/vendors");
  revalidatePath(`/admin/vendors/${vendor.id}`);
  revalidatePath("/seller");
  return { ok: true };
}
