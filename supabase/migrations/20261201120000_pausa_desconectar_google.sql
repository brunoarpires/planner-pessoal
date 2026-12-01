-- Pausa o cron/sync enquanto a pessoa desconecta, e impede reconectar sozinho
-- depois de um desconectar explícito (salvar_google_token só volta a gravar o
-- token se ela clicar em Conectar, com p_forcar).

alter table public.google_tokens add column if not exists desconectando boolean not null default false;

create table if not exists public.google_agenda_recusar (
  user_id uuid primary key references auth.users(id) on delete cascade,
  recusado_em timestamptz not null default now()
);
alter table public.google_agenda_recusar enable row level security;

drop function if exists public.salvar_google_token(text);
drop function if exists public.status_google();

create or replace function public.salvar_google_token(p_refresh text, p_forcar boolean default false, p_so_limpar boolean default false) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(p_refresh, '') = '' then return; end if;
  if not coalesce(p_forcar, false) and exists (select 1 from public.google_agenda_recusar where user_id = auth.uid()) then
    return;
  end if;
  if coalesce(p_forcar, false) then
    delete from public.google_agenda_recusar where user_id = auth.uid();
  end if;
  insert into public.google_tokens (user_id, refresh_token, desconectando)
    values (auth.uid(), p_refresh, coalesce(p_so_limpar, false))
    on conflict (user_id) do update set
      refresh_token = excluded.refresh_token,
      conectado_em = now(),
      erro = null,
      desconectando = excluded.desconectando;
  if not coalesce(p_so_limpar, false) then
    update public.atividades set google_sync_pendente = true where user_id = auth.uid() and data >= current_date - 1;
  end if;
end $$;

create or replace function public.status_google() returns table (conectado boolean, conectado_em timestamptz, ultimo_sync timestamptz, erro text, desconectando boolean)
  language sql stable security definer set search_path = public as $$
  select true, t.conectado_em, t.ultimo_sync, t.erro, t.desconectando from public.google_tokens t where t.user_id = auth.uid()
  union all select false, null, null, null, false where not exists (select 1 from public.google_tokens where user_id = auth.uid())
$$;

create or replace function public.desconectar_google() returns void
  language sql security definer set search_path = public as $$
  insert into public.google_agenda_recusar (user_id) values (auth.uid()) on conflict (user_id) do update set recusado_em = now();
  delete from public.google_tokens where user_id = auth.uid();
  delete from public.eventos_google where user_id = auth.uid();
$$;

create or replace function public.retomar_sync_google() returns void
  language sql security definer set search_path = public as $$
  update public.google_tokens set desconectando = false where user_id = auth.uid();
$$;

revoke execute on function public.salvar_google_token(text, boolean, boolean), public.status_google, public.desconectar_google, public.retomar_sync_google from public, anon;
grant execute on function public.salvar_google_token(text, boolean, boolean), public.status_google, public.desconectar_google, public.retomar_sync_google to authenticated;
