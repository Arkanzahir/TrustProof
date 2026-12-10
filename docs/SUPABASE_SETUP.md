# Supabase setup status

The project `siajwnwqbraxadwkjnrs` exists on the Free plan (region Mumbai). Its URL and both keys are present in ignored local `.env.local`; key values were never printed. The initial schema, server-role grants, and agreement-transactions migration are applied. Server-only checks returned HTTP 200 for all eight application tables; transaction RPCs rejected invalid inputs. Synthetic account creation/deletion, Auth login, signed key registration, account lookup, encrypted invitation, borrower decrypt/review/sign, and `completed` state were exercised in two separate browser contexts. A targeted RLS check confirmed A/B participant reads, no agreement/version reads for C/anon, no invitation/challenge table reads or direct agreement inserts from authenticated roles, and no authenticated execute privilege on the invitation-consume RPC. Synthetic user/agreement rows were removed after each run. The complete policy/grant matrix and wrong-account/replay tests remain pending.

## Schema safeguards in the migration
- Profiles, public key sets, agreement metadata, immutable version rows, signatures and minimal audit receipts.
- RLS enabled on every application table.
- Participant-only reads for agreement content and signatures.
- Direct browser writes revoked for protocol tables.
- Invitations and one-time challenges are server-only.
- Signature length and public key identifiers are constrained.

The cloud flow has been exercised against this academic test project, but this is not a security audit. RLS isolation must still be checked directly as anonymous, A, B and outsider C. The local demo remains separate: keys in IndexedDB and proof in localStorage.

## Connect the existing project
1. In the existing project, turn on email/password Auth and configure `http://localhost:3000/auth/callback` plus the deployed callback URL.
2. The local `.env.local` already contains `NEXT_PUBLIC_SUPABASE_URL`. Set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project's Connect/API Keys panel; it is public configuration.
3. `SUPABASE_SERVICE_ROLE_KEY` contains the project's server-only Secret API key (`sb_secret_...`). Never put it in `NEXT_PUBLIC_*`, source files, screenshots or chat. `.env.local` is ignored by Git.
4. For a fresh project, run [`supabase/migrations/202612100001_initial.sql`](../supabase/migrations/202612100001_initial.sql), then [`supabase/migrations/202612110001_service_role_grants.sql`](../supabase/migrations/202612110001_service_role_grants.sql), each once. They are applied on the currently configured project.
5. Before cloud agreement operations, apply [`supabase/migrations/202612110002_agreement_transactions.sql`](../supabase/migrations/202612110002_agreement_transactions.sql) once. It adds only server-executable transactional freeze, borrower-sign and invitation-consume RPCs. It is applied on the currently configured project.
6. Restart `pnpm dev` after changing environment values. On a deployment, make the values available at build time and rebuild. Run the direct RLS matrix in [`TEST_PLAN.md`](TEST_PLAN.md) against a dedicated test project before relying on this app beyond the academic demo. Keep local demo mode labeled separately.

Do not apply this migration over an existing schema without a separate migration review. Do not claim that RLS or Auth works merely because the SQL file exists.
