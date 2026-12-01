import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { verifySession } from "./features/admin/session";
import { routing } from "./i18n/routing";
import { ADMIN_COOKIE_NAME } from "./lib/constants";

const intlMiddleware = createMiddleware(routing);

const ADMIN_PATH = new RegExp(`^/(${routing.locales.join("|")})/admin(/.*)?$`);
const LOGIN_PATH = new RegExp(`^/(${routing.locales.join("|")})/admin/login/?$`);

/**
 * Layer 1 of the admin protection: every /{locale}/admin/* except the login page needs a valid
 * signed cookie, otherwise the visitor is sent to the login page. (Layer 2 is in the pages and
 * Server Actions themselves: the middleware is never the only check.)
 * Admin responses are also marked noindex and no-store.
 */
export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const match = ADMIN_PATH.exec(pathname);

  if (!match) return intlMiddleware(request);

  const locale = match[1] ?? routing.defaultLocale;
  let response: NextResponse;

  if (!LOGIN_PATH.test(pathname)) {
    const secret = process.env.SESSION_SECRET ?? "";
    const valid =
      secret.length >= 32 && (await verifySession(request.cookies.get(ADMIN_COOKIE_NAME)?.value, secret, Date.now()));
    if (!valid) {
      const url = request.nextUrl.clone();
      url.pathname = `/${locale}/admin/login`;
      url.search = "";
      response = NextResponse.redirect(url);
    } else {
      response = intlMiddleware(request) as NextResponse;
    }
  } else {
    response = intlMiddleware(request) as NextResponse;
  }

  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Everything except api, Next internals and files with an extension.
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
