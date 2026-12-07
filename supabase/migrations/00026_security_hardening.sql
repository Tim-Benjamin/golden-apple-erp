-- ============================================
-- SECURITY HARDENING (production-safe)
--
-- 1. Self-signup can no longer choose a role. New staff rows take their role
--    only from app_metadata (settable by the service role / admin API alone),
--    never from user_metadata (which anyone can set at sign-up). Accounts
--    created any other way get an INACTIVE row with no effective access until
--    a Super Admin activates them.
-- 2. Only a Super Admin can change anyone's role, and only a Super Admin can
--    modify a Super Admin's row. The last active Super Admin can't be demoted
--    or deactivated (prevents lock-out).
-- 4. Deactivated staff lose all database access: current_user_role() returns
--    NULL for them, and a RESTRICTIVE policy on every RLS table (plus the staff
--    storage buckets) requires an active staff record.
--
-- Existing accounts and data are not modified by this migration.
-- NOTE for future migrations: any NEW table with RLS must also get the
-- "active_staff_only" restrictive policy (copy the block in section 4).
-- ============================================

-- ---------- 0. PRE-FLIGHT: refuse to run if it would lock everyone out ----------
do $$
begin
  if not exists (
    select 1 from public.staff where role = 'super_admin' and is_active is not false
  ) then
    raise exception 'Aborting: no active super_admin exists. Activate one before applying this migration.';
  end if;
end $$;

-- ---------- 4a. Helpers: role + active check ----------
create or replace function public.current_user_role()
returns public.user_role
language sql stable security definer
set search_path = public, pg_temp
as $$
  select role from public.staff
  where id = auth.uid() and is_active is not false;
$$;

create or replace function public.is_active_staff()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.staff
    where id = auth.uid() and is_active is not false
  );
$$;

-- ---------- 1. New-user trigger: role from app_metadata only ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  meta_full_name text := new.raw_user_meta_data->>'full_name';
  app_role text := new.raw_app_meta_data->>'role';
  final_role public.user_role;
  final_active boolean := true;
begin
  begin
    final_role := app_role::public.user_role;
  exception when invalid_text_representation then
    final_role := null;
  end;

  -- No trusted role => not created by the admin function (e.g. public sign-up
  -- or the Supabase dashboard). Give the lowest-impact placeholder role and
  -- leave the account inactive so it has no access until a Super Admin acts.
  if final_role is null then
    final_role := 'front_desk';
    final_active := false;
  end if;

  insert into public.staff (id, full_name, email, role, is_active)
  values (
    new.id,
    coalesce(meta_full_name, split_part(new.email, '@', 1)),
    new.email,
    final_role,
    final_active
  )
  on conflict (id) do nothing;

  return new;
end;
$$;
-- (Trigger on_auth_user_created already points at this function; no change needed.)

-- ---------- 2. Guard privileged staff columns ----------
create or replace function public.guard_staff_changes()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  actor_role public.user_role;
begin
  -- Never allow removing the last active Super Admin, whoever is acting.
  if tg_op = 'UPDATE'
     and old.role = 'super_admin' and old.is_active is not false
     and (new.role <> 'super_admin' or new.is_active is false)
     and not exists (
       select 1 from public.staff
       where role = 'super_admin' and is_active is not false and id <> old.id
     ) then
    raise exception 'Cannot demote or deactivate the last active Super Admin.';
  end if;

  -- No end-user JWT => service role, auth trigger, or SQL editor: trusted.
  if auth.uid() is null then
    return new;
  end if;

  actor_role := public.current_user_role();
  if actor_role = 'super_admin' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    raise exception 'Only a Super Admin can create staff records.';
  end if;

  if old.role = 'super_admin' then
    raise exception 'Only a Super Admin can modify a Super Admin account.';
  end if;

  if new.role is distinct from old.role then
    raise exception 'Only a Super Admin can change staff roles.';
  end if;

  if new.id is distinct from old.id or new.staff_code is distinct from old.staff_code then
    raise exception 'Staff ID and employee code cannot be changed.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_staff_changes on public.staff;
create trigger trg_guard_staff_changes
  before insert or update on public.staff
  for each row execute function public.guard_staff_changes();

-- ---------- 4b. Restrictive "active staff only" policy on every RLS table ----------
do $$
declare
  t record;
begin
  for t in
    select tablename from pg_tables
    where schemaname = 'public' and rowsecurity = true and tablename <> 'staff'
  loop
    execute format('drop policy if exists active_staff_only on public.%I', t.tablename);
    execute format(
      'create policy active_staff_only on public.%I as restrictive for all to authenticated '
      'using ((select public.is_active_staff())) with check ((select public.is_active_staff()))',
      t.tablename
    );
  end loop;
end $$;

-- Staff table: a deactivated user may still read their OWN row, so the app
-- can tell them their account is deactivated instead of showing a broken page.
drop policy if exists active_staff_only on public.staff;
create policy active_staff_only on public.staff
  as restrictive for all to authenticated
  using ((select public.is_active_staff()) or id = auth.uid())
  with check ((select public.is_active_staff()));

-- Storage: deactivated staff can't read/write staff documents or avatars.
drop policy if exists staff_buckets_active_staff_only on storage.objects;
create policy staff_buckets_active_staff_only on storage.objects
  as restrictive for all to authenticated
  using (bucket_id not in ('staff-documents', 'staff-avatars') or (select public.is_active_staff()))
  with check (bucket_id not in ('staff-documents', 'staff-avatars') or (select public.is_active_staff()));
