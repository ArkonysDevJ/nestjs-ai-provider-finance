-- supabase/tests/database/000-setup-tests-hooks.sql
-- [F-ID: SQL-TEST-SETUP-01]
-- @project nestjs-ai-provider-finance (portfolio)
-- @version 2.0.0
-- @changelog 2.0.0 — The three helpers that the tests use are defined here.
--   Before, this file downloaded a package manager from an external service, in
--   whatever version was the latest, and ran it to install a package of helpers:
--   the tests executed SQL that nobody had reviewed, and failed if the service
--   did not answer. The names and the behavior that the tests rely on are the
--   same, so no other test file changes.
-- @changelog 1.0.0 — Pre-test hook. Installs pgTAP plus the community
--   Basejump test helpers (tests.create_supabase_user,
--   tests.authenticate_as, etc.) used by every test file in this
--   directory. Files run in alphabetical order (`supabase test db`),
--   which is why this one is prefixed 000 — it must run first.
--
-- For the local stack only: it leaves a schema `tests` whose functions create
-- users and read auth.users. Never run it against a hosted database.

create extension if not exists pgtap with schema extensions;

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

-- Creates a user of Auth, found later by `identifier`.
create or replace function tests.create_supabase_user(identifier text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at
  )
  values (
    new_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    new_id || '@test.local',
    jsonb_build_object('test_identifier', identifier),
    now(),
    now()
  );
  return new_id;
end;
$$;

-- The id of a user created above. An unknown identifier is an error: a null id
-- would make a test of isolation pass for the wrong reason.
create or replace function tests.get_supabase_uid(identifier text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  found_id uuid;
begin
  select id into found_id
  from auth.users
  where raw_user_meta_data ->> 'test_identifier' = identifier;
  if found_id is null then
    raise exception 'User with identifier % not found', identifier;
  end if;
  return found_id;
end;
$$;

-- Acts as that user until the end of the transaction, the way the REST layer
-- does: the role and the claims of the token. It must not be SECURITY DEFINER,
-- which cannot change the role.
create or replace function tests.authenticate_as(identifier text)
returns void
language plpgsql
as $$
declare
  user_id uuid := tests.get_supabase_uid(identifier);
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', user_id, 'role', 'authenticated')::text,
    true
  );
  perform set_config('role', 'authenticated', true);
end;
$$;

revoke execute on all functions in schema tests from public;
grant execute on function tests.get_supabase_uid(text) to anon, authenticated;
grant execute on function tests.authenticate_as(text) to anon, authenticated;

-- The other files rely on these helpers, so they are tested first.
begin;
select plan(6);

select tests.create_supabase_user('helper_a');
select tests.create_supabase_user('helper_b');

select isnt(
  tests.get_supabase_uid('helper_a'),
  tests.get_supabase_uid('helper_b'),
  'each identifier is a different user'
);
select throws_ok(
  $$ select tests.get_supabase_uid('nobody') $$,
  'P0001',
  'User with identifier nobody not found',
  'an unknown identifier is an error'
);

select tests.authenticate_as('helper_a');
select is(current_user::text, 'authenticated', 'the role is the one of a signed-in user');
select is(auth.uid(), tests.get_supabase_uid('helper_a'), 'auth.uid() is the first user');

select tests.authenticate_as('helper_b');
select is(auth.uid(), tests.get_supabase_uid('helper_b'), 'auth.uid() changes with the user');
select throws_ok(
  $$ select tests.create_supabase_user('helper_c') $$,
  '42501',
  null,
  'a signed-in user cannot create users'
);

select * from finish();
rollback;
