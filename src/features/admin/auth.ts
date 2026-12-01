import { cookies, headers } from "next/headers";
import { redirect } from "@/i18n/navigation";
import { ADMIN_COOKIE_NAME, ADMIN_SESSION_TTL_MS } from "@/lib/constants";
import { getEnv } from "@/lib/env";
import { isSameOrigin } from "./origin";
import { signSession, verifySession } from "./session";

/** Layer 2 of the protection: every server component and Server Action asks this itself. */
export async function hasAdminSession(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  return verifySession(token, getEnv().SESSION_SECRET, Date.now());
}

/** For pages: no valid session means a redirect to the login page. */
export async function requireAdmin(locale: string): Promise<void> {
  if (!(await hasAdminSession())) redirect({ href: "/admin/login", locale });
}

export async function startAdminSession(): Promise<void> {
  const token = await signSession(getEnv().SESSION_SECRET, Date.now());
  (await cookies()).set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
  });
}

export async function endAdminSession(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE_NAME);
}

/** The Origin of the request must be this site (see origin.ts). */
export async function requestIsSameOrigin(): Promise<boolean> {
  const h = await headers();
  return isSameOrigin(h.get("origin"), h.get("x-forwarded-host") ?? h.get("host"));
}

/** Client key for the login limiter. Behind a proxy this is the first X-Forwarded-For value. */
export async function clientKey(): Promise<string> {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim().slice(0, 64) || "unknown";
}
