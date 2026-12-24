import { NextResponse, type NextRequest } from "next/server";

// Lightweight gate: real verification happens in every API route via getSessionUser().
export function middleware(req: NextRequest) {
  const has = req.cookies.get("intellibot_session")?.value;
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/chat") && !has) return NextResponse.redirect(new URL("/login", req.url));
  if ((pathname === "/login" || pathname === "/register") && has) return NextResponse.redirect(new URL("/chat", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/chat/:path*", "/login", "/register"] };
