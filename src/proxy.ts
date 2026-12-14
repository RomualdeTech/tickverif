import { NextResponse, type NextRequest } from "next/server";
import { detectRequestLocale } from "./i18n/detect-locale";

export function proxy(request: NextRequest) {
  const cookieLocale = request.cookies.get("NEXT_LOCALE")?.value;
  const locale = detectRequestLocale(request.headers, cookieLocale);

  const destination = request.nextUrl.clone();
  destination.pathname = `/${locale}`;
  return NextResponse.redirect(destination);
}

export const config = {
  matcher: ["/"],
};
