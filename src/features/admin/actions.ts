"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { clientKey, endAdminSession, hasAdminSession, requestIsSameOrigin, startAdminSession } from "./auth";
import { passwordMatches } from "./password";
import { getLoginLimiter } from "./rateLimit";
import { changeOrderStatus } from "./service";

/**
 * Server Actions of the admin area. Layers, in order: Origin check -> session check (data
 * actions) -> Zod on the input -> the business rule. Next.js adds its own Origin/Host check and
 * the cookie is SameSite=Strict.
 */

export type LoginState = { error: "wrong_password" | "too_many" | "invalid" | "forbidden" | null };

const loginSchema = z.object({
  password: z.string().min(1).max(200),
  locale: z.enum(routing.locales),
});

export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  if (!(await requestIsSameOrigin())) {
    logger.warn("admin login rejected", { reason: "origin" });
    return { error: "forbidden" };
  }
  const parsed = loginSchema.safeParse({ password: formData.get("password"), locale: formData.get("locale") });
  if (!parsed.success) return { error: "invalid" };

  const limiter = getLoginLimiter();
  const key = await clientKey();
  if (!limiter.check(key, Date.now()).allowed) {
    logger.warn("admin login blocked", { reason: "rate_limit" });
    return { error: "too_many" };
  }

  if (!passwordMatches(parsed.data.password, getEnv().ADMIN_PASSWORD)) {
    limiter.recordFailure(key, Date.now());
    logger.warn("admin login failed");
    return { error: "wrong_password" };
  }

  limiter.reset(key);
  await startAdminSession();
  logger.info("admin login ok");
  redirect({ href: "/admin/orders", locale: parsed.data.locale });
  return { error: null };
}

export async function logoutAction(formData: FormData): Promise<void> {
  const locale = z.enum(routing.locales).catch(routing.defaultLocale).parse(formData.get("locale"));
  if (await requestIsSameOrigin()) {
    await endAdminSession();
    logger.info("admin logout");
  }
  redirect({ href: "/admin/login", locale });
}

export type ChangeStatusState = {
  result: "idle" | "ok" | "forbidden" | "invalid_input" | "not_found" | "invalid_transition" | "conflict";
};

const changeStatusSchema = z.object({
  publicId: z.string().min(1).max(32),
  to: z.string().min(1).max(32),
});

export async function changeStatusAction(_previous: ChangeStatusState, formData: FormData): Promise<ChangeStatusState> {
  // Layer: no valid session -> an access error and nothing else (no data, no hint about orders).
  if (!(await requestIsSameOrigin()) || !(await hasAdminSession())) return { result: "forbidden" };
  const parsed = changeStatusSchema.safeParse({ publicId: formData.get("publicId"), to: formData.get("to") });
  if (!parsed.success) return { result: "invalid_input" };
  try {
    const outcome = await changeOrderStatus(getDb(), parsed.data.publicId, parsed.data.to);
    if (!outcome.ok) {
      if (outcome.code === "invalid_transition") logger.warn("admin status change rejected", { reason: outcome.code });
      return { result: outcome.code };
    }
    revalidatePath("/", "layout");
    return { result: "ok" };
  } catch (error) {
    logger.error("admin status change failed", { message: error instanceof Error ? error.message : "unknown" });
    return { result: "conflict" };
  }
}
