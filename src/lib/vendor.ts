import { db } from "@/lib/db";
import type { VendorStatus, PayoutStatus, ItemFulfillmentStatus } from "@/generated/prisma/enums";

const RESERVED_SLUGS = new Set([
  "admin",
  "seller",
  "sellers",
  "store",
  "stores",
  "shop",
  "api",
  "account",
  "products",
  "product",
  "cart",
  "checkout",
  "payment",
  "invoice",
  "contact",
  "about",
  "terms",
  "privacy",
  "track-order",
  "login",
  "register",
]);

/**
 * فیلتر استاندارد برای نمایش محصولات عمومی در سایت اصلی:
 * شامل محصولات خود فروشگاه مادر (vendorId = null) + تمام محصولات فروشندگان تاییدشده (APPROVED)
 */
export const PUBLIC_VENDOR_PRODUCT_FILTER = {
  OR: [{ vendorId: null }, { vendor: { status: "APPROVED" as const } }],
};

export function normalizeVendorSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s_-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

  if (!cleaned || RESERVED_SLUGS.has(cleaned)) {
    return `store-${Math.random().toString(36).slice(2, 7)}`;
  }
  return cleaned;
}

export function isReservedVendorSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.trim().toLowerCase());
}

export function vendorStatusMeta(status: VendorStatus | string) {
  switch (status) {
    case "APPROVED":
      return { label: "تایید شده و فعال", color: "bg-emerald-100 text-emerald-800" };
    case "PENDING":
      return { label: "در انتظار تایید مدیر", color: "bg-amber-100 text-amber-800" };
    case "SUSPENDED":
      return { label: "معلق شده", color: "bg-rose-100 text-rose-800" };
    case "REJECTED":
      return { label: "رد شده", color: "bg-slate-200 text-slate-700" };
    default:
      return { label: status, color: "bg-slate-100 text-slate-700" };
  }
}

export function payoutStatusMeta(status: PayoutStatus | string) {
  switch (status) {
    case "PAID":
      return { label: "واریز شده", color: "bg-emerald-100 text-emerald-800" };
    case "PENDING":
      return { label: "در انتظار بررسی", color: "bg-amber-100 text-amber-800" };
    case "REJECTED":
      return { label: "رد شده", color: "bg-rose-100 text-rose-800" };
    default:
      return { label: status, color: "bg-slate-100 text-slate-700" };
  }
}

export function fulfillmentStatusMeta(status: ItemFulfillmentStatus | string) {
  switch (status) {
    case "PENDING":
      return { label: "در انتظار پردازش", color: "bg-amber-100 text-amber-800" };
    case "PREPARING":
      return { label: "در حال بسته‌بندی", color: "bg-sky-100 text-sky-800" };
    case "SHIPPED":
      return { label: "ارسال شده", color: "bg-indigo-100 text-indigo-800" };
    case "DELIVERED":
      return { label: "تحویل شده", color: "bg-emerald-100 text-emerald-800" };
    case "CANCELLED":
      return { label: "لغو شده", color: "bg-rose-100 text-rose-800" };
    default:
      return { label: status, color: "bg-slate-100 text-slate-700" };
  }
}

export const fulfillmentStatusLabel = fulfillmentStatusMeta;

