# 0030 Mailtrap for Auth email and branded email templates

- **Date:** 2026-12-30
- **Status:** Accepted and implemented (hosted Auth config updated; template files
  in `supabase/templates/`).
- **Amends:** `docs/decisions/0008-gate-d-approval.md` (DD6 email delivery),
  `docs/decisions/0014-admin-confirmation.md`,
  `docs/decisions/0019-invite-by-link.md`,
  `docs/decisions/0020-invite-email-lock.md`,
  `docs/decisions/0027-demo-accounts.md` (built-in-mailer limits).
- **Resolves:** open decision D2 (custom SMTP for Supabase Auth email).
- **Relates to:** `supabase/config.jsonc` (`auth.email.template`),
  `supabase/templates/*.html`, `src/lib/signup.ts` (`registerErrorMessage`),
  `tests/unit/register-input.test.ts`.

## Context

Until now Supabase's built-in mailer sent Auth email: two messages an hour for the
whole project, and only to the organisation's own team addresses. The owner has
verified `inventyo.com` in Mailtrap and configured Mailtrap as the custom SMTP
provider in the hosted Supabase project. The first real signup on
`https://inventyo.com` then received a confirmation email. That email was still
the default Supabase template.

## Decisions

- **DR1 — Provider is Mailtrap.** Hosted Auth sends through Mailtrap live SMTP
  (`live.smtp.mailtrap.io`, port 587, SMTP user `api`), with sender
  `Inventyo Admin <no-reply@inventyo.com>` on the verified domain `inventyo.com`.
  The SMTP password and the owner's Mailtrap login stay in the hosted dashboards,
  not in this repository and not in `.env.local`.
- **DR2 — Hosted email limit is 30 an hour.** The owner set the hosted email rate
  limit to 30 per hour. Local development still uses Mailpit (`local_smtp`) and
  the local SMTP block stays commented out. Local `enable_confirmations` stays
  off.
- **DR3 — Six branded templates, same files local and hosted.** The six Auth
  templates use the inventyo look: Restock mark and wordmark, accent button,
  role-token colours, table layout with inline styles and a plain-text fallback
  link. The hosted project was updated through the Supabase Management API
  (`PATCH /v1/projects/ylfxdjqmcivgcgodmrsm/config/auth`) and the content was
  read back and matched. `supabase/config.jsonc` points at the same files under
  `supabase/templates/`:

  | Template         | File                    | Subject                                           |
  | ---------------- | ----------------------- | ------------------------------------------------- |
  | confirmation     | `confirmation.html`     | Confirm your email address for inventyo           |
  | invite           | `invite.html`           | You are invited to join inventyo                  |
  | recovery         | `recovery.html`         | Reset your inventyo password                      |
  | email_change     | `email-change.html`     | Confirm your new email address for inventyo       |
  | magic_link       | `magic-link.html`       | Your inventyo sign-in link                        |
  | reauthentication | `reauthentication.html` | `{{ .Token }}` is your inventyo verification code |

  The logo image in each template is `https://inventyo.com/icons/icon-192.png`.

- **DR4 — Hosted templates are updated by hand or API.** There is no committed
  sync script. The Supabase CLI `config push` now pushes template content, but a
  full push would also push unrelated Auth settings, so the hosted project is
  changed with the Management API or the dashboard template editor. A token for
  that API lives in `.env.local` only (`SUPABASE_ACCESS_TOKEN`) and is never
  committed or pasted in chat.
- **DR5 — Invite email stays unsent.** Decision 0019 is unchanged: the app still
  mints an invite link for the owner to send. Custom SMTP makes emailed invites
  possible, but it is a separate feature and is not built.
- **DR6 — Registration error copy matches the new mailer.** `registerErrorMessage`
  no longer talks about a built-in mailer with two emails an hour or a
  team-only allow list. The hourly message now says the allowance is spent; the
  unauthorized-address message asks the applicant to check the spelling or ask
  for a manual account.

## Verification

- Hosted Auth config read with the Management API: `200`, SMTP host
  `live.smtp.mailtrap.io`, port `587`, sender `Inventyo Admin`
  `<no-reply@inventyo.com>`, `site_url` `https://inventyo.com/`, email rate limit
  `30`, confirmation on.
- A no-op `PATCH` of the confirmation subject returned `200`.
- The six subjects and contents were written with `PATCH`, then read back with
  `GET` and compared byte for byte: all six match.
- One real signup confirmation was delivered through Mailtrap to a Gmail
  plus-address on 2026-12-30; the owner reported that sign-up worked on the live
  site. That message used the old default template, not these branded ones.
- The branded confirmation email was delivered and worked cross-browser on the
  live site on 2026-12-30 (second test account,
  `codemen.salman+tplcheck2@gmail.com`). The signup was made on
  `https://inventyo.com/register`, the email was opened in the owner's own
  browser from a different browser tab, and the token-hash link confirmed the
  address and wrote the `signup_requests` row in the same second. The browser
  landed on `/awaiting-approval` showing "Waiting for approval"; signing in
  afterwards showed the same page.
- A later open of the same single-use link was refused and landed on
  `/sign-in?reason=link-expired`, where the expired-link notice showed. That
  confirms DR9 is live.
- Not verified: the layout of the branded emails in Outlook and on phones.
  Recovery, invite, email change, magic link and reauthentication messages have
  not been sent in a test. The password-reset UI is still not built.

## Consequences

- D2 is closed: the two-an-hour project cap and team-only delivery no longer
  apply.
- The invite panel and the admin-confirmation notes that relied on the built-in
  mailer limits are historical. The features that grew from them (invite links,
  demo token links, manual confirmation) remain as built.
- Changing a template means changing the file in `supabase/templates/` and
  pushing the same content to the hosted project; the two can drift until a
  sync script exists.

## Amendment: token-hash links, 2026-12-30

The first live test of the branded templates found a cross-browser bug. The first
version of the templates used `{{ .ConfirmationURL }}`, Supabase's PKCE link. That
link only exchanges for a session in the browser that registered. When the email
was opened in another browser, the address became confirmed, the exchange failed,
and no `signup_requests` row was written. The applicant then saw "This account is
not part of a business" with no explanation.

Fixes:

- **DR7 — Links use the token hash.** The five link templates point at
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=...` with the
  type for each flow (`signup`, `invite`, `recovery`, `email_change`,
  `magiclink`). `/auth/confirm` already accepted that shape (decision 0012 DR7);
  the server verifies the hash without a browser cookie, so the link works in any
  browser or phone. Hosted `site_url` was set to `https://inventyo.com` without a
  trailing slash so the joined path has no double slash.
- **DR8 — The awaiting screen repairs a missing request.** When a signed-in
  account has no `signup_requests` row, `/awaiting-approval` reads the auth user
  and files the request from the sign-up metadata through `ensureSignupRequest`.
  Accounts that did not come from the registration form have no such metadata and
  the call is a no-op.
- **DR9 — The expired-link notice shows.** `/sign-in?reason=link-expired` now
  shows "That link has expired or was already used" above the form.

The old `tplcheck` test account (confirmed, no request row) was deleted from
`auth.users` after the fix.
