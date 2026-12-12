import { NextResponse } from "next/server";
import { getGoogleAuthConfig, getGoogleAuthUrl, generatePkcePair } from "@/lib/google-auth";
import { getSettings, getSafeBaseUrl } from "@/lib/settings";
import { safeRedirectPath } from "@/lib/format";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const settings = await getSettings();
  const baseOrigin = process.env.NODE_ENV === "production" ? getSafeBaseUrl(settings) : url.origin;
  const cfg = await getGoogleAuthConfig(baseOrigin);

  if (!cfg.enabled) {
    return NextResponse.redirect(new URL("/account/login?error=google_not_configured", baseOrigin));
  }

  const state = crypto.randomBytes(32).toString("hex");
  const { verifier, challenge } = generatePkcePair();
  const redirectTo = safeRedirectPath(url.searchParams.get("redirect"), "/account");

  const cookieOpts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: 600,
    path: "/",
  };

  const res = NextResponse.redirect(getGoogleAuthUrl(cfg, state, challenge));
  res.cookies.set("google_oauth_state", state, cookieOpts);
  res.cookies.set("google_oauth_verifier", verifier, cookieOpts);
  res.cookies.set("google_oauth_redirect", redirectTo, cookieOpts);

  return res;
}