export async function getVendorWalletStats(vendorId: string) {
  const [paidItems, paidShipments, payouts] = await Promise.all([
    db.orderItem.findMany({
      where: {
        vendorId,
        fulfillmentStatus: { not: "CANCELLED" },
        order: { status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
      },
      select: {
        price: true,
        quantity: true,
        commissionAmount: true,
        vendorNetAmount: true,
      },
    }),
    db.orderShipment.findMany({
      where: {
        vendorId,
        status: { not: "CANCELLED" },
        order: { status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
      },
      select: { shippingCost: true },
    }),
    db.vendorPayout.findMany({
      where: { vendorId },
      select: { amount: true, status: true },
    }),
  ]);

  let grossSales = 0;
  let totalCommission = 0;
  let itemsNetEarnings = 0;

  for (const item of paidItems) {
    const lineTotal = item.price * item.quantity;
    grossSales += lineTotal;
    totalCommission += item.commissionAmount;
    itemsNetEarnings += item.vendorNetAmount > 0 ? item.vendorNetAmount : Math.max(0, lineTotal - item.commissionAmount);
  }

  const shippingEarned = paidShipments.reduce((sum, sh) => sum + sh.shippingCost, 0);
  const totalNetEarnings = itemsNetEarnings + shippingEarned;

  let paidOut = 0;
  let pendingPayouts = 0;
  for (const p of payouts) {
    if (p.status === "PAID") paidOut += p.amount;
    else if (p.status === "PENDING") pendingPayouts += p.amount;
  }

  const availableBalance = Math.max(0, totalNetEarnings - paidOut - pendingPayouts);

  return {
    grossSales,
    totalCommission,
    shippingEarned,
    totalNetEarnings,
    paidOut,
    pendingPayouts,
    availableBalance,
    paidItemsCount: paidItems.length,
  };
}

/**
 * همگام‌سازی خودکار وضعیت سفارش مادر وقتی تمام مرسوله‌های فروشندگان ارسال یا تحویل شدند
 */
export async function syncOrderStatusFromShipments(orderId: string, actorName: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { shipments: { select: { status: true } } },
  });
  if (!order || order.shipments.length === 0) return;
  if (order.status === "PENDING" || order.status === "CANCELLED") return;

  const activeShipments = order.shipments.filter((s) => s.status !== "CANCELLED");
  if (activeShipments.length === 0) return;

  const allDelivered = activeShipments.every((s) => s.status === "DELIVERED");
  const allShippedOrDone = activeShipments.every((s) => s.status === "SHIPPED" || s.status === "DELIVERED");

  if (allDelivered && order.status !== "DELIVERED") {
    await db.$transaction([
      db.order.update({
        where: { id: order.id },
        data: { status: "DELIVERED", deliveredAt: new Date() },
      }),
      db.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: "DELIVERED",
          note: "تمامی مرسوله‌های فروشندگان تحویل داده شدند (همگام‌سازی خودکار)",
          changedBy: actorName,
        },
      }),
    ]);
  } else if (allShippedOrDone && order.status === "PAID") {
    await db.$transaction([
      db.order.update({
        where: { id: order.id },
        data: { status: "SHIPPED", shippedAt: new Date() },
      }),
      db.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: "SHIPPED",
          note: "تمامی مرسوله‌های فروشندگان ارسال شدند (همگام‌سازی خودکار)",
          changedBy: actorName,
        },
      }),
    ]);
  }
}

export function isVendorPriorityActive(v: {
  isFeatured: boolean;
  priorityRank: number;
  featuredUntil: Date | null;
}): boolean {
  if (!v.isFeatured && v.priorityRank <= 0) return false;
  if (v.featuredUntil && v.featuredUntil.getTime() < Date.now()) return false;
  return true;
}

export function effectiveVendorPriorityScore(v: {
  isFeatured: boolean;
  priorityRank: number;
  featuredUntil: Date | null;
  isVerified?: boolean;
}): number {
  const active = isVendorPriorityActive(v);
  const featuredBoost = active && v.isFeatured ? 1000 : 0;
  const rankBoost = active ? Math.max(0, v.priorityRank) * 10 : 0;
  const verifiedBoost = v.isVerified ? 5 : 0;
  return featuredBoost + rankBoost + verifiedBoost;
}

export type VendorAnalyticsRow = {
  vendorId: string;
  name: string;
  slug: string;
  status: VendorStatus;
  isVerified: boolean;
  isFeatured: boolean;
  priorityRank: number;
  featuredUntil: Date | null;
  promotionLabel: string | null;
  priorityActive: boolean;
  commissionRate: number;
  productsCount: number;
  activeProductsCount: number;
  paidItemsCount: number;
  ordersCount: number;
  grossSales: number;
  commissionRevenue: number;
  shippingEarned: number;
  vendorNetEarnings: number;
  paidOut: number;
  pendingPayouts: number;
  payableBalance: number;
  promotionRevenue: number;
  marketSharePct: number;
};

