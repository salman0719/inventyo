# 0029 Custom domain inventyo.com

- **Date:** 2026-12-29
- **Status:** Accepted and implemented by the project owner.
- **Amends:** `docs/decisions/0008-gate-d-approval.md` (hosted origins),
  `docs/decisions/0028-inventyo-rename.md` (DR5 hosted names).
- **Relates to:** the Vercel project `inventyo`, the Supabase Auth URL
  configuration, `APP_URL`.

## Context

Decision 0008 did not authorise a custom domain, and DR5 of decision 0028 used the
free Vercel alias `https://inventyo.vercel.app` as the hosted origin. The owner
has now bought `inventyo.com` and connected it to the Vercel project.

## Decisions

- **DR1 — Primary origin.** `https://inventyo.com` is the hosted origin of the
  app. The owner added the domain and `www.inventyo.com` to the Vercel project
  and set the redirect between them in the Vercel dashboard.
- **DR2 — `APP_URL`.** `APP_URL` in the Vercel production environment is
  `https://inventyo.com`. The code still prefers the request origin over
  `APP_URL`; `APP_URL` remains the fallback and the base for label, admin, join
  and settings links.
- **DR3 — Supabase Auth.** The Supabase Auth Site URL and redirect allowlist use
  `https://inventyo.com` (the owner made those dashboard changes).
- **DR4 — `inventyo.vercel.app`.** The free alias stays attached to the project
  until the owner removes it. It is not the configured origin.

## Not recorded here

- The exact DNS records and registrar: the owner set them. Vercel shows the
  A/CNAME values for the project and issues the certificate once DNS verifies.
- No sign-in, sign-up or confirmation-email walk on the new domain is recorded in
  this repository. The owner reported that `https://inventyo.com` works.

## Consequences

- Any link or email origin that still names `https://inventyo.vercel.app` is
  stale and must use `https://inventyo.com`.
- A public launch is still a separate approval under decision 0008.
- The hosted-origin notes in `0008-gate-d-approval.md` are updated to match.

## Amendment: `www` address not connected, 2027-01-01

- **Finding.** On 2026-12-31 and again on 2027-01-01, `https://www.inventyo.com/`
  returned `302 → https://inventyo-com.l.ink` from `openresty`, not a redirect to
  `https://inventyo.com`. The owner confirmed there is no separate `www` record; a
  wildcard `*.inventyo.com` CNAME points to `uixie.porkbun.com` (Porkbun parking),
  so `www` (and every other subdomain) never points at Vercel. On 2027-01-01 a random
  subdomain, `random-test-xyz.inventyo.com`, also resolved to `uixie.porkbun.com`
  with the same `302`.
  The apex is correct: Vercel IP `216.198.79.1`, Let’s Encrypt certificate valid
  2026-12-29 to 2027-03-29, `http://inventyo.com/` returns 308 to HTTPS.
- **Required record.** `www` CNAME to `cname.vercel-dns.com` (or the value Vercel
  shows), and `www.inventyo.com` listed in the Vercel project as a redirect
  (308) to `inventyo.com`. The owner applies this in Porkbun and Vercel.
- **Status.** Open until the owner changes DNS and the recheck passes.
