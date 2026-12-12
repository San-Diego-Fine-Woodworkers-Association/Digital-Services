const RELATIVE_BASE = "https://relative.invalid";

/**
 * Validate a user-controlled redirect target (`?redirect=`, `?returnTo=`).
 * Returns the normalized target, or null if it is missing or unsafe.
 *
 * Honored: same-origin relative paths, and absolute http(s) URLs on
 * `sdfwa.org`, `*.sdfwa.org`, `localhost` or `127.0.0.1`.
 *
 * Relative paths are resolved against a placeholder origin and must still be
 * on it afterwards. That rejects every way a "path" can escape to another
 * host once a browser or `new URL()` parses it: `//evil.com`, `/\evil.com`
 * (backslash is a slash in http URLs), `/<TAB>/evil.com` (tabs/newlines are
 * stripped), etc.
 */
export function validateRedirect(raw: string | null | undefined): string | null {
  if (!raw) return null;
  // Control characters and backslashes have no business in a redirect target
  // and are the raw material of host-confusion tricks.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return null;

  if (raw.startsWith("/")) {
    let resolved: URL;
    try {
      resolved = new URL(raw, RELATIVE_BASE);
    } catch {
      return null;
    }
    if (resolved.origin !== RELATIVE_BASE) return null;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;

  const host = url.hostname.toLowerCase();
  const allowed =
    host === "sdfwa.org" ||
    host.endsWith(".sdfwa.org") ||
    host === "localhost" ||
    host === "127.0.0.1";
  return allowed ? url.toString() : null;
}

/**
 * Resolve the post-login redirect target.
 * `raw` is user-controlled (from `?redirect=`) so we validate it to prevent
 * open redirects (see `validateRedirect`). Anything unsafe falls back to
 * POST_LOGIN_DEFAULT_REDIRECT (or "/").
 */
export function safeRedirect(raw: string | null | undefined): string {
  return validateRedirect(raw) ?? process.env.POST_LOGIN_DEFAULT_REDIRECT ?? "/";
}
