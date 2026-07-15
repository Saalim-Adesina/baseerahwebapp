import { NextRequest, NextResponse } from "next/server";
import { getClientPrincipal, isAuthRequired } from "@/lib/auth-context.mjs";

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|_next/webpack-hmr|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)",
  ],
};

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith("/_next/webpack-hmr")) {
    return NextResponse.next();
  }

  if (
    pathname.startsWith("/auth") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/polar/webhook")
  ) {
    return NextResponse.next();
  }

  if (!isAuthRequired(process.env.AUTH_REQUIRED)) {
    return NextResponse.next();
  }

  const principal = getClientPrincipal(request.headers);
  if (principal?.userId) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/.auth/login/aad", request.url);
  loginUrl.searchParams.set("post_login_redirect_url", `${request.nextUrl.pathname}${request.nextUrl.search}`);

  return NextResponse.redirect(loginUrl);
}