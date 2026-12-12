import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = ["/account/login", "/account/register", "/account/reset-password", "/seller/register"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = request.cookies.get("session")?.value;

  // صفحات عمومی — نیاز به لاگین ندارن
  if (PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  // مسیرهای نیازمند ورود
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/seller") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/payment") ||
    pathname.startsWith("/invoice")
  ) {
    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = "/account/login";
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/seller",
    "/seller/:path*",
    "/account/:path*",
    "/checkout",
    "/checkout/:path*",
    "/payment/:path*",
    "/invoice/:path*",
  ],
};
