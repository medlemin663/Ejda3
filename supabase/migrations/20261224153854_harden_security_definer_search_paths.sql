-- Exported verbatim from the live database (supabase_migrations.schema_migrations)
-- on 2026-12-26. Applied to production before it existed in the repository;
-- recorded here for reproducibility only. Do NOT re-apply without review.

begin;

do $$
declare
  fn record;
  identity_args text;
begin
  for fn in
    select p.oid, n.nspname, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef = true
  loop
    identity_args := pg_get_function_identity_arguments(fn.oid);
    execute format('alter function %I.%I(%s) set search_path = public, pg_temp', fn.nspname, fn.proname, identity_args);
    execute format('revoke execute on function %I.%I(%s) from public, anon', fn.nspname, fn.proname, identity_args);
  end loop;
end
$$;

commit;
