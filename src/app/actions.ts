"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, getSession, requireUser } from "@/lib/auth";
import {
  getOrCreateCartSession,
  getCartSession,
  getCart,
  mergeGuestCartToUser,
  cartItemPrice,
} from "@/lib/cart";
import { applyDiscount } from "@/lib/discount";
import { resolvePaymentConfig, requestZarinpalPayment } from "@/lib/payment";
import { calculateMarketplaceShipping } from "@/lib/shipping";
import { notify, notifyAdmins } from "@/lib/notify";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { checkRateLimit, extractIpFromHeaders } from "@/lib/rate-limit";
import { getAuthSecretString } from "@/lib/security";
import { toEnDigits, safeRedirectPath } from "@/lib/format";
import { normalizeIranPhone, isValidIranPhone, sendOtpSms, resolveSmsConfig } from "@/lib/sms";
import type { TicketDepartment, TicketPriority } from "@/generated/prisma/enums";

async function getActionClientIp(): Promise<string> {
  try {
    return extractIpFromHeaders(await headers());
  } catch {
    return "unknown";
  }
}

// محدودیت تلاش ورود
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 5 * 60_000;

async function getLoginState(email: string): Promise<{ count: number; lockedUntil: number }> {
  const row = await db.setting.findUnique({ where: { key: `login_fail:${email}` } });
  if (!row) return { count: 0, lockedUntil: 0 };
  try {
    return JSON.parse(row.value) as { count: number; lockedUntil: number };
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

async function setLoginState(email: string, state: { count: number; lockedUntil: number }) {
  if (state.count === 0 && state.lockedUntil === 0) {
    await db.setting.deleteMany({ where: { key: `login_fail:${email}` } });
    return;
  }
  await db.setting.upsert({
    where: { key: `login_fail:${email}` },
    update: { value: JSON.stringify(state) },
    create: { key: `login_fail:${email}`, value: JSON.stringify(state) },
  });
}

// ---------------- سبد خرید ----------------

export async function addToCart(productId: string, quantity = 1) {
  const session = await getSession();
  const cartSession = await getOrCreateCartSession();

  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product || !product.active) return { error: "محصول یافت نشد" };
  if (product.stock <= 0) return { error: "محصول ناموجود است" };

  const safeQty = Number.isFinite(quantity) ? Math.trunc(quantity) : 1;
  const qty = Math.max(1, Math.min(safeQty, product.stock));

  if (session) {
    const existing = await db.cartItem.findFirst({
      where: { userId: session.id, productId },
    });
    const guest = await db.cartItem.findFirst({
      where: { sessionId: cartSession, productId },
    });
    if (existing && guest && existing.id !== guest.id) {
      await db.cartItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(existing.quantity + guest.quantity + qty, product.stock) },
      });
      await db.cartItem.delete({ where: { id: guest.id } });
    } else if (existing) {
      await db.cartItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(existing.quantity + qty, product.stock) },
      });
    } else if (guest) {
      await db.cartItem.update({
        where: { id: guest.id },
        data: { userId: session.id, sessionId: null, quantity: Math.min(guest.quantity + qty, product.stock) },
      });
    } else {
      await db.cartItem.create({
        data: { productId, quantity: qty, userId: session.id },
      });
    }
  } else {
    const existing = await db.cartItem.findFirst({
      where: { sessionId: cartSession, productId },
    });
    if (existing) {
      await db.cartItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(existing.quantity + qty, product.stock) },
      });
    } else {
      await db.cartItem.create({
        data: { productId, quantity: qty, sessionId: cartSession },
      });
    }
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateCartItem(itemId: string, quantity: number) {
  const session = await getSession();
  const cartSession = await getCartSession();
  const item = await db.cartItem.findUnique({
    where: { id: itemId },
    include: { product: true },
  });
  if (!item) return { error: "آیتم یافت نشد" };

  const isOwner = (session && item.userId === session.id) || (cartSession && item.sessionId === cartSession);
  if (!isOwner) return { error: "دسترسی غیرمجاز" };

  if (item.product.stock <= 0 || !item.product.active) {
    await db.cartItem.delete({ where: { id: itemId } });
    revalidatePath("/", "layout");
    return { error: "این محصول دیگر موجود نیست و از سبد حذف شد" };
  }

  const safeQty = Number.isFinite(quantity) ? Math.trunc(quantity) : 1;
  const qty = Math.max(1, Math.min(safeQty, item.product.stock));
  await db.cartItem.update({ where: { id: itemId }, data: { quantity: qty } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeCartItem(itemId: string) {
  const session = await getSession();
  const cartSession = await getCartSession();
  const item = await db.cartItem.findUnique({ where: { id: itemId } });
  if (!item) return { error: "آیتم یافت نشد" };

  const isOwner = (session && item.userId === session.id) || (cartSession && item.sessionId === cartSession);
  if (!isOwner) return { error: "دسترسی غیرمجاز" };

  await db.cartItem.delete({ where: { id: itemId } });
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------- نظرات و پرسش‌ها ----------------

export async function submitReview(formData: FormData) {
  const session = await requireUser();
  if (!checkRateLimit("review", session.id, 5, 60_000)) {
    return { error: "تعداد درخواست‌ها زیاد است. لطفاً کمی صبر کنید." };
  }
  const productId = String(formData.get("productId") ?? "");
  const rating = Number(formData.get("rating") ?? 0);
  const comment = String(formData.get("comment") ?? "").trim();

  const schema = z.object({
    productId: z.string().min(1),
    rating: z.number().int().min(1, "امتیاز را انتخاب کنید").max(5),
    comment: z.string().min(3, "متن نظر حداقل ۳ کاراکتر باشد").max(1000),
  });
  const parsed = schema.safeParse({ productId, rating, comment });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "خطا" };

  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product) return { error: "محصول یافت نشد" };

  const existing = await db.review.findFirst({
    where: { userId: session.id, productId },
  });
  if (existing) {
    return { error: "شما قبلاً برای این محصول نظر ثبت کرده‌اید. می‌توانید آن را از پنل کاربری ویرایش کنید." };
  }

  // بررسی خریدار تاییدشده
  const purchased = await db.orderItem.findFirst({
    where: {
      productId,
      order: { userId: session.id, status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
    },
    select: { id: true },
  });

  await db.review.create({
    data: {
      productId,
      userId: session.id,
      rating,
      comment,
      status: "PENDING",
      isVerifiedPurchase: Boolean(purchased),
    },
  });

  await notifyAdmins(
    "نظر جدید در انتظار تایید ⭐",
    `${session.name} برای محصول «${product.name}» نظر جدید ثبت کرد.`,
    "INFO"
  );

  revalidatePath(`/products/${product.slug}`);
  revalidatePath("/account/reviews");
  revalidatePath("/admin/reviews");
  return { ok: true };
}

export async function updateMyReview(reviewId: string, rating: number, comment: string) {
  const session = await requireUser();
  const schema = z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(3, "متن نظر حداقل ۳ کاراکتر باشد").max(1000),
  });
  const parsed = schema.safeParse({ rating, comment });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "خطا" };

  const existing = await db.review.findFirst({
    where: { id: reviewId, userId: session.id },
    include: { product: { select: { slug: true } } },
  });
  if (!existing) return { error: "نظر یافت نشد" };

  await db.review.update({
    where: { id: reviewId },
    data: { rating: parsed.data.rating, comment: parsed.data.comment, status: "PENDING" },
  });

  revalidatePath("/account/reviews");
  revalidatePath(`/products/${existing.product.slug}`);
  revalidatePath("/admin/reviews");
  return { ok: true };
}

