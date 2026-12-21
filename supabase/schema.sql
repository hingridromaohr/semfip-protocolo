-- Protocolo de Processos · SEMFIP
-- Cole tudo no Supabase: SQL Editor > New query > Run.
-- Cada usuário só vê e altera os próprios registros.

create table if not exists public.protocolo_pessoas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  cargo text,
  criado_em timestamptz not null default now()
);

create table if not exists public.protocolo_processos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  numero text not null,
  data_entrada date,
  interessado text,
  assunto text,
  origem text,
  tipo text,
  obs text,
  responsavel_id uuid references public.protocolo_pessoas on delete set null,
  data_distribuicao date,
  status text not null default 'aguardando'
    check (status in ('aguardando', 'andamento', 'saiu')),
  data_saida date,
  destino_saida text,
  fotos text[] not null default '{}',
  historico jsonb not null default '[]',
  criado_em timestamptz not null default now()
);

create index if not exists protocolo_processos_dono_idx
  on public.protocolo_processos (dono, criado_em desc);

alter table public.protocolo_pessoas enable row level security;
alter table public.protocolo_processos enable row level security;

drop policy if exists "pessoas do dono" on public.protocolo_pessoas;
create policy "pessoas do dono" on public.protocolo_pessoas
  for all to authenticated
  using (dono = auth.uid()) with check (dono = auth.uid());

drop policy if exists "processos do dono" on public.protocolo_processos;
create policy "processos do dono" on public.protocolo_processos
  for all to authenticated
  using (dono = auth.uid()) with check (dono = auth.uid());

-- Fotos dos processos (bucket privado; cada usuário na própria pasta)
insert into storage.buckets (id, name, public)
values ('protocolo-fotos', 'protocolo-fotos', false)
on conflict (id) do nothing;

drop policy if exists "fotos do dono - ler" on storage.objects;
create policy "fotos do dono - ler" on storage.objects
  for select to authenticated
  using (bucket_id = 'protocolo-fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "fotos do dono - enviar" on storage.objects;
create policy "fotos do dono - enviar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'protocolo-fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "fotos do dono - apagar" on storage.objects;
create policy "fotos do dono - apagar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'protocolo-fotos' and (storage.foldername(name))[1] = auth.uid()::text);
