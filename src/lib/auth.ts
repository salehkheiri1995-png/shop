import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getAuthSecretString } from "@/lib/security";
import type { Role } from "@/generated/prisma/enums";

const SESSION_COOKIE = "session";
const TTL = 60 * 60 * 24 * 7; // ۷ روز

function getSecret() {
  return new TextEncoder().encode(getAuthSecretString());
}

export type SessionUser = { id: string; role: Role; tv: number };

export async function createSession(userId: string, role: Role, tokenVersion = 0) {
  const token = await new SignJWT({ id: userId, role, tv: tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${TTL}s`)
    .sign(getSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_LOCAL !== "true",
    sameSite: "lax",
    path: "/",
    maxAge: TTL,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (!payload.id || typeof payload.id !== "string") return null;
    const tv = typeof payload.tv === "number" ? payload.tv : 0;
    return { id: payload.id, role: payload.role as Role, tv };
  } catch {
    return null;
  }
});

export async function requireUser(nextPath = "/account") {
  const session = await getSession();
  if (!session) redirect(`/account/login?next=${encodeURIComponent(nextPath)}`);
  const user = await db.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true, isBanned: true, tokenVersion: true, name: true, email: true },
  });
  if (!user || user.tokenVersion !== session.tv) {
    redirect(`/account/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (user.isBanned) redirect("/account/login?error=account_banned");
  return { id: user.id, role: user.role, name: user.name, email: user.email };
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session) redirect("/account/login?next=/admin");
  const user = await db.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true, isBanned: true, tokenVersion: true, name: true, email: true },
  });
  if (!user || user.isBanned || user.role !== "ADMIN" || user.tokenVersion !== session.tv) {
    redirect("/account/login?next=/admin");
  }
  return { id: user.id, role: user.role, name: user.name, email: user.email };
}

export async function requireAdminApi() {
  const session = await getSession();
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true, isBanned: true, tokenVersion: true, name: true, email: true },
  });
  if (!user || user.isBanned || user.role !== "ADMIN" || user.tokenVersion !== session.tv) return null;
  return user;
}

export async function requireSeller() {
  const session = await getSession();
  if (!session) redirect("/account/login?next=/seller");
  const user = await db.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      role: true,
      isBanned: true,
      tokenVersion: true,
      name: true,
      email: true,
      vendor: true,
    },
  });
  if (!user || user.tokenVersion !== session.tv) {
    redirect("/account/login?next=/seller");
  }
  if (user.isBanned) redirect("/account/login?error=account_banned");
  if (!user.vendor) redirect("/seller/register");
  return {
    user: { id: user.id, role: user.role, name: user.name, email: user.email },
    vendor: user.vendor,
  };
}

export async function requireSellerApi() {
  const session = await getSession();
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      role: true,
      isBanned: true,
      tokenVersion: true,
      name: true,
      email: true,
      vendor: true,
    },
  });
  if (!user || user.isBanned || user.tokenVersion !== session.tv) return null;
  return { user, vendor: user.vendor };
}

export async function requireUserApi() {
  const session = await getSession();
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true, isBanned: true, tokenVersion: true, name: true, email: true },
  });
  if (!user || user.isBanned || user.tokenVersion !== session.tv) return null;
  return user;
}

export const getCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const u = await db.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      image: true,
      isBanned: true,
      tokenVersion: true,
      googleId: true,
      password: true,
      emailNotifications: true,
      orderNotifications: true,
      promoNotifications: true,
      createdAt: true,
      vendor: {
        select: { id: true, name: true, slug: true, status: true },
      },
    },
  });
  if (!u || u.isBanned || u.tokenVersion !== session.tv) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    image: u.image,
    hasPassword: Boolean(u.password),
    isGoogleUser: Boolean(u.googleId),
    emailNotifications: u.emailNotifications,
    orderNotifications: u.orderNotifications,
    promoNotifications: u.promoNotifications,
    createdAt: u.createdAt,
    vendor: u.vendor,
  };
});