export async function deleteMyReview(id: string) {
  const session = await requireUser();
  const existing = await db.review.findFirst({
    where: { id, userId: session.id },
    include: { product: { select: { slug: true } } },
  });
  if (!existing) return { error: "نظر یافت نشد" };

  await db.review.delete({ where: { id: existing.id } });
  revalidatePath("/account/reviews");
  revalidatePath(`/products/${existing.product.slug}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function submitProductQuestion(productId: string, question: string) {
  const session = await requireUser();
  if (!checkRateLimit("question", session.id, 5, 60_000)) {
    return { error: "تعداد پرسش‌های ارسالی زیاد است. کمی صبر کنید." };
  }
  const trimmed = question.trim();
  if (trimmed.length < 5 || trimmed.length > 800) {
    return { error: "متن پرسش باید بین ۵ تا ۸۰۰ کاراکتر باشد" };
  }
  const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, name: true, slug: true } });
  if (!product) return { error: "محصول یافت نشد" };

  await db.productQuestion.create({
    data: {
      productId: product.id,
      userId: session.id,
      question: trimmed,
      status: "PENDING",
    },
  });

  await notifyAdmins(
    "پرسش جدید درباره محصول ❓",
    `${session.name} درباره «${product.name}» پرسش جدیدی ثبت کرد.`,
    "INFO"
  );

  revalidatePath(`/products/${product.slug}`);
  revalidatePath("/account/reviews");
  revalidatePath("/admin/reviews");
  return { ok: true };
}

// ---------------- احراز هویت ----------------

export async function registerUser(formData: FormData) {
  const rawName = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!checkRateLimit("register", email || "anon", 5, 300_000)) {
    return { error: "تعداد تلاش‌های ثبت‌نام زیاد است. لطفاً ۵ دقیقه صبر کنید." };
  }
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const phone = rawPhone ? normalizeIranPhone(rawPhone) : "";
  const password = String(formData.get("password") ?? "");
  const confirmRaw = formData.get("confirmPassword");
  const confirmPassword = confirmRaw !== null && String(confirmRaw) !== "" ? String(confirmRaw) : password;
  const nextPath = safeRedirectPath(String(formData.get("next") ?? ""), "/account");

  const fallbackName = email.includes("@") ? email.split("@")[0].replace(/[._-]+/g, " ").trim().slice(0, 60) : "";
  const name = rawName.length >= 2 ? rawName : fallbackName.length >= 2 ? fallbackName : "کاربر فروشگاه";

  const schema = z.object({
    name: z.string().min(2, "نام حداقل ۲ حرف باشد"),
    email: z.string().email("ایمیل معتبر نیست"),
    phone: z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر نیست (مثال: 09121234567)").optional().or(z.literal("")),
    password: z.string().min(6, "رمز عبور حداقل ۶ حرف باشد"),
  });
  const parsed = schema.safeParse({ name, email, phone, password });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "خطا" };
  if (password !== confirmPassword) return { error: "تکرار رمز عبور مطابقت ندارد" };

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: "این ایمیل قبلاً ثبت شده است. می‌توانید وارد حساب خود شوید." };

  if (phone) {
    const existingPhone = await db.user.findFirst({ where: { phone } });
    if (existingPhone) return { error: "این شماره موبایل قبلاً در حساب دیگری ثبت شده است" };
  }

  const user = await db.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: phone || null,
      password: await bcrypt.hash(password, 10),
    },
  });

  await mergeGuestCartToUser(user.id);
  await createSession(user.id, user.role, user.tokenVersion);
  await notify(user.id, "خوش آمدید 👋", "ثبت‌نام شما با موفقیت انجام شد. از امکانات حساب کاربری لذت ببرید!", "WELCOME");
  redirect(nextPath);
}

export async function loginUser(formData: FormData) {
  const rawIdentifier = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeRedirectPath(String(formData.get("next") ?? ""), "/account");

  if (!rawIdentifier || !password) return { error: "ایمیل یا شماره موبایل و رمز عبور را وارد کنید" };

  const normalizedPhone = normalizeIranPhone(rawIdentifier);
  const isPhone = isValidIranPhone(normalizedPhone);
  const identifierKey = isPhone ? normalizedPhone : rawIdentifier.toLowerCase();

  const state = await getLoginState(identifierKey);
  if (state.lockedUntil > Date.now()) {
    return { error: "تلاش‌های ناموفق زیاد بود. لطفاً ۵ دقیقه دیگر دوباره امتحان کنید." };
  }

  const user = isPhone
    ? await db.user.findFirst({ where: { phone: normalizedPhone } })
    : await db.user.findUnique({ where: { email: identifierKey } });

  if (user && !user.password && user.googleId) {
    return { error: "این حساب با گوگل ایجاد شده است. لطفاً با دکمه ورود با گوگل وارد شوید." };
  }

  if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
    const count = state.count + 1;
    if (count >= LOGIN_MAX_ATTEMPTS) {
      await setLoginState(identifierKey, { count: 0, lockedUntil: Date.now() + LOGIN_LOCK_MS });
      return { error: "تلاش‌های ناموفق زیاد بود. لطفاً ۵ دقیقه دیگر دوباره امتحان کنید." };
    }
    await setLoginState(identifierKey, { count, lockedUntil: 0 });
    return { error: "ایمیل / شماره موبایل یا رمز عبور اشتباه است" };
  }

  if (user.isBanned) {
    return { error: "حساب کاربری شما مسدود شده است. لطفاً با پشتیبانی تماس بگیرید." };
  }

  await setLoginState(identifierKey, { count: 0, lockedUntil: 0 });
  await mergeGuestCartToUser(user.id);
  await createSession(user.id, user.role, user.tokenVersion);
  redirect(nextPath);
}

export async function logoutUser() {
  const session = await getSession();
  if (session?.id) {
    // ابطال فوری JWTهای قبلی در سمت سرور هنگام خروج
    await db.user
      .update({ where: { id: session.id }, data: { tokenVersion: { increment: 1 } } })
      .catch(() => {});
  }
  await destroySession();
  redirect("/");
}

// ---------------- تشخیص هوشمند ورود/ثبت‌نام (مدل یک‌کادری مثل بانی‌مد) ----------------

export type AuthIdentifyResult =
  | { error: string; cooldownSeconds?: number }
  | {
      flow: "phone_otp";
      identifier: string;
      isNewUser: boolean;
      cooldownSeconds: number;
      sandboxCode?: string;
      hasPassword: boolean;
    }
  | { flow: "phone_password"; identifier: string }
  | { flow: "email_login"; identifier: string }
  | { flow: "email_register"; identifier: string }
  | { flow: "google_only"; identifier: string };

export async function identifyAuthUser(rawInput: string): Promise<AuthIdentifyResult> {
  const trimmed = (rawInput ?? "").trim();
  if (!trimmed) {
    return { error: "لطفاً شماره موبایل یا ایمیل خود را وارد کنید" };
  }

  const normalizedPhone = normalizeIranPhone(trimmed);
  const isPhone = isValidIranPhone(normalizedPhone);

  const ip = await getActionClientIp();
  if (
    !checkRateLimit("auth_identify_ip", ip, 30, 60_000) ||
    !checkRateLimit("auth_identify", isPhone ? normalizedPhone : trimmed.toLowerCase(), 15, 60_000)
  ) {
    return { error: "تعداد درخواست‌ها زیاد است. لطفاً یک دقیقه صبر کنید." };
  }

  if (isPhone) {
    const existing = await db.user.findFirst({
      where: { phone: normalizedPhone },
      select: { id: true, password: true, isBanned: true },
    });
    if (existing?.isBanned) {
      return { error: "حساب کاربری مرتبط با این شماره مسدود شده است. با پشتیبانی تماس بگیرید." };
    }

    const s = await getSettings();
    const smsCfg = resolveSmsConfig(s);

    if (smsCfg.otpEnabled && smsCfg.ready) {
      const otpRes = await requestPhoneOtp(normalizedPhone);
      if (otpRes.error) {
        return { error: otpRes.error, cooldownSeconds: otpRes.cooldownSeconds };
      }
      return {
        flow: "phone_otp",
        identifier: normalizedPhone,
        isNewUser: Boolean(otpRes.isNewUser),
        cooldownSeconds: otpRes.cooldownSeconds ?? 60,
        ...(otpRes.sandboxCode ? { sandboxCode: otpRes.sandboxCode } : {}),
        hasPassword: Boolean(existing?.password),
      };
    }

    if (existing?.password) {
      return { flow: "phone_password", identifier: normalizedPhone };
    }

    return {
      error: "سرویس پیامک هنوز فعال نشده است. لطفاً ایمیل / جیمیل خود را وارد کنید یا با گوگل وارد شوید.",
    };
  }

  // بررسی ایمیل / جیمیل
  const cleanEmail = trimmed.toLowerCase();
  const emailCheck = z.string().email().safeParse(cleanEmail);
  if (!emailCheck.success) {
    return { error: "شماره موبایل (مثال: 09121234567) یا ایمیل معتبر وارد کنید" };
  }

  const existing = await db.user.findUnique({
    where: { email: cleanEmail },
    select: { id: true, password: true, googleId: true, isBanned: true },
  });

  if (existing?.isBanned) {
    return { error: "حساب کاربری شما مسدود شده است. با پشتیبانی تماس بگیرید." };
  }
  if (existing && !existing.password && existing.googleId) {
    return { flow: "google_only", identifier: cleanEmail };
  }
  if (existing) {
    return { flow: "email_login", identifier: cleanEmail };
  }
  return { flow: "email_register", identifier: cleanEmail };
}

// ---------------- ورود و ثبت‌نام با موبایل و رمز یک‌بار مصرف (OTP) ----------------

const OTP_TTL_MS = 3 * 60_000; // ۳ دقیقه اعتبار
const OTP_COOLDOWN_MS = 60_000; // ۶۰ ثانیه فاصله ارسال مجدد
const OTP_MAX_ATTEMPTS = 5;

function hashOtpCode(phone: string, code: string): string {
  const secret = getAuthSecretString();
  return createHmac("sha256", secret).update(`${phone}:${code}`).digest("hex");
}

type StoredOtp = {
  hash: string;
  expiresAt: number;
  sentAt: number;
  attempts: number;
};

export async function requestPhoneOtp(phoneRaw: string): Promise<{
  ok?: boolean;
  error?: string;
  cooldownSeconds?: number;
  isNewUser?: boolean;
  sandboxCode?: string;
}> {
  const phone = normalizeIranPhone(phoneRaw ?? "");
  if (!isValidIranPhone(phone)) {
    return { error: "شماره موبایل معتبر نیست (مثال: 09121234567)" };
  }

  const s = await getSettings();
  const smsCfg = resolveSmsConfig(s);
  if (!smsCfg.otpEnabled) {
    return { error: "ورود با شماره موبایل در حال حاضر غیرفعال است. لطفاً با ایمیل وارد شوید." };
  }
  if (!smsCfg.ready) {
    return { error: "سرویس پیامک هنوز توسط مدیر سایت پیکربندی نشده است. لطفاً با ایمیل وارد شوید." };
  }

  const ip = await getActionClientIp();
  if (
    !checkRateLimit("otp_send_ip", ip, 10, 15 * 60_000) ||
    !checkRateLimit("otp_send", phone, 5, 15 * 60_000)
  ) {
    return { error: "تعداد درخواست کد تایید زیاد است. لطفاً ۱۵ دقیقه دیگر دوباره امتحان کنید." };
  }

  const otpKey = `otp_code:${phone}`;
  const existingRow = await db.setting.findUnique({ where: { key: otpKey } });
  if (existingRow) {
    try {
      const prev = JSON.parse(existingRow.value) as StoredOtp;
      const elapsed = Date.now() - (prev.sentAt || 0);
      if (elapsed < OTP_COOLDOWN_MS) {
        const waitSec = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return {
          error: `لطفاً ${waitSec} ثانیه صبر کنید و سپس دوباره درخواست کد دهید.`,
          cooldownSeconds: waitSec,
        };
      }
    } catch {
      // ignore corrupted record
    }
  }

  const existingUser = await db.user.findFirst({
    where: { phone },
    select: { id: true, isBanned: true },
  });
  if (existingUser?.isBanned) {
    return { error: "حساب کاربری مرتبط با این شماره مسدود شده است. با پشتیبانی تماس بگیرید." };
  }

  const code = String(randomInt(100000, 1000000));
  const payload: StoredOtp = {
    hash: hashOtpCode(phone, code),
    expiresAt: Date.now() + OTP_TTL_MS,
    sentAt: Date.now(),
    attempts: 0,
  };

  await db.setting.upsert({
    where: { key: otpKey },
    update: { value: JSON.stringify(payload) },
    create: { key: otpKey, value: JSON.stringify(payload) },
  });

  const sent = await sendOtpSms(phone, code, s);
  if (!sent.ok) {
    await db.setting.deleteMany({ where: { key: otpKey } });
    return { error: sent.error };
  }

  return {
    ok: true,
    cooldownSeconds: 60,
    isNewUser: !existingUser,
    ...(sent.sandboxCode ? { sandboxCode: sent.sandboxCode } : {}),
  };
}

export async function verifyPhoneOtp(
  phoneRaw: string,
  codeRaw: string,
  nextPathRaw = "/account",
  nameRaw = ""
): Promise<{ error?: string }> {
  const phone = normalizeIranPhone(phoneRaw ?? "");
  const code = toEnDigits(codeRaw ?? "").replace(/\D/g, "").trim();
  const nextPath = safeRedirectPath(nextPathRaw, "/account");

  if (!isValidIranPhone(phone)) return { error: "شماره موبایل معتبر نیست" };
  if (!/^\d{6}$/.test(code)) return { error: "کد تایید باید ۶ رقم باشد" };

  const otpKey = `otp_code:${phone}`;
  const row = await db.setting.findUnique({ where: { key: otpKey } });
  if (!row) return { error: "کد تایید منقضی شده یا وجود ندارد. دوباره درخواست کد دهید." };

  let stored: StoredOtp;
  try {
    stored = JSON.parse(row.value) as StoredOtp;
  } catch {
    await db.setting.deleteMany({ where: { key: otpKey } });
    return { error: "کد تایید نامعتبر است. دوباره درخواست دهید." };
  }

  if (Date.now() > stored.expiresAt) {
    await db.setting.deleteMany({ where: { key: otpKey } });
    return { error: "مهلت استفاده از کد تایید به پایان رسیده است. کد جدید دریافت کنید." };
  }

  if (stored.attempts >= OTP_MAX_ATTEMPTS) {
    await db.setting.deleteMany({ where: { key: otpKey } });
    return { error: "تعداد تلاش‌های اشتباه بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید." };
  }

  const candidateHash = hashOtpCode(phone, code);
  const a = Buffer.from(candidateHash, "hex");
  const b = Buffer.from(stored.hash, "hex");
  const match = a.length === b.length && timingSafeEqual(a, b);

  if (!match) {
    stored.attempts += 1;
    await db.setting.update({ where: { key: otpKey }, data: { value: JSON.stringify(stored) } });
    return { error: "کد تایید واردشده اشتباه است" };
  }

  // حذف فوری کد مصرف‌شده (یک‌بار مصرف)
  await db.setting.deleteMany({ where: { key: otpKey } });

  let user = await db.user.findFirst({ where: { phone } });

  if (user) {
    if (user.isBanned) {
      return { error: "حساب کاربری شما مسدود شده است. لطفاً با پشتیبانی تماس بگیرید." };
    }
  } else {
    const cleanName = nameRaw.trim().length >= 2 ? nameRaw.trim().slice(0, 80) : `کاربر ${phone.slice(-4)}`;
    const syntheticEmail = `u_${phone}@phone.local`;
    // در صورت تداخل بسیار نادر با ایمیل، یک پسوند اضافه می‌کنیم
    const emailTaken = await db.user.findUnique({ where: { email: syntheticEmail }, select: { id: true } });
    const finalEmail = emailTaken ? `u_${phone}_${Date.now()}@phone.local` : syntheticEmail;

    user = await db.user.create({
      data: {
        name: cleanName,
        email: finalEmail,
        phone,
      },
    });
    await notify(
      user.id,
      "خوش آمدید 👋",
      "حساب کاربری شما با شماره موبایل ساخته شد. از تجربه خرید سریع لذت ببرید!",
      "WELCOME"
    );
  }

  await mergeGuestCartToUser(user.id);
  await createSession(user.id, user.role, user.tokenVersion);
  redirect(nextPath);
}

// ---------------- سفارش ----------------

export type OrderInput = {
  name: string;
  phone: string;
  email: string;
  province?: string;
  city?: string;
  postalCode?: string;
  address: string;
  streetAddress?: string;
  addressTitle?: string;
  saveAddress?: boolean;
  note: string;
  discountCode: string;
  paymentMethod: "online" | "cod";
};

export async function createOrder(input: OrderInput) {
  const session = await requireUser("/checkout");
  const cartSession = await getCartSession();

  const orFilters: Record<string, string>[] = [{ userId: session.id }];
  if (cartSession) orFilters.push({ sessionId: cartSession });

  const cartItems = await db.cartItem.findMany({
    where: { OR: orFilters },
    include: {
      product: {
        include: {
          vendor: {
            select: {
              id: true,
              userId: true,
              name: true,
              slug: true,
              city: true,
              status: true,
              isVerified: true,
              commissionRate: true,
              shippingFee: true,
              freeShippingThreshold: true,
              shippingNote: true,
            },
          },
        },
      },
    },
  });

  if (cartItems.length === 0) return { error: "سبد خرید خالی است" };

  const normalizedInput = {
    ...input,
    phone: normalizeIranPhone(input.phone ?? ""),
    postalCode: toEnDigits(input.postalCode ?? "").trim(),
  };

  const schema = z.object({
    name: z.string().trim().min(3, "نام گیرنده حداقل ۳ حرف باشد"),
    phone: z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر نیست (مثال: 09121234567)"),
    email: z.string().email("ایمیل معتبر نیست").optional().or(z.literal("")),
    province: z.string().optional().or(z.literal("")),
    city: z.string().optional().or(z.literal("")),
    postalCode: z.string().regex(/^\d{10}$/, "کد پستی باید ۱۰ رقم باشد").optional().or(z.literal("")),
    address: z.string().trim().min(5, "آدرس کامل تحویل را وارد کنید"),
    streetAddress: z.string().trim().optional().or(z.literal("")),
    addressTitle: z.string().trim().max(40).optional().or(z.literal("")),
    saveAddress: z.boolean().optional(),
    note: z.string().max(500).optional().or(z.literal("")),
    discountCode: z.string().max(50).optional().or(z.literal("")),
    paymentMethod: z.enum(["online", "cod"]),
  });
  const parsed = schema.safeParse(normalizedInput);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "خطا در اطلاعات واردشده" };

  const s = await getSettings();
  const isCod = parsed.data.paymentMethod === "cod";
  if (isCod && setting(s, "cod_enabled", "false") !== "true") {
    return { error: "پرداخت در محل در حال حاضر غیرفعال است — لطفاً از پرداخت آنلاین یا کارت‌به‌کارت استفاده کنید" };
  }
  const payCfg = resolvePaymentConfig(s);

  for (const item of cartItems) {
    if (!item.product.active) {
      return { error: `محصول «${item.product.name}» در حال حاضر غیرفعال است` };
    }
    if (item.product.vendor && item.product.vendor.status !== "APPROVED") {
      return { error: `فروشگاه عرضه‌کننده «${item.product.name}» در حال حاضر غیرفعال است` };
    }
    if (item.quantity > item.product.stock) {
      return { error: `موجودی «${item.product.name}» کافی نیست (${item.product.stock} عدد موجود است)` };
    }
  }

  const subtotal = cartItems.reduce((sum, i) => sum + cartItemPrice(i.product) * i.quantity, 0);

  const discount = await applyDiscount(parsed.data.discountCode ?? "", subtotal);
  if (!discount.ok) return { error: discount.error };
  const shippingBreakdown = await calculateMarketplaceShipping(cartItems);
  const total = Math.max(0, subtotal - discount.amount + shippingBreakdown.totalShipping);

  const rows = await db.$queryRaw<{ value: string }[]>`
    INSERT INTO "Setting" (id, key, value)
    VALUES (gen_random_uuid()::text, 'order_counter', '1000')
    ON CONFLICT (key) DO UPDATE SET value = (CAST("Setting".value AS BIGINT) + 1)::text
    RETURNING value
  `;
  const orderNumber = rows[0]?.value ?? "1000";

  let order;
  try {
    order = await db.$transaction(async (tx) => {
      // کاهش اتمیک موجودی برای COD قبل از ساخت سفارش
      if (isCod) {
        for (const item of cartItems) {
          const updated = await tx.$executeRaw`
            UPDATE "Product" SET stock = stock - ${item.quantity}
            WHERE id = ${item.productId}::text AND active = true AND stock >= ${item.quantity}
          `;
          if (updated === 0) {
            throw new Error(`موجودی «${item.product.name}» کافی نیست`);
          }
        }
      }

      // مصرف اتمیک کد تخفیف با بررسی سقف استفاده و تاریخ انقضا
      if (discount.ok && discount.codeId) {
        const used = await tx.$executeRaw`
          UPDATE "DiscountCode"
          SET "usedCount" = "usedCount" + 1
          WHERE id = ${discount.codeId}::text
            AND active = true
            AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
            AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
        `;
        if (used === 0) {
          throw new Error("ظرفیت کد تخفیف تکمیل شده یا منقضی شده است");
        }
      }

      const created = await tx.order.create({
        data: {
          orderNumber,
          status: isCod ? "PAID" : "PENDING",
          subtotal,
          discount: discount.amount,
          discountCode: discount.code || null,
          shippingCost: shippingBreakdown.totalShipping,
          total,
          customerName: parsed.data.name,
          customerPhone: parsed.data.phone,
          customerEmail: parsed.data.email || null,
          province: parsed.data.province || null,
          city: parsed.data.city || null,
          postalCode: parsed.data.postalCode || null,
          address: parsed.data.address,
          note: parsed.data.note || null,
          paymentGateway: isCod
            ? "cod"
            : payCfg.zarinpalEnabled
            ? "zarinpal"
            : payCfg.cardToCardEnabled
            ? "card_to_card"
            : "online",
          paidAt: isCod ? new Date() : null,
          userId: session.id,
          statusHistory: {
            create: {
              toStatus: isCod ? "PAID" : "PENDING",
              note:
                shippingBreakdown.shipmentCount > 1
                  ? `ثبت سفارش شامل ${shippingBreakdown.shipmentCount} مرسوله مجزا از فروشگاه‌های مختلف`
                  : isCod
                  ? "ثبت سفارش با پرداخت در محل"
                  : "ثبت سفارش در انتظار پرداخت آنلاین",
              changedBy: parsed.data.name,
            },
          },
        },
      });

      // ایجاد مرسوله جداگانه (OrderShipment) و اقلام مربوط به هر فروشگاه
      for (const grp of shippingBreakdown.groups) {
        let grpCommission = 0;
        let grpItemsNet = 0;

        const preparedItems = grp.items.map((i) => {
          const unitPrice = cartItemPrice(i.product);
          const lineTotal = unitPrice * i.quantity;
          const rate = i.product.vendor ? i.product.vendor.commissionRate : 0;
          const commissionAmount = i.product.vendor ? Math.round((lineTotal * rate) / 100) : 0;
          const vendorNetAmount = i.product.vendor ? Math.max(0, lineTotal - commissionAmount) : 0;
          grpCommission += commissionAmount;
          grpItemsNet += vendorNetAmount;
          return {
            productId: i.product.id,
            vendorId: i.product.vendorId ?? null,
            productName: i.product.name,
            price: unitPrice,
            quantity: i.quantity,
            commissionRate: rate,
            commissionAmount,
            vendorNetAmount,
          };
        });

        const shipment = await tx.orderShipment.create({
          data: {
            orderId: created.id,
            vendorId: grp.vendorId,
            vendorName: grp.vendorName,
            subtotal: grp.subtotal,
            shippingCost: grp.shippingFee,
            commissionAmount: grpCommission,
            vendorNetAmount: grp.vendorId ? grpItemsNet + grp.shippingFee : 0,
            status: "PENDING",
          },
        });

        await tx.orderItem.createMany({
          data: preparedItems.map((pi) => ({
            ...pi,
            orderId: created.id,
            shipmentId: shipment.id,
          })),
        });
      }

      await tx.cartItem.deleteMany({ where: { OR: orFilters } });
      return created;
    });
  } catch (e) {
    return { error: (e as Error).message || "خطا در ثبت سفارش" };
  }

  // ذخیره خودکار آدرس در دفترچه آدرس مشتری (برای انتخاب سریع در خریدهای بعدی) و تکمیل موبایل پروفایل
  try {
    const shouldSaveAddr = parsed.data.saveAddress !== false;
    const cleanProv = (parsed.data.province ?? "").trim();
    const cleanCity = (parsed.data.city ?? "").trim();
    const cleanStreet = (parsed.data.streetAddress || parsed.data.address).trim();
    if (shouldSaveAddr && cleanProv && cleanCity && cleanStreet.length >= 5) {
      const existingAddrs = await db.address.findMany({
        where: { userId: session.id },
        select: { id: true, province: true, city: true, address: true, receiverPhone: true },
      });
      const norm = (v: string) => v.replace(/\s+/g, " ").trim();
      const alreadySaved = existingAddrs.some(
        (a) =>
          norm(a.province) === norm(cleanProv) &&
          norm(a.city) === norm(cleanCity) &&
          norm(a.address) === norm(cleanStreet)
      );
      if (!alreadySaved) {
        await db.address.create({
          data: {
            userId: session.id,
            title: parsed.data.addressTitle?.trim() || (existingAddrs.length === 0 ? "آدرس اصلی" : `آدرس ${cleanCity}`),
            receiverName: parsed.data.name,
            receiverPhone: parsed.data.phone,
            province: cleanProv,
            city: cleanCity,
            address: cleanStreet,
            postalCode: parsed.data.postalCode || null,
            isDefault: existingAddrs.length === 0,
          },
        });
      }
    }

    // اگر شماره موبایل در پروفایل مشتری خالی باشد، خودکار ثبت شود
    const currentUser = await db.user.findUnique({ where: { id: session.id }, select: { phone: true } });
    if (currentUser && !currentUser.phone) {
      const phoneTaken = await db.user.findFirst({
        where: { phone: parsed.data.phone, id: { not: session.id } },
        select: { id: true },
      });
      if (!phoneTaken) {
        await db.user.update({ where: { id: session.id }, data: { phone: parsed.data.phone } });
      }
    }
  } catch {
    // عدم اختلال در ثبت سفارش اصلی در صورت خطای ذخیره آدرس جانبی
  }

  // پاک‌سازی کوکی کد تخفیف پس از ثبت سفارش
  const cookieStore = await cookies();
  cookieStore.delete(COUPON_COOKIE);

  await notify(
    session.id,
    "سفارش شما ثبت شد ✅",
    `سفارش #${orderNumber} با موفقیت ثبت شد. وضعیت آن را از حساب کاربری دنبال کنید.`,
    "ORDER",
    order.id
  );
  await notifyAdmins(
    "سفارش جدید 🛒",
    `سفارش #${orderNumber} از ${parsed.data.name} ثبت شد (${total.toLocaleString("fa-IR")} تومان).`,
    "ORDER",
    order.id
  );

  // اطلاع‌رسانی به هر فروشنده‌ای که کالاهایش در این سفارش بوده است
  const notifiedVendorUsers = new Set<string>();
  for (const item of cartItems) {
    const v = item.product.vendor;
    if (v && v.userId !== session.id && !notifiedVendorUsers.has(v.userId)) {
      notifiedVendorUsers.add(v.userId);
      await notify(
        v.userId,
        "سفارش جدید برای فروشگاه شما 🛍️",
        `سفارش #${orderNumber} شامل محصولاتی از فروشگاه «${v.name}» ثبت شد. پس از تایید پرداخت، جزئیات را در پنل فروشنده ببینید.`,
        "ORDER",
        order.id
      );
    }
  }

  revalidatePath("/", "layout");

  if (isCod) {
    redirect(`/payment/result?order=${order.orderNumber}&status=cod`);
  }
  redirect(`/payment/${order.id}`);
}

