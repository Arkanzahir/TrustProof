# Implementation log

Updated 10 December 2026 (WIB). This log records actual local work; it is not a security audit or deployment claim.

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

- Auth scaffold: Supabase SSR browser/server clients, proxy refresh, email/password login/register, callback, key onboarding, challenge and atomic key-registration routes compile and build. The live project credentials are incomplete, so none of these cloud routes have been exercised against Supabase.

## Supabase schema work
- Added initial Postgres migration, participant read policies, direct-write revocation, and atomic key-registration RPC. It has not been applied to the newly created project because API/DB credentials are not configured. See docs/SUPABASE_SETUP.md.

## Outstanding release blockers
- Supabase project exists and URL is configured locally; Publishable and service-role keys are still missing. Auth and key registration cannot connect, and shared Postgres agreement persistence is not implemented.
- Key registration challenge routes and one atomic registration RPC are drafted but not run; agreement challenge-response, state transactions and invitations are not implemented. The RLS migration is not applied or tested.
- Fingerprint out-of-band comparison is described but local demo does not enforce an external trust channel.
- The inspector and exported proof operate locally; proof records live in localStorage and are not synced or access-controlled.
- Recovery, key revocation history, deletion/retention jobs, deployment and demo rehearsal are not implemented.
- Current demo is suitable for a local academic walkthrough with synthetic identities; do not use for real agreements or claim production/security readiness.

See PRD acceptance criteria and TEST_PLAN for the full remaining work. Keep README status synchronized with actual evidence.
