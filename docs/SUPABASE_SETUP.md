# Supabase setup status

The project `siajwnwqbraxadwkjnrs` exists on the Free plan (region Mumbai). Its URL and both keys are present in ignored local `.env.local`; key values were never printed. The user ran the initial migration and the server-role grants. Live checks returned HTTP 200 for all eight application tables using the server-only key. The registration RPC exists and safely rejected a null challenge. No signed-in user has yet exercised Auth or key registration end to end.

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
3. `SUPABASE_SERVICE_ROLE_KEY` contains the project's server-only Secret API key (`sb_secret_...`). Never put it in `NEXT_PUBLIC_*`, source files, screenshots or chat. `.env.local` is ignored by Git.
4. The initial migration and server-role grant migration have been applied to the project. For a fresh project, apply [`supabase/migrations/202612100001_initial.sql`](../supabase/migrations/202612100001_initial.sql) first, then [`supabase/migrations/202612110001_service_role_grants.sql`](../supabase/migrations/202612110001_service_role_grants.sql), each once.
5. Restart `pnpm dev` after changing environment values. On a deployment, make the values available at build time and rebuild. Verify policies with anon, user A, user B and outsider C before enabling cloud agreement UI. Agreement/key operations remain local until authenticated key registration, server challenges and transactional writes are implemented and tested. Keep local demo mode labeled separately until every cloud path is tested.

Do not apply this migration over an existing schema without a separate migration review. Do not claim that RLS or Auth works merely because the SQL file exists.
