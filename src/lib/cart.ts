import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const CART_COOKIE = "cart_session";

export async function getOrCreateCartSession(): Promise<string> {
  const store = await cookies();
  let id = store.get(CART_COOKIE)?.value;
  if (!id) {
    id = crypto.randomUUID();
    store.set(CART_COOKIE, id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_LOCAL !== "true",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return id;
}

export const getCartSession = cache(async (): Promise<string | null> => {
  const store = await cookies();
  return store.get(CART_COOKIE)?.value ?? null;
});

/** شمارش یک‌باره سبد خرید، علاقه‌مندی و اعلان‌ها در هر درخواست (حذف کوئری تکراری بین Layout و Header) */
export const getHeaderCounts = cache(async (userId: string | null) => {
  const cartSession = await getCartSession();
  const orFilters: { userId?: string; sessionId?: string }[] = [];
  if (userId) orFilters.push({ userId });
  if (cartSession) orFilters.push({ sessionId: cartSession });

  const [cartAgg, wishlistCount, unreadNotifications] = await Promise.all([
    orFilters.length > 0
      ? db.cartItem.aggregate({ _sum: { quantity: true }, where: { OR: orFilters } })
      : Promise.resolve(null),
    userId ? db.wishlistItem.count({ where: { userId } }) : Promise.resolve(0),
    userId ? db.notification.count({ where: { userId, read: false } }) : Promise.resolve(0),
  ]);

  return {
    cartCount: cartAgg?._sum.quantity ?? 0,
    wishlistCount,
    unreadNotifications,
  };
});

/** انتقال ایمن و ادغام اقلام سبد خرید مهمان به حساب کاربر بدون ایجاد ردیف تکراری */
export async function mergeGuestCartToUser(userId: string) {
  const guestSession = await getCartSession();
  if (!guestSession) return;
  const guestItems = await db.cartItem.findMany({
    where: { sessionId: guestSession },
    include: { product: { select: { stock: true, active: true } } },
  });
  if (guestItems.length === 0) return;

  for (const gi of guestItems) {
    if (!gi.product.active || gi.product.stock <= 0) {
      await db.cartItem.delete({ where: { id: gi.id } });
      continue;
    }
    const existing = await db.cartItem.findFirst({
      where: { userId, productId: gi.productId },
    });
    if (existing) {
      const mergedQty = Math.min(gi.product.stock, existing.quantity + gi.quantity);
      await db.cartItem.update({
        where: { id: existing.id },
        data: { quantity: mergedQty, sessionId: null },
      });
      await db.cartItem.delete({ where: { id: gi.id } });
    } else {
      await db.cartItem.update({
        where: { id: gi.id },
        data: { userId, sessionId: null, quantity: Math.min(gi.product.stock, gi.quantity) },
      });
    }
  }
}

type CartWithProduct = {
  id: string;
  quantity: number;
  sessionId: string | null;
  userId: string | null;
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    salePrice: number | null;
    stock: number;
    active: boolean;
    images: { url: string }[];
  };
};

export function cartItemPrice(p: Pick<CartWithProduct["product"], "price" | "salePrice">) {
  return p.salePrice && p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
}

export async function getCart() {
  const session = await getSession();
  const store = await cookies();
  const sessionId = store.get(CART_COOKIE)?.value;

  const orFilters: Record<string, string>[] = [];
  if (session?.id) orFilters.push({ userId: session.id });
  if (sessionId) orFilters.push({ sessionId });

  const items =
    orFilters.length === 0
      ? []
      : await db.cartItem.findMany({
          where: { OR: orFilters },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                price: true,
                salePrice: true,
                stock: true,
                active: true,
                vendorId: true,
                vendor: {
                  select: {
                    id: true,
                    name: true,
                    slug: true,
                    city: true,
                    status: true,
                    isVerified: true,
                    shippingFee: true,
                    freeShippingThreshold: true,
                    shippingNote: true,
                  },
                },
                images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        });

  const subtotal = items.reduce((sum, i) => sum + cartItemPrice(i.product) * i.quantity, 0);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);

  return { items, subtotal, count };
}

export async function cartCount() {
  const cart = await getCart();
  return cart.count;
}
