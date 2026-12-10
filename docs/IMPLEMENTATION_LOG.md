# Implementation log

Updated 11 December 2026 (WIB). This log records actual local work; it is not a security audit or deployment claim.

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
- `pnpm test:e2e`: pass on production build; two keys, owner/borrower review consent, encrypt/decrypt, ECDSA dual signatures, proof download+import, local verify, key persistence after reload, ciphertext tamper detection, private JWK field rejection, mobile 390px (dashboard and auth), missing-configuration fail-closed response, no uncaught browser errors.

The smoke test uses a fresh ephemeral browser context and synthetic data. It tests both identities in one browser. It does not test cross-device users, hosted auth/database, server challenge replay, RLS, real invitation URLs, cloud persistence, Safari/Firefox, formal accessibility or a <=5 minute human demo.

- Consent flow: owner consent gates initial signing; borrower sees the fully decrypted agreement and verified payload hash, then must explicitly consent before the second signature. E2E confirms both buttons stay disabled until consent and the borrower signs only after review.

- Auth scaffold: Supabase SSR browser/server clients, proxy refresh, email/password login/register, callback, key onboarding, challenge and atomic key-registration routes compile and build. Local configuration now has project URL, Publishable key and server Secret key. Publishable key health check returned HTTP 200; the server key was accepted by the Data API (HTTP 404 because the migration has not yet created `profiles`). No key value was printed. User Auth and key registration have not yet been exercised end to end.

## Supabase schema work
- Added initial Postgres migration, participant read policies, direct-write revocation, and atomic key-registration RPC. User confirmed initial migration ran; the RPC was detected and rejected a null challenge as expected. Live Data API checks exposed missing service-role SQL grants, so a follow-up grant migration is prepared but not yet applied. See docs/SUPABASE_SETUP.md.

## Outstanding release blockers
- Supabase URL and keys are configured locally and the API keys respond; Auth schema and tables are not initialized until the migration is run. Shared Postgres agreement persistence is not implemented.
- Key registration challenge routes and one atomic registration RPC are drafted but not run; agreement challenge-response, state transactions and invitations are not implemented. The RLS migration is not applied or tested.
- Fingerprint out-of-band comparison is described but local demo does not enforce an external trust channel.
- The inspector and exported proof operate locally; proof records live in localStorage and are not synced or access-controlled.
- Recovery, key revocation history, deletion/retention jobs, deployment and demo rehearsal are not implemented.
- Current demo is suitable for a local academic walkthrough with synthetic identities; do not use for real agreements or claim production/security readiness.

See PRD acceptance criteria and TEST_PLAN for the full remaining work. Keep README status synchronized with actual evidence.
