-- GC LIFE OS — armazenamento sincronizado
-- Uma tabela genérica guarda todos os módulos (cada registro do app é um documento JSON).
-- Isso permite criar módulos novos sem nova migração. RLS garante que cada usuário
-- só enxerga as próprias linhas. Não altera nenhuma tabela existente.

create table if not exists public.gc_records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection text not null,
  id text not null,
  data jsonb not null,
  deleted boolean not null default false,
  client_updated_at bigint not null,
  server_updated_at timestamptz not null default now(),
  primary key (user_id, collection, id)
);

create index if not exists gc_records_pull_idx on public.gc_records (user_id, server_updated_at);

alter table public.gc_records enable row level security;

drop policy if exists gc_records_select_own on public.gc_records;
drop policy if exists gc_records_insert_own on public.gc_records;
drop policy if exists gc_records_update_own on public.gc_records;
drop policy if exists gc_records_delete_own on public.gc_records;

create policy gc_records_select_own on public.gc_records
  for select to authenticated using ((select auth.uid()) = user_id);
create policy gc_records_insert_own on public.gc_records
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy gc_records_update_own on public.gc_records
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy gc_records_delete_own on public.gc_records
  for delete to authenticated using ((select auth.uid()) = user_id);

-- O servidor carimba a hora de cada gravação; o app usa esse carimbo para baixar só o que mudou.
create or replace function public.gc_records_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.server_updated_at := now();
  return new;
end;
$$;

drop trigger if exists gc_records_touch on public.gc_records;
create trigger gc_records_touch
  before insert or update on public.gc_records
  for each row execute function public.gc_records_touch();

revoke all on public.gc_records from anon;
grant select, insert, update, delete on public.gc_records to authenticated;