export async function payOrder(orderId: string): Promise<{ error?: string; redirectUrl?: string }> {
  const session = await requireUser(`/payment/${orderId}`);
  const [order, s] = await Promise.all([
    db.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    }),
    getSettings(),
  ]);
  if (!order) return { error: "سفارش یافت نشد" };
  if (order.userId !== session.id && session.role !== "ADMIN") {
    return { error: "دسترسی غیرمجاز به این سفارش" };
  }
  if (order.status === "PAID" || order.status === "SHIPPED" || order.status === "DELIVERED") {
    redirect(`/payment/result?order=${order.orderNumber}&status=success`);
  }
  if (order.status !== "PENDING") {
    return { error: "این سفارش قابل پرداخت نیست" };
  }

  // بررسی موجودی کالاها پیش از ورود به درگاه بانکی
  for (const item of order.items) {
    if (!item.productId) continue;
    const prod = await db.product.findUnique({ where: { id: item.productId }, select: { stock: true, active: true } });
    if (!prod || !prod.active || prod.stock < item.quantity) {
      return { error: `موجودی «${item.productName}» کافی نیست` };
    }
  }

  const payCfg = resolvePaymentConfig(s);

  // ۱. درگاه واقعی زرین‌پال (یا سندباکس رسمی زرین‌پال)
  if (payCfg.zarinpalEnabled) {
    const baseUrl = getSafeBaseUrl(s);
    const storeName = setting(s, "store_name", "فروشگاه");
    const callbackUrl = `${baseUrl}/api/payment/callback?orderId=${encodeURIComponent(order.id)}`;

    const req = await requestZarinpalPayment({
      merchantId: payCfg.zarinpalMerchant,
      sandbox: payCfg.zarinpalSandbox,
      amountToman: order.total,
      description: `پرداخت سفارش #${order.orderNumber} از ${storeName}`,
      callbackUrl,
      mobile: order.customerPhone,
      email: order.customerEmail,
    });

    if (!req.ok) {
      return { error: req.error };
    }

    await db.order.update({
      where: { id: order.id },
      data: {
        paymentGateway: payCfg.zarinpalSandbox ? "zarinpal-sandbox" : "zarinpal",
        paymentRef: req.authority,
      },
    });

    return { redirectUrl: req.payUrl };
  }

  // ۲. اگر درگاه واقعی متصل نیست و پرداخت آزمایشی هم خاموش است (حالت امن پیش‌فرض)
  if (!payCfg.allowTestPayment) {
    return {
      error: "درگاه پرداخت آنلاین هنوز فعال نشده است. امکان تایید سفارش بدون پرداخت واقعی وجود ندارد.",
    };
  }

  // ۳. حالت تست لوکال (فقط در صورتی که مدیر صراحتاً روشن کرده باشد)
  const testRef = `TEST-${order.orderNumber}`;
  try {
    await db.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id: order.id, status: "PENDING" },
        data: { status: "PAID", paymentGateway: "test-simulation", paymentRef: testRef, paidAt: new Date() },
      });
      if (claimed.count !== 1) {
        throw new Error("این سفارش قبلاً پرداخت یا لغو شده است");
      }

      for (const item of order.items) {
        if (item.productId) {
          const updated = await tx.$executeRaw`
            UPDATE "Product" SET stock = stock - ${item.quantity}
            WHERE id = ${item.productId}::text AND stock >= ${item.quantity}
          `;
          if (updated === 0) {
            throw new Error(`موجودی «${item.productName}» کافی نیست`);
          }
        }
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: "PENDING",
          toStatus: "PAID",
          note: `پرداخت آزمایشی لوکال (کد ${testRef})`,
          changedBy: session.name,
        },
      });
    });
  } catch (e) {
    return { error: (e as Error).message || "خطا در تایید پرداخت" };
  }

  if (order.userId) {
    await notify(
      order.userId,
      "پرداخت آزمایشی ثبت شد",
      `سفارش #${order.orderNumber} در حالت تست تایید شد.`,
      "STATUS",
      order.id
    );
  }

  revalidatePath("/", "layout");
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${order.id}`);
  redirect(`/payment/result?order=${order.orderNumber}&status=success`);
}

export async function submitCardToCardReceipt(orderId: string, trackingCode: string, last4 = "") {
  const session = await requireUser(`/payment/${orderId}`);
  if (!checkRateLimit("c2c", session.id, 6, 60_000)) {
    return { error: "تعداد درخواست‌ها زیاد است؛ لطفاً کمی صبر کنید" };
  }

  const cleanCode = toEnDigits(trackingCode).trim();
  const cleanLast4 = toEnDigits(last4).replace(/\D/g, "").slice(0, 4);
  if (cleanCode.length < 4 || cleanCode.length > 32) {
    return { error: "شماره پیگیری واریز باید بین ۴ تا ۳۲ کاراکتر باشد" };
  }

  const [order, s] = await Promise.all([
    db.order.findUnique({ where: { id: orderId } }),
    getSettings(),
  ]);
  if (!order) return { error: "سفارش یافت نشد" };
  if (order.userId !== session.id && session.role !== "ADMIN") {
    return { error: "دسترسی غیرمجاز" };
  }
  if (order.status !== "PENDING") {
    return { error: "وضعیت این سفارش دیگر در انتظار پرداخت نیست" };
  }

  const payCfg = resolvePaymentConfig(s);
  if (!payCfg.cardToCardEnabled) {
    return { error: "روش کارت‌به‌کارت در حال حاضر فعال نیست" };
  }

  const refValue = `C2C:${cleanCode}${cleanLast4 ? ` (کارت *${cleanLast4})` : ""}`;

  // توجه امنیتی: وضعیت سفارش همچنان PENDING می‌ماند تا مدیر پس از چک کردن حساب بانکی تایید کند!
  await db.order.update({
    where: { id: order.id },
    data: {
      paymentGateway: "card_to_card",
      paymentRef: refValue,
      statusHistory: {
        create: {
          fromStatus: "PENDING",
          toStatus: "PENDING",
          note: `ثبت رسید کارت‌به‌کارت توسط مشتری — کد پیگیری: ${cleanCode}${
            cleanLast4 ? ` (۴ رقم آخر کارت: ${cleanLast4})` : ""
          } — در انتظار بررسی حساب بانکی توسط مدیر`,
          changedBy: session.name,
        },
      },
    },
  });

  await notifyAdmins(
    "رسید کارت‌به‌کارت جدید — نیاز به بررسی حساب 💳",
    `مشتری ${order.customerName} برای سفارش #${order.orderNumber} (${order.total.toLocaleString(
      "fa-IR"
    )} تومان) کد پیگیری ${cleanCode} ثبت کرد. پس از چک کردن واریز بانکی، سفارش را تایید کنید.`,
    "ORDER",
    order.id
  );

  revalidatePath(`/payment/${order.id}`);
  revalidatePath(`/account/orders/${order.id}`);
  revalidatePath(`/admin/orders/${order.id}`);
  revalidatePath("/admin/orders");
  return { ok: true };
}

export async function checkDiscount(code: string, subtotal: number) {
  const ip = await getActionClientIp();
  if (!checkRateLimit("coupon_check", ip, 20, 60_000)) {
    return { ok: false as const, amount: 0, error: "تعداد بررسی کد تخفیف زیاد است؛ لطفاً ۱ دقیقه صبر کنید" };
  }
  return applyDiscount(code, subtotal);
}

// ---------------- کد تخفیف در سبد ----------------

const COUPON_COOKIE = "coupon_code";
const COUPON_MAX_AGE = 60 * 60 * 24 * 7;

export async function applyCartCoupon(code: string) {
  const ip = await getActionClientIp();
  if (!checkRateLimit("coupon_check", ip, 20, 60_000)) {
    return { error: "تعداد بررسی کد تخفیف زیاد است؛ لطفاً ۱ دقیقه صبر کنید" };
  }
  const { items, subtotal } = await getCart();
  if (items.length === 0) return { error: "سبد خرید خالی است" };
  const result = await applyDiscount(code, subtotal);
  if (!result.ok) return { error: result.error };
  const store = await cookies();
  store.set(COUPON_COOKIE, result.code, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_LOCAL !== "true",
    sameSite: "lax",
    path: "/",
    maxAge: COUPON_MAX_AGE,
  });
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true, amount: result.amount, description: result.description, code: result.code };
}

export async function clearCartCoupon() {
  const store = await cookies();
  store.delete(COUPON_COOKIE);
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true };
}

// ---------------- اعلان‌ها ----------------

export async function markNotificationsRead() {
  const session = await requireUser();
  await db.notification.updateMany({ where: { userId: session.id, read: false }, data: { read: true } });
  revalidatePath("/account/notifications");
  revalidatePath("/admin/notifications");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markNotificationRead(id: string) {
  const session = await requireUser();
  await db.notification.updateMany({ where: { id, userId: session.id }, data: { read: true } });
  revalidatePath("/account/notifications");
  revalidatePath("/admin/notifications");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function clearReadNotifications() {
  const session = await requireUser();
  await db.notification.deleteMany({ where: { userId: session.id, read: true } });
  revalidatePath("/account/notifications");
  revalidatePath("/admin/notifications");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteNotification(id: string) {
  const session = await requireUser();
  await db.notification.deleteMany({ where: { id, userId: session.id } });
  revalidatePath("/account/notifications");
  revalidatePath("/admin/notifications");
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------- علاقه‌مندی‌ها ----------------

export async function toggleWishlist(productId: string) {
  const session = await getSession();
  if (!session) return { error: "برای افزودن به علاقه‌مندی‌ها وارد حساب کاربری شوید", requireAuth: true };

  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product) return { error: "محصول یافت نشد" };

  const existing = await db.wishlistItem.findUnique({
    where: { userId_productId: { userId: session.id, productId } },
  });

  let wished = false;
  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    wished = false;
  } else {
    await db.wishlistItem.create({ data: { userId: session.id, productId } });
    wished = true;
  }

  revalidatePath("/", "layout");
  revalidatePath("/account/wishlist");
  revalidatePath(`/products/${product.slug}`);
  return { ok: true, wished };
}

export async function clearWishlist() {
  const session = await requireUser();
  await db.wishlistItem.deleteMany({ where: { userId: session.id } });
  revalidatePath("/account/wishlist");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addAllWishlistToCart() {
  const session = await requireUser();
  const items = await db.wishlistItem.findMany({
    where: { userId: session.id },
    include: { product: true },
  });
  let added = 0;
  let skipped = 0;
  for (const w of items) {
    if (!w.product.active || w.product.stock <= 0) {
      skipped++;
      continue;
    }
    const existing = await db.cartItem.findFirst({
      where: { userId: session.id, productId: w.productId },
    });
    if (existing) {
      await db.cartItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(existing.quantity + 1, w.product.stock) },
      });
    } else {
      await db.cartItem.create({
        data: { userId: session.id, productId: w.productId, quantity: 1 },
      });
    }
    added++;
  }
  revalidatePath("/", "layout");
  revalidatePath("/cart");
  return { ok: true, added, skipped };
}

// ---------------- دفترچه آدرس ----------------

export async function saveAddress(formData: FormData) {
  const session = await requireUser();
  const id = String(formData.get("id") ?? "");
  const data = {
    title: String(formData.get("title") ?? "").trim(),
    receiverName: String(formData.get("receiverName") ?? "").trim(),
    receiverPhone: normalizeIranPhone(String(formData.get("receiverPhone") ?? "").trim()),
    province: String(formData.get("province") ?? "").trim(),
    city: String(formData.get("city") ?? "").trim(),
    address: String(formData.get("address") ?? "").trim(),
    postalCode: toEnDigits(String(formData.get("postalCode") ?? "").trim()),
    isDefault: formData.get("isDefault") === "on",
  };

  const schema = z.object({
    title: z.string().min(2, "عنوان آدرس حداقل ۲ حرف باشد"),
    receiverName: z.string().min(2, "نام گیرنده حداقل ۲ حرف باشد"),
    receiverPhone: z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر نیست"),
    province: z.string().min(2, "استان را انتخاب کنید"),
    city: z.string().min(2, "شهر را انتخاب کنید"),
    address: z.string().min(5, "آدرس کامل وارد کنید"),
    postalCode: z.string().regex(/^\d{10}$/, "کد پستی ۱۰ رقم است").optional().or(z.literal("")),
    isDefault: z.boolean().default(false),
  });
  const parsed = schema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "خطا" };

  const { isDefault, ...fields } = parsed.data;

  await db.$transaction(async (tx) => {
    if (id) {
      const existing = await tx.address.findFirst({ where: { id, userId: session.id } });
      if (!existing) throw new Error("آدرس یافت نشد");
      if (isDefault) {
        await tx.address.updateMany({ where: { userId: session.id }, data: { isDefault: false } });
      }
      await tx.address.update({ where: { id }, data: { ...fields, isDefault } });
    } else {
      const count = await tx.address.count({ where: { userId: session.id } });
      const makeDefault = isDefault || count === 0;
      if (makeDefault) {
        await tx.address.updateMany({ where: { userId: session.id }, data: { isDefault: false } });
      }
      await tx.address.create({
        data: { ...fields, userId: session.id, isDefault: makeDefault },
      });
    }
  });

  revalidatePath("/account/addresses");
  revalidatePath("/account");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function deleteAddress(id: string) {
  const session = await requireUser();
  const target = await db.address.findFirst({ where: { id, userId: session.id } });
  if (!target) return { error: "آدرس یافت نشد" };

  await db.$transaction(async (tx) => {
    await tx.address.delete({ where: { id: target.id } });
    if (target.isDefault) {
      const next = await tx.address.findFirst({
        where: { userId: session.id },
        orderBy: { createdAt: "desc" },
      });
      if (next) {
        await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    }
  });

  revalidatePath("/account/addresses");
  revalidatePath("/account");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function setDefaultAddress(id: string) {
  const session = await requireUser();
  const addr = await db.address.findFirst({ where: { id, userId: session.id } });
  if (!addr) return { error: "آدرس یافت نشد" };
  await db.$transaction([
    db.address.updateMany({ where: { userId: session.id }, data: { isDefault: false } }),
    db.address.update({ where: { id }, data: { isDefault: true } }),
  ]);
  revalidatePath("/account/addresses");
  revalidatePath("/account");
  revalidatePath("/checkout");
  return { ok: true };
}

// ---------------- پروفایل و تنظیمات اعلان ----------------

export async function updateProfile(formData: FormData) {
  const session = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const phone = rawPhone ? normalizeIranPhone(rawPhone) : "";

  const schema = z.object({
    name: z.string().min(2, "نام حداقل ۲ حرف باشد"),
    email: z.string().email("ایمیل معتبر نیست"),
    phone: z
      .string()
      .regex(/^09\d{9}$/, "شماره موبایل معتبر نیست (مثال: 09121234567)")
      .optional()
      .or(z.literal("")),
  });
  const parsed = schema.safeParse({ name, email, phone });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "خطا" };

  const dup = await db.user.findFirst({ where: { email: parsed.data.email, id: { not: session.id } } });
  if (dup) return { error: "این ایمیل قبلاً ثبت شده است" };

  if (parsed.data.phone) {
    const dupPhone = await db.user.findFirst({
      where: { phone: parsed.data.phone, id: { not: session.id } },
    });
    if (dupPhone) return { error: "این شماره موبایل قبلاً در حساب دیگری ثبت شده است" };
  }

  await db.user.update({
    where: { id: session.id },
    data: { name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone || null },
  });
  revalidatePath("/account");
  revalidatePath("/account/profile");
  revalidatePath("/checkout");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateNotificationPreferences(prefs: {
  emailNotifications: boolean;
  orderNotifications: boolean;
  promoNotifications: boolean;
}) {
  const session = await requireUser();
  await db.user.update({
    where: { id: session.id },
    data: {
      emailNotifications: Boolean(prefs.emailNotifications),
      orderNotifications: Boolean(prefs.orderNotifications),
      promoNotifications: Boolean(prefs.promoNotifications),
    },
  });
  revalidatePath("/account/profile");
  return { ok: true };
}

export async function changePassword(formData: FormData) {
  const session = await requireUser();
  const current = String(formData.get("current") ?? "");
  const newPassword = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (newPassword.length < 6 || newPassword.length > 72) return { error: "رمز جدید باید بین ۶ تا ۷۲ کاراکتر باشد" };
  if (newPassword !== confirm) return { error: "تکرار رمز جدید مطابقت ندارد" };

  const user = await db.user.findUnique({ where: { id: session.id } });
  if (!user) return { error: "کاربر یافت نشد" };

  if (user.password) {
    if (!(await bcrypt.compare(current, user.password))) return { error: "رمز فعلی اشتباه است" };
  }

  const updated = await db.user.update({
    where: { id: session.id },
    data: { password: await bcrypt.hash(newPassword, 10), tokenVersion: { increment: 1 } },
    select: { id: true, role: true, tokenVersion: true },
  });
  await createSession(updated.id, updated.role, updated.tokenVersion);
  revalidatePath("/account/profile");
  return { ok: true };
}

// ---------------- سفارش: لغو و تکرار ----------------

export async function cancelOrder(orderId: string, reason = "") {
  const session = await requireUser();
  const order = await db.order.findFirst({
    where: { id: orderId, userId: session.id },
    include: {
      items: true,
      shipments: { include: { vendor: { select: { userId: true, name: true } } } },
    },
  });
  if (!order) return { error: "سفارش یافت نشد" };
  if (!["PENDING", "PAID"].includes(order.status)) return { error: "این سفارش قابل لغو نیست" };

  // موجودی فقط زمانی کم شده که سفارش پرداخت شده (PAID) یا پرداخت در محل (cod) بوده باشد
  const shouldRestoreStock = order.status === "PAID" || order.paymentGateway === "cod";
  const cleanReason = reason.trim().slice(0, 300) || null;

  try {
    await db.$transaction(async (tx) => {
      // قفل خوش‌بینانه: جلوگیری از لغو هم‌زمان و افزایش چندباره موجودی انبار
      const claimed = await tx.order.updateMany({
        where: { id: order.id, status: order.status },
        data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: cleanReason },
      });
      if (claimed.count !== 1) {
        throw new Error("وضعیت این سفارش هم‌زمان تغییر کرده است");
      }
      await tx.orderShipment.updateMany({
        where: { orderId: order.id },
        data: { status: "CANCELLED" },
      });
      await tx.orderItem.updateMany({
        where: { orderId: order.id },
        data: { fulfillmentStatus: "CANCELLED" },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: "CANCELLED",
          note: cleanReason ? `لغو توسط مشتری: ${cleanReason}` : "لغو توسط مشتری",
          changedBy: session.name,
        },
      });
      if (shouldRestoreStock) {
        for (const item of order.items) {
          if (item.productId) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }
    });
  } catch (e) {
    return { error: (e as Error).message || "امکان لغو سفارش وجود ندارد" };
  }

  await notifyAdmins(
    `لغو سفارش #${order.orderNumber} ❌`,
    `${session.name} سفارش #${order.orderNumber} را لغو کرد.${cleanReason ? ` دلیل: ${cleanReason}` : ""}`,
    "STATUS",
    order.id
  );

  const notifiedVendors = new Set<string>();
  for (const sh of order.shipments) {
    if (!sh.vendor?.userId || notifiedVendors.has(sh.vendor.userId)) continue;
    notifiedVendors.add(sh.vendor.userId);
    await notify(
      sh.vendor.userId,
      `لغو سفارش #${order.orderNumber} توسط خریدار`,
      `خریدار سفارش #${order.orderNumber} را لغو کرد. لطفاً مرسوله مربوط به «${sh.vendor.name}» را ارسال نکنید.`,
      "STATUS",
      order.id
    );
  }

  revalidatePath("/", "layout");
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${order.id}`);
  revalidatePath("/admin/orders");
  revalidatePath("/seller");
  revalidatePath("/seller/orders");
  return { ok: true };
}

export async function reorder(orderId: string) {
  const session = await requireUser("/account/orders");
  const order = await db.order.findFirst({
    where: { id: orderId, userId: session.id },
    include: {
      items: true,
      shipments: { include: { vendor: { select: { userId: true, name: true } } } },
    },
  });
  if (!order) return { error: "سفارش یافت نشد" };

  let addedCount = 0;
  let skippedCount = 0;

  for (const item of order.items) {
    if (!item.productId) {
      skippedCount++;
      continue;
    }
    const product = await db.product.findUnique({ where: { id: item.productId } });
    if (!product || !product.active || product.stock <= 0) {
      skippedCount++;
      continue;
    }

    const existing = await db.cartItem.findFirst({
      where: { userId: session.id, productId: item.productId },
    });
    const qty = Math.min(item.quantity, product.stock);
    if (existing) {
      await db.cartItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(existing.quantity + qty, product.stock) },
      });
    } else {
      await db.cartItem.create({
        data: {
          productId: item.productId,
          quantity: qty,
          userId: session.id,
        },
      });
    }
    addedCount++;
  }

  revalidatePath("/", "layout");
  revalidatePath("/cart");
  if (addedCount === 0) {
    return { error: "متأسفانه هیچ‌کدام از کالاهای این سفارش در حال حاضر موجود نیستند" };
  }
  return { ok: true, addedCount, skippedCount };
}

// ---------------- تیکت‌های پشتیبانی ----------------

export async function createSupportTicket(formData: FormData) {
  const session = await requireUser("/account/tickets");
  const subject = String(formData.get("subject") ?? "").trim();
  const department = String(formData.get("department") ?? "OTHER") as TicketDepartment;
  const priority = String(formData.get("priority") ?? "NORMAL") as TicketPriority;
  const orderId = String(formData.get("orderId") ?? "").trim() || null;
  const message = String(formData.get("message") ?? "").trim();

  if (subject.length < 3 || subject.length > 150) return { error: "موضوع تیکت بین ۳ تا ۱۵۰ کاراکتر باشد" };
  if (message.length < 5 || message.length > 2000) return { error: "متن پیام حداقل ۵ کاراکتر باشد" };
  if (!["ORDER", "PAYMENT", "TECHNICAL", "OTHER"].includes(department)) return { error: "دپارتمان نامعتبر است" };
  if (!["LOW", "NORMAL", "HIGH"].includes(priority)) return { error: "اولویت نامعتبر است" };

  if (orderId) {
    const owned = await db.order.findFirst({ where: { id: orderId, userId: session.id }, select: { id: true } });
    if (!owned) return { error: "سفارش انتخاب‌شده معتبر نیست" };
  }

  const count = await db.supportTicket.count();
  const ticketNumber = `TK-${1001 + count + Math.floor(Math.random() * 9)}`;

  const ticket = await db.supportTicket.create({
    data: {
      ticketNumber,
      userId: session.id,
      orderId,
      subject,
      department,
      priority,
      status: "OPEN",
      messages: {
        create: {
          senderId: session.id,
          isAdmin: false,
          message,
        },
      },
    },
  });

  await notifyAdmins(
    `تیکت پشتیبانی جدید #${ticketNumber} 🎫`,
    `${session.name}: ${subject}`,
    "TICKET"
  );

  revalidatePath("/account/tickets");
  revalidatePath("/admin/tickets");
  return { ok: true, id: ticket.id };
}

