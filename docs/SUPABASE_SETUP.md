# Supabase setup status

The repository contains an initial database migration at `supabase/migrations/202612100001_initial.sql` and cookie-based SSR client plus login/register/callback routes. They have **not** been connected to or verified against a live Supabase project. No project URL, publishable key, service role key, database password, Auth configuration or deployment credentials are available in this workspace.

## Schema safeguards in the migration
- Profiles, public key sets, agreement metadata, immutable version rows, signatures and minimal audit receipts.
- RLS enabled on every application table.
- Participant-only reads for agreement content and signatures.
- Direct browser writes revoked for protocol tables.
- Invitations and one-time challenges are server-only.
- Signature length and public key identifiers are constrained.

These controls do not make the app cloud-backed yet. Public-key challenge routes, transactional server mutations, invitation delivery, key registry lookup, cloud sync and browser-to-project integration remain to be implemented and tested. The local demo still stores its key in IndexedDB and proof in localStorage.

## When a project is available
1. Create a separate academic project on the Free plan and choose a nearby region. Turn on email/password Auth and configure `http://localhost:3000/auth/callback` plus the deployed callback URL.
2. Copy `.env.example` to `.env.local`; set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. These values are public configuration, not private secrets.
3. Keep the service-role key server-only in a secret store; never put it in `NEXT_PUBLIC_*`, source files, screenshots or chat.
4. Apply the migration to a **new empty project** only after reviewing the SQL. It creates enums, tables, a trigger, grants and policies.
5. Verify policies with anon, user A, user B and outsider C directly against the Data API before enabling cloud UI.
6. Set the environment before starting `pnpm dev`. On a deployment, make the values available at build time and rebuild. `/login` and `/register` then become active, but agreement/key operations remain local until authenticated key registration, server challenges, RLS reads and transactional writes are implemented and tested. Keep local demo mode labeled separately until every cloud path is tested.

Do not apply this migration over an existing schema without a separate migration review. Do not claim that RLS or Auth works merely because the SQL file exists.
