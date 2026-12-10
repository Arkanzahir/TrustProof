# Implementation log

Updated 11 December 2026 (WIB). This log records actual local and test-project work; it is not a security audit or deployment claim.

## Delivered locally
- Next.js App Router + TypeScript, Tailwind CSS 4, Inter and responsive white/teal interface.
- Agreement form, local device identities, ECDSA P-256 dual signatures and ECDH/HKDF/AES-GCM envelope.
- IndexedDB CryptoKey persistence, proof JSON export, strict local verifier and public cryptography inspector.
- Print representation label and clear local-demo / trust-boundary disclosures.

## Verified on this machine
- Runtime: Next.js 16.5.1, React 19.3.1, TypeScript 5.9.3, pnpm 11.25.0.
- Browser: Microsoft Edge (installed path C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe), headless Playwright 1.65.2.
- `pnpm exec tsc --noEmit`: pass.
- `pnpm lint`: pass.
- `pnpm build`: pass; static home/login/register plus server-rendered API/auth routes and partial-prerender onboarding route.
- `pnpm audit --prod`: no known vulnerabilities.
- `pnpm test:e2e`: pass on production build; two keys, owner/borrower review consent, encrypt/decrypt, ECDSA dual signatures, proof download+import, local verify, key persistence after reload, ciphertext tamper detection, private JWK field rejection, mobile 390px (dashboard and auth), configured/unconfigured auth state and unauthenticated key-registration rejection, no uncaught browser errors.

The smoke test uses a fresh ephemeral browser context and synthetic data. It tests both identities in one browser. It does not test cross-device users, hosted auth/database, server challenge replay, RLS, real invitation URLs, cloud persistence, Safari/Firefox, formal accessibility or a <=5 minute human demo.

- Consent flow: owner consent gates initial signing; borrower sees the fully decrypted agreement and verified payload hash, then must explicitly consent before the second signature. E2E confirms both buttons stay disabled until consent and the borrower signs only after review.

- Auth: Supabase SSR browser/server clients, proxy refresh, email/password login/register, callback, key onboarding, challenge and atomic key-registration routes compile and build. Local config values were never printed. Auth admin create/delete succeeded for a disposable synthetic account. Publishable health check returned HTTP 200. All three migrations are applied; eight app tables returned HTTP 200 through the server key; the registration RPC rejected invalid inputs.

- Cloud workspace: account code/profile, exact-code participant lookup with public JWK thumbprint validation, account dashboard and agreement list routes are implemented and exercised.
- Cloud two-account acceptance: synthetic owner and borrower used distinct browser contexts. Both logged in and registered signing/encryption keys through signed challenges; owner looked up borrower and created an encrypted agreement; owner froze/signed it; invitation token stayed in URL fragment; borrower consumed it while authenticated as the target account, decrypted and reviewed the text, pinned the owner's fingerprints and signed. Database state reached `completed`. Temporary accounts, challenges, and agreement rows were deleted after the run. Full anon/A/B/C RLS matrix, wrong-account/replay/expiry invitation tests, offline cloud-proof export, and formal security review remain pending.
- Direct RLS subset: with disposable A/B/C sessions and one synthetic row, A/B could read participant agreement/version rows, C and anon got no such rows, authenticated users could not read invitation/challenge tables or insert agreements, and the invitation-consume transaction RPC was not executable from an authenticated client. Fixtures and users were deleted. This was a targeted check, not the full policy/grant matrix or a substitute for review.
- UI preview: after each build, local server was restarted; home stylesheet returned HTTP 200 and `/invite` returned 200. Protected profile API returned the expected 401 without a signed-in session.

## Supabase schema work
- Added initial Postgres migration, participant read policies, direct-write revocation, atomic key-registration RPC, and transactional agreement/invitation RPC migration. User ran all migrations. Live checks confirmed all app tables are available to the server role and the real cloud flow reached completed. Direct browser-role RLS matrix remains pending. See docs/SUPABASE_SETUP.md.

## Outstanding release blockers
- Full direct RLS policy/grant matrix, wrong-account/replay/expiry invitation tests, and broader cross-device/device-loss testing still need testing.
- Key recovery/revocation lifecycle, cloud print view, deletion/retention jobs, deployment and <=5 minute demo rehearsal are not implemented.
- Fingerprint out-of-band comparison is described but local demo does not enforce an external trust channel.
- The inspector and exported proof operate locally; proof records live in localStorage and are not synced or access-controlled.
- Recovery, key revocation history, deletion/retention jobs, deployment and demo rehearsal are not implemented.
- Current demo is suitable for a local academic walkthrough with synthetic identities; do not use for real agreements or claim production/security readiness.

See PRD acceptance criteria and TEST_PLAN for the full remaining work. Keep README status synchronized with actual evidence.