export async function replyToMyTicket(ticketId: string, message: string) {
  const session = await requireUser("/account/tickets");
  const trimmed = message.trim();
  if (trimmed.length < 2 || trimmed.length > 2000) return { error: "متن پاسخ معتبر نیست" };

  const ticket = await db.supportTicket.findFirst({ where: { id: ticketId, userId: session.id } });
  if (!ticket) return { error: "تیکت یافت نشد" };

  await db.$transaction([
    db.ticketMessage.create({
      data: { ticketId: ticket.id, senderId: session.id, isAdmin: false, message: trimmed },
    }),
    db.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "OPEN" },
    }),
  ]);

  await notifyAdmins(
    `پاسخ مشتری در تیکت #${ticket.ticketNumber}`,
    `${session.name} پیام جدیدی در تیکت «${ticket.subject}» ارسال کرد.`,
    "TICKET"
  );

  revalidatePath(`/account/tickets/${ticket.id}`);
  revalidatePath("/account/tickets");
  revalidatePath("/admin/tickets");
  revalidatePath(`/admin/tickets/${ticket.id}`);
  return { ok: true };
}

export async function closeMyTicket(ticketId: string) {
  const session = await requireUser("/account/tickets");
  const ticket = await db.supportTicket.findFirst({ where: { id: ticketId, userId: session.id } });
  if (!ticket) return { error: "تیکت یافت نشد" };
  await db.supportTicket.update({ where: { id: ticket.id }, data: { status: "CLOSED" } });
  revalidatePath(`/account/tickets/${ticket.id}`);
  revalidatePath("/account/tickets");
  revalidatePath("/admin/tickets");
  return { ok: true };
}

