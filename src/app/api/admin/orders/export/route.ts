import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { db } from "@/lib/db";
import { ORDER_STATUS } from "@/lib/format";
import type { OrderStatus } from "@/generated/prisma/enums";

export const dynamic = "force-dynamic";

function csvCell(val: unknown): string {
  const s = String(val ?? "").replace(/\r?\n/g, " ");
  const safe = /^[\s\t\r\n]*[=+\-@|]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const admin = await requireAdminApi();
  if (!admin) return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? "ALL";
  const gateway = searchParams.get("gateway") ?? "ALL";
  const q = searchParams.get("q")?.trim() ?? "";

  const where: Record<string, unknown> = {};
  if (status !== "ALL" && ["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"].includes(status)) {
    where.status = status as OrderStatus;
  }
  if (gateway !== "ALL") {
    where.paymentGateway = gateway;
  }
  if (q) {
    where.OR = [
      { orderNumber: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { customerPhone: { contains: q, mode: "insensitive" } },
    ];
  }

  const orders = await db.order.findMany({
    where,
    include: { items: { select: { productName: true, quantity: true } } },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  const headers = [
    "شماره سفارش",
    "تاریخ",
    "وضعیت",
    "مشتری",
    "تلفن",
    "ایمیل",
    "استان/شهر",
    "آدرس",
    "درگاه پرداخت",
    "کد پیگیری پرداخت",
    "کد رهگیری پستی",
    "تعداد اقلام",
    "جمع کالاها",
    "تخفیف",
    "کد تخفیف",
    "هزینه ارسال",
    "مبلغ نهایی",
    "اقلام",
  ];

  const rows = orders.map((o) => [
    o.orderNumber,
    new Date(o.createdAt).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" }),
    ORDER_STATUS[o.status]?.label ?? o.status,
    o.customerName,
    o.customerPhone,
    o.customerEmail ?? "",
    [o.province, o.city].filter(Boolean).join(" / "),
    o.address ?? "",
    o.paymentGateway === "cod" ? "پرداخت در محل" : "آنلاین",
    o.paymentRef ?? "",
    o.trackingCode ?? "",
    o.items.reduce((s, i) => s + i.quantity, 0),
    o.subtotal,
    o.discount,
    o.discountCode ?? "",
    o.shippingCost,
    o.total,
    o.items.map((i) => `${i.productName} ×${i.quantity}`).join(" | "),
  ]);

  const csv = "\uFEFF" + [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store, private",
    },
  });
}
