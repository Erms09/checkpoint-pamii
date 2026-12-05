-- The mobile app never accesses these tables directly. Only the authenticated
-- Express backend uses the service role, after validating the user's Supabase JWT.
-- Keep anon/authenticated without data privileges; RLS remains enabled as defense in depth.

grant usage on schema public to service_role;

grant select, insert, update, delete on table
  public.games,
  public.user_games,
  public.loans,
  public.follows
to service_role;

grant usage, select on all sequences in schema public to service_role;

-- Ensure future tables/sequences created by the postgres owner remain usable
-- by the backend without exposing them to anon or authenticated clients.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;

alter default privileges for role postgres in schema public
  grant usage, select on sequences to service_role;
