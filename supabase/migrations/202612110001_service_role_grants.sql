-- The server-only Supabase secret key maps to service_role.
-- Tables created by the initial migration need explicit SQL privileges in addition to RLS bypass.
-- Keep these grants limited to service_role; browser roles remain denied direct writes.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