// ---------------- فرم تماس با ما ----------------

export async function submitContactMessage(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!checkRateLimit("contact", email || "anon", 3, 300_000)) {
    return { error: "تعداد پیام‌های ارسالی شما در این بازه زیاد است. لطفاً کمی بعد دوباره تلاش کنید." };
  }
  const phone = toEnDigits(String(formData.get("phone") ?? "").trim());
  const subject = String(formData.get("subject") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  const schema = z.object({
    name: z.string().min(2, "نام حداقل ۲ حرف باشد"),
    email: z.string().email("ایمیل معتبر نیست"),
    phone: z.string().max(20).optional().or(z.literal("")),
    subject: z.string().min(3, "موضوع حداقل ۳ حرف باشد").max(150),
    message: z.string().min(10, "پیام حداقل ۱۰ کاراکتر باشد").max(2000),
  });
  const parsed = schema.safeParse({ name, email, phone, subject, message });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "خطا در اطلاعات واردشده" };

  await db.contactMessage.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      subject: parsed.data.subject,
      message: parsed.data.message,
    },
  });

  await notifyAdmins("پیام تماس جدید ✉️", `${parsed.data.name} پیامی با موضوع «${parsed.data.subject}» ارسال کرد.`, "INFO");
  revalidatePath("/admin/messages");
  return { ok: true };
}

