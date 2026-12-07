-- Restrict authenticated access to the designated coaching admin.
grant select, insert on public.coaching_entries to authenticated;

drop policy if exists "Admin can read coaching entries" on public.coaching_entries;
create policy "Admin can read coaching entries"
  on public.coaching_entries
  for select to authenticated
  using ((select auth.uid()) = '610ff81f-7f23-4230-b9e1-834fd2162c35'::uuid);

drop policy if exists "Admin can submit coaching entries" on public.coaching_entries;
create policy "Admin can submit coaching entries"
  on public.coaching_entries
  for insert to authenticated
  with check ((select auth.uid()) = '610ff81f-7f23-4230-b9e1-834fd2162c35'::uuid);