export type MarketplaceFinancialSummary = {
  gmvTotal: number;
  paidOrdersCount: number;
  totalDiscounts: number;
  mainStoreGoodsSales: number;
  mainStoreShippingSales: number;
  mainStoreNetRevenue: number;
  commissionRevenue: number;
  promotionRevenue: number;
  ownerNetRevenue: number;
  vendorsGrossSales: number;
  vendorsShippingEarned: number;
  vendorsNetEarnings: number;
  vendorsPaidOut: number;
  vendorsPendingPayouts: number;
  vendorsPayableBalance: number;
  vendorRows: VendorAnalyticsRow[];
};

/**
 * تفکیک دقیق مالی مارکت‌پلیس:
 * گردش کل فروش (GMV) ≠ درآمد خالص مالک سایت (فروش مادر + کمیسیون‌ها + درآمد اولویت/تبلیغات) ≠ سهم خالص فروشندگان
 */
export async function getMarketplaceFinancialBreakdown(since?: Date): Promise<MarketplaceFinancialSummary> {
  const PAID_STATUSES = ["PAID", "SHIPPED", "DELIVERED"] as const;
  const orderWhere = {
    status: { in: [...PAID_STATUSES] },
    ...(since ? { createdAt: { gte: since } } : {}),
  };

  const [orders, shipments, items, vendors, payouts, promotions] = await Promise.all([
    db.order.findMany({
      where: orderWhere,
      select: { id: true, total: true, subtotal: true, discount: true, shippingCost: true },
    }),
    db.orderShipment.findMany({
      where: { order: orderWhere },
      select: { orderId: true, vendorId: true, subtotal: true, shippingCost: true, commissionAmount: true, vendorNetAmount: true },
    }),
    db.orderItem.findMany({
      where: { order: orderWhere },
      select: { orderId: true, vendorId: true, price: true, quantity: true, commissionAmount: true, vendorNetAmount: true },
    }),
    db.vendor.findMany({
      include: {
        products: { select: { active: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.vendorPayout.findMany({
      where: since ? { createdAt: { gte: since } } : undefined,
      select: { vendorId: true, amount: true, status: true },
    }),
    db.vendorPromotion.findMany({
      where: since ? { createdAt: { gte: since } } : undefined,
      select: { vendorId: true, fee: true },
    }),
  ]);

  const gmvTotal = orders.reduce((s, o) => s + o.total, 0);
  const totalDiscounts = orders.reduce((s, o) => s + o.discount, 0);
  const totalOrderShipping = orders.reduce((s, o) => s + o.shippingCost, 0);

  let mainStoreGoodsSales = 0;
  let vendorsGrossSales = 0;
  let commissionRevenue = 0;
  let vendorItemsNetTotal = 0;

  type VendorAcc = {
    grossSales: number;
    commissionRevenue: number;
    shippingEarned: number;
    vendorItemsNet: number;
    paidItemsCount: number;
    orderIds: Set<string>;
    paidOut: number;
    pendingPayouts: number;
    promotionRevenue: number;
  };
  const vMap = new Map<string, VendorAcc>();
  const ensureAcc = (vid: string): VendorAcc => {
    let acc = vMap.get(vid);
    if (!acc) {
      acc = {
        grossSales: 0,
        commissionRevenue: 0,
        shippingEarned: 0,
        vendorItemsNet: 0,
        paidItemsCount: 0,
        orderIds: new Set(),
        paidOut: 0,
        pendingPayouts: 0,
        promotionRevenue: 0,
      };
      vMap.set(vid, acc);
    }
    return acc;
  };

  for (const it of items) {
    const lineTotal = it.price * it.quantity;
    if (!it.vendorId) {
      mainStoreGoodsSales += lineTotal;
    } else {
      const net = it.vendorNetAmount > 0 ? it.vendorNetAmount : Math.max(0, lineTotal - it.commissionAmount);
      vendorsGrossSales += lineTotal;
      commissionRevenue += it.commissionAmount;
      vendorItemsNetTotal += net;

      const acc = ensureAcc(it.vendorId);
      acc.grossSales += lineTotal;
      acc.commissionRevenue += it.commissionAmount;
      acc.vendorItemsNet += net;
      acc.paidItemsCount += 1;
      acc.orderIds.add(it.orderId);
    }
  }

  let vendorsShippingEarned = 0;
  for (const sh of shipments) {
    if (sh.vendorId) {
      vendorsShippingEarned += sh.shippingCost;
      ensureAcc(sh.vendorId).shippingEarned += sh.shippingCost;
    }
  }
  const mainStoreShippingSales = Math.max(0, totalOrderShipping - vendorsShippingEarned);

  let vendorsPaidOut = 0;
  let vendorsPendingPayouts = 0;
  for (const p of payouts) {
    const acc = ensureAcc(p.vendorId);
    if (p.status === "PAID") {
      vendorsPaidOut += p.amount;
      acc.paidOut += p.amount;
    } else if (p.status === "PENDING") {
      vendorsPendingPayouts += p.amount;
      acc.pendingPayouts += p.amount;
    }
  }

  let promotionRevenue = 0;
  for (const pr of promotions) {
    promotionRevenue += pr.fee;
    ensureAcc(pr.vendorId).promotionRevenue += pr.fee;
  }

  const mainStoreNetRevenue = Math.max(0, mainStoreGoodsSales + mainStoreShippingSales - totalDiscounts);
  const vendorsNetEarnings = vendorItemsNetTotal + vendorsShippingEarned;
  const ownerNetRevenue = mainStoreNetRevenue + commissionRevenue + promotionRevenue;
  const vendorsPayableBalance = Math.max(0, vendorsNetEarnings - vendorsPaidOut);

  const totalGoodsBase = Math.max(1, mainStoreGoodsSales + vendorsGrossSales);

  const vendorRows: VendorAnalyticsRow[] = vendors
    .map((v) => {
      const acc = vMap.get(v.id);
      const gross = acc?.grossSales ?? 0;
      const comm = acc?.commissionRevenue ?? 0;
      const ship = acc?.shippingEarned ?? 0;
      const net = (acc?.vendorItemsNet ?? 0) + ship;
      const paid = acc?.paidOut ?? 0;
      const pend = acc?.pendingPayouts ?? 0;
      const promoRev = acc?.promotionRevenue ?? 0;

      return {
        vendorId: v.id,
        name: v.name,
        slug: v.slug,
        status: v.status,
        isVerified: v.isVerified,
        isFeatured: v.isFeatured,
        priorityRank: v.priorityRank,
        featuredUntil: v.featuredUntil,
        promotionLabel: v.promotionLabel,
        priorityActive: isVendorPriorityActive(v),
        commissionRate: v.commissionRate,
        productsCount: v.products.length,
        activeProductsCount: v.products.filter((p) => p.active).length,
        paidItemsCount: acc?.paidItemsCount ?? 0,
        ordersCount: acc?.orderIds.size ?? 0,
        grossSales: gross,
        commissionRevenue: comm,
        shippingEarned: ship,
        vendorNetEarnings: net,
        paidOut: paid,
        pendingPayouts: pend,
        payableBalance: Math.max(0, net - paid),
        promotionRevenue: promoRev,
        marketSharePct: gross > 0 ? Math.round((gross / totalGoodsBase) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.grossSales - a.grossSales || b.priorityRank - a.priorityRank);

  return {
    gmvTotal,
    paidOrdersCount: orders.length,
    totalDiscounts,
    mainStoreGoodsSales,
    mainStoreShippingSales,
    mainStoreNetRevenue,
    commissionRevenue,
    promotionRevenue,
    ownerNetRevenue,
    vendorsGrossSales,
    vendorsShippingEarned,
    vendorsNetEarnings,
    vendorsPaidOut,
    vendorsPendingPayouts,
    vendorsPayableBalance,
    vendorRows,
  };
}