// ---------------- بازیابی رمز عبور ----------------

function hashResetToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function resetPasswordRequest(email: string) {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { error: "ایمیل معتبر وارد کنید" };
  }

  const ip = await getActionClientIp();
  // محدودیت نرخ یکسان بدون افشای وجود یا عدم وجود ایمیل (Anti-Enumeration)
  if (
    !checkRateLimit("reset_req_ip", ip, 5, 60_000) ||
    !checkRateLimit("reset_req_email", cleanEmail, 1, 60_000)
  ) {
    return { error: "لطفاً ۱ دقیقه صبر کنید و سپس دوباره درخواست دهید." };
  }

  const uniformMessage = "اگر ایمیل شما در سیستم ثبت شده باشد، کد و لینک بازیابی به ایمیلتان ارسال شد.";
  const user = await db.user.findUnique({ where: { email: cleanEmail } });
  if (!user) return { ok: true, message: uniformMessage };

  // اول توکن‌های قدیمی حذف می‌شوند، سپس توکن جدید ۲۵۶ بیتی (ذخیره به‌صورت Hash) ساخته می‌شود
  await db.passwordResetToken.deleteMany({ where: { userId: user.id } });

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + 15 * 60_000);

  await db.passwordResetToken.create({
    data: { userId: user.id, token: tokenHash, expiresAt },
  });

  const { sendEmail, resetPasswordEmailHtml } = await import("@/lib/email");
  const html = await resetPasswordEmailHtml(user.name, rawToken);
  const sent = await sendEmail(user.email, "بازیابی رمز عبور", html).catch(() => false);

  if (!sent && process.env.NODE_ENV !== "production") {
    return {
      ok: true,
      message: `${uniformMessage} (حالت توسعه بدون SMTP — کد بازیابی: ${rawToken})`,
    };
  }

  return { ok: true, message: uniformMessage };
}

