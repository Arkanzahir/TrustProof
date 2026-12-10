# Supabase setup status

The project `siajwnwqbraxadwkjnrs` exists on the Free plan and its status was Healthy in the provided dashboard screenshot (region Mumbai). Its URL is in the ignored local `.env.local`. The Publishable key and service-role key are not available in this workspace. The migration at `supabase/migrations/202612100001_initial.sql`, SSR Auth routes and key-registration endpoints have **not** been connected to or verified against that live project.

## Schema safeguards in the migration
- Profiles, public key sets, agreement metadata, immutable version rows, signatures and minimal audit receipts.
- RLS enabled on every application table.
- Participant-only reads for agreement content and signatures.
- Direct browser writes revoked for protocol tables.
- Invitations and one-time challenges are server-only.
- Signature length and public key identifiers are constrained.

These controls do not make the app cloud-backed yet. Key-registration challenge endpoints and an atomic registration RPC are drafted but not live-tested. Agreement challenge-response, transactional agreement mutations, invitation delivery, participant lookup, cloud sync and browser-to-project integration remain to be implemented and tested. The local demo still stores its key in IndexedDB and proof in localStorage.

## Connect the existing project
1. In the existing project, turn on email/password Auth and configure `http://localhost:3000/auth/callback` plus the deployed callback URL.
2. The local `.env.local` already contains `NEXT_PUBLIC_SUPABASE_URL`. Set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project's Connect/API Keys panel; it is public configuration.
3. Set `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` from the project's secret API key. This key is server-only; never put it in `NEXT_PUBLIC_*`, source files, screenshots or chat. `.env.local` is ignored by Git.
4. Apply the migration to a **new empty project** only after reviewing the SQL. It creates enums, tables, a trigger, grants and policies.
5. Verify policies with anon, user A, user B and outsider C directly against the Data API before enabling cloud UI.
6. Set the environment before starting `pnpm dev`. On a deployment, make the values available at build time and rebuild. `/login` and `/register` then become active, but agreement/key operations remain local until authenticated key registration, server challenges, RLS reads and transactional writes are implemented and tested. Keep local demo mode labeled separately until every cloud path is tested.

Do not apply this migration over an existing schema without a separate migration review. Do not claim that RLS or Auth works merely because the SQL file exists.
