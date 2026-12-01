/**
 * Form posts must come from this site. Next.js already compares the Origin and Host headers of
 * Server Actions; this is the explicit second check the admin area adds (and SameSite=Strict on
 * the cookie is the third). A missing Origin is refused: browsers always send it on a form POST.
 */
export function isSameOrigin(origin: string | null, host: string | null): boolean {
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