export async function resetPasswordConfirm(token: string, newPassword: string) {
  if (newPassword.length < 6 || newPassword.length > 72) {
    return { error: "رمز جدید باید بین ۶ تا ۷۲ کاراکتر باشد" };
  }

  const ip = await getActionClientIp();
  if (!checkRateLimit("reset_confirm_ip", ip, 10, 60_000)) {
    return { error: "تعداد تلاش‌ها زیاد است. لطفاً ۱ دقیقه صبر کنید." };
  }

  const trimmedToken = token.trim();
  if (!trimmedToken) return { error: "کد بازیابی را وارد کنید" };

  const tokenHash = hashResetToken(trimmedToken);
  const record = await db.passwordResetToken.findUnique({ where: { token: tokenHash } });
  if (!record || record.usedAt) {
    return { error: "کد بازیابی نامعتبر یا قبلاً استفاده شده است." };
  }
  if (record.expiresAt < new Date()) {
    await db.passwordResetToken.delete({ where: { id: record.id } }).catch(() => {});
    return { error: "کد بازیابی منقضی شده است. دوباره درخواست دهید." };
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  try {
    await db.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) {
        throw new Error("کد بازیابی قبلاً مصرف شده یا منقضی شده است.");
      }
      await tx.user.update({
        where: { id: record.userId },
        data: { password: passwordHash, tokenVersion: { increment: 1 } },
      });
    });
  } catch (e) {
    return { error: (e as Error).message || "خطا در بازیابی رمز عبور" };
  }

  return { ok: true };
}
