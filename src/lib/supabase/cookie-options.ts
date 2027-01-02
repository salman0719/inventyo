import type { CookieOptions } from "@supabase/ssr";

/**
 * Flags for the Supabase Auth session cookies (`sb-…-auth-token`).
 *
 * Both the server client (`src/lib/supabase/server.ts`) and the proxy
 * (`src/proxy.ts`) pass these to `createServerClient`, so sign-in and every
 * session refresh write the cookie with the same flags.
 *
 * - `httpOnly: true`: the app has no browser-side Supabase client, so the session
 *   cookie is only read on the server. Page scripts cannot read it, so a
 *   script-injection bug cannot copy a session. Supabase's default is
 *   `httpOnly: false`.
 * - `secure` in production only: local development runs over HTTP; hosted runs
 *   over HTTPS and must never send the session over plain HTTP, even before the
 *   browser has cached the HSTS header. Supabase's default leaves `Secure` off.
 * - `sameSite: "lax"` and `path: "/"` are the Supabase defaults the app already
 *   relied on.
 *
 * Decision: `docs/technical-architecture.md`, Authentication.
 */
export const AUTH_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};
