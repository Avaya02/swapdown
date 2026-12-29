import { NextResponse, type NextRequest } from "next/server";

/** Pass the app's requests on to its server. The secret proves they came through this site. */
export function proxy(request: NextRequest) {
  const server = process.env.SWAPDOWN_APP_API_URL;
  if (!server) return new NextResponse(null, { status: 404 });
  const headers = new Headers(request.headers);
  headers.set("x-swapdown-proxy", process.env.SWAPDOWN_PROXY_SECRET ?? "");
  // Vercel writes x-real-ip itself, so a visitor can't pretend to be someone else.
  headers.set("x-swapdown-visitor", request.headers.get("x-real-ip") ?? "");
  const address = new URL(request.nextUrl.pathname + request.nextUrl.search, server);
  return NextResponse.rewrite(address, { request: { headers } });
}

// The browser only talks to this site, so the login cookie needs no cross-site rules.
export const config = { matcher: "/app-api/:path*" };
