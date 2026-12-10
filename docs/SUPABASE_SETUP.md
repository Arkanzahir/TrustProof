# Supabase setup status

The repository now contains an initial database migration at `supabase/migrations/202612100001_initial.sql`. It has **not** been applied or verified against a live Supabase project. No project URL, anon key, service role key, database password, Auth configuration or deployment credentials are available in this workspace.

## Schema safeguards in the migration
- Profiles, public key sets, agreement metadata, immutable version rows, signatures and minimal audit receipts.
- RLS enabled on every application table.
- Participant-only reads for agreement content and signatures.
- Direct browser writes revoked for protocol tables.
- Invitations and one-time challenges are server-only.
- Signature length and public key identifiers are constrained.

These controls do not make the app cloud-backed yet. Next.js auth clients, challenge routes, transactional server mutations, invitation delivery, key registry lookup, cloud sync and browser-to-project integration remain to be implemented. The local demo still stores its key in IndexedDB and proof in localStorage.

## When a project is available
1. In Supabase, create a separate academic project. Turn on email/password Auth and configure the local/deployed callback URLs.
2. Use the project URL and public anon/publishable key as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Those values are public configuration, not private secrets.
3. Keep the service-role key server-only in a secret store; never put it in `NEXT_PUBLIC_*`, source files, screenshots or chat.
4. Apply the migration to a **new empty project** only after reviewing the SQL. It creates enums, tables, a trigger, grants and policies.
5. Verify policies with anon, user A, user B and outsider C directly against the Data API before enabling cloud UI.
6. Only then implement/enable session-gated routes and server writes. Keep local demo mode labeled separately until every cloud path is tested.

Do not apply this migration over an existing schema without a separate migration review. Do not claim that RLS or Auth works merely because the SQL file exists.
