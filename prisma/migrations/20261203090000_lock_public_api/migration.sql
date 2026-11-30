-- Supabase offers the tables in "public" over its web API to anyone holding the publishable key, and
-- that key is part of the site's own pages. The app never reads tables that way: it connects as the
-- tables' owner (Prisma), which row level security does not limit. So row level security is turned on
-- with no policies, and the web API's roles lose their rights as well.
--
-- A migration that adds a table must also turn row level security on for it
-- (tests/rules/database-lock.test.js fails when one is missed).
DO $$
DECLARE
  t record;
  api_role text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  -- These roles exist on Supabase, not on the plain Postgres that the tests use.
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', api_role);
      -- Tables created from now on start without rights too.
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
