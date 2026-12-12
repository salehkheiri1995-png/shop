import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSettings, getSafeBaseUrl } from "@/lib/settings";
import { resolvePaymentConfig, verifyZarinpalPayment } from "@/lib/payment";
import { notify, notifyAdmins } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get("orderId") ?? "";
  const authority = searchParams.get("Authority") ?? "";
  const status = searchParams.get("Status") ?? "";

  const settings = await getSettings();
  const baseUrl = getSafeBaseUrl(settings);

  if (!orderId) {
    return NextResponse.redirect(`${baseUrl}/payment/result?status=failed`);
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      shipments: { include: { vendor: { select: { userId: true, name: true } } } },
    },
  });

  if (!order) {
    return NextResponse.redirect(`${baseUrl}/payment/result?status=failed`);
  }

  // اگر قبلاً تایید شده باشد، دوباره موجودی کم نمی‌شود
  if (["PAID", "SHIPPED", "DELIVERED"].includes(order.status)) {
    return NextResponse.redirect(
      `${baseUrl}/payment/result?order=${encodeURIComponent(order.orderNumber)}&status=success`
    );
  }

  // کاربر در صفحه بانک انصراف داده یا وضعیت OK نیست
  if (status !== "OK" || !authority) {
    return NextResponse.redirect(
      `${baseUrl}/payment/result?order=${encodeURIComponent(order.orderNumber)}&status=cancelled`
    );
  }

  // جلوگیری از جایگزینی Authority جعلی
  if (order.paymentRef !== authority) {
    return NextResponse.redirect(
      `${baseUrl}/payment/result?order=${encodeURIComponent(order.orderNumber)}&status=failed`
    );
  }

  const payCfg = resolvePaymentConfig(settings);
  if (!payCfg.zarinpalEnabled) {
    return NextResponse.redirect(
      `${baseUrl}/payment/result?order=${encodeURIComponent(order.orderNumber)}&status=failed`
    );
  }

  // تایید سمت سرور با مبلغ واقعی سفارش از دیتابیس
  const verified = await verifyZarinpalPayment({
    merchantId: payCfg.zarinpalMerchant,
    sandbox: payCfg.zarinpalSandbox,
    authority,
    amountToman: order.total,
  });

  if (!verified.ok) {
    return NextResponse.redirect(
      `${baseUrl}/payment/result?order=${encodeURIComponent(order.orderNumber)}&status=failed`
    );
  }

  try {
    await db.$transaction(async (tx) => {
      // قفل خوش‌بینانه برای جلوگیری از تایید همزمان (Race Condition)
      const claimed = await tx.order.updateMany({
        where: { id: order.id, status: "PENDING" },
        data: {
          status: "PAID",
          paymentGateway: payCfg.zarinpalSandbox ? "zarinpal-sandbox" : "zarinpal",
          paymentRef: verified.refId,
          paidAt: new Date(),
        },
      });
      if (claimed.count === 0) return;

      for (const item of order.items) {
        if (item.productId) {
          await tx.$executeRaw`
            UPDATE "Product"
            SET stock = GREATEST(0, stock - ${item.quantity})
            WHERE id = ${item.productId}::text
          `;
        }
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: "PENDING",
          toStatus: "PAID",
          note: `پرداخت آنلاین تاییدشده از درگاه زرین‌پال — کد پیگیری: ${verified.refId}${
            verified.cardPan ? ` (کارت ${verified.cardPan})` : ""
          }`,
          changedBy: "درگاه زرین‌پال",
        },
      });
    });
  } catch {
    return NextResponse.redirect(
      `${baseUrl}/payment/result?order=${encodeURIComponent(order.orderNumber)}&status=failed`
    );
  }

  if (order.userId) {
    await notify(
      order.userId,
      "پرداخت تایید شد 💳",
      `پرداخت سفارش #${order.orderNumber} با کد پیگیری ${verified.refId} با موفقیت تایید شد.`,
      "STATUS",
      order.id
    );
  }
  await notifyAdmins(
    "واریز آنلاین تایید شد ✅",
    `سفارش #${order.orderNumber} به مبلغ ${order.total.toLocaleString("fa-IR")} تومان از طریق زرین‌پال پرداخت شد (کد پیگیری: ${verified.refId}).`,
    "ORDER",
    order.id
  );

  const notifiedVendors = new Set<string>();
  for (const sh of order.shipments) {
    if (!sh.vendor?.userId || notifiedVendors.has(sh.vendor.userId)) continue;
    notifiedVendors.add(sh.vendor.userId);
    await notify(
      sh.vendor.userId,
      `سفارش جدید پرداخت شد — آماده ارسال 📦`,
      `پرداخت سفارش #${order.orderNumber} برای فروشگاه «${sh.vendor.name}» تایید شد. لطفاً مرسوله را آماده‌سازی و کد رهگیری را در پنل فروشنده ثبت کنید.`,
      "ORDER",
      order.id
    );
  }

  revalidatePath("/", "layout");
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${order.id}`);
  revalidatePath("/admin/orders");
  revalidatePath("/seller");
  revalidatePath("/seller/orders");
  revalidatePath("/seller/payouts");

  return NextResponse.redirect(
    `${baseUrl}/payment/result?order=${encodeURIComponent(order.orderNumber)}&status=success`
  );
}
