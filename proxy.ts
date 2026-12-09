import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

const protectedPaths = ["/write", "/present"];

/**
 * A quick redirect to sign in when there's no session cookie at all. It only
 * reads the cookie (no database or Redis call), because it runs on every
 * request to these routes, server action POSTs included. The real check is
 * on the server: the (app) layout and every deck action verify the session.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isProtected = protectedPaths.some((p) => pathname.startsWith(p));
  if (!isProtected) {
    return NextResponse.next();
  }

  if (!getSessionCookie(request)) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/write/:path*", "/present/:path*"],
};
