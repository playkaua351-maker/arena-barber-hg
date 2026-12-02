-- =====================================================================
-- ARENA BARBER HG — Painel dos barbeiros + notificações Web Push
-- Rode DEPOIS da 001. Requer as extensões pg_net (Database > Extensions).
-- =====================================================================

create extension if not exists pg_net with schema extensions;

-- Schema privado (não exposto pela API) para a configuração do webhook
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Vínculo: qual usuário do Supabase Auth é qual barbeiro
-- ---------------------------------------------------------------------
create table if not exists public.barbeiro_usuarios (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  barbeiro_id uuid not null references public.barbeiros(id) on delete cascade
);
alter table public.barbeiro_usuarios enable row level security;

drop policy if exists barbeiro_usuarios_le_proprio on public.barbeiro_usuarios;
create policy barbeiro_usuarios_le_proprio on public.barbeiro_usuarios
  for select to authenticated using (user_id = auth.uid());

drop policy if exists barbeiro_usuarios_admin on public.barbeiro_usuarios;
create policy barbeiro_usuarios_admin on public.barbeiro_usuarios
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.meu_barbeiro_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select barbeiro_id from public.barbeiro_usuarios where user_id = auth.uid() limit 1;
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.meu_barbeiro_id() is not null;
$$;

revoke all on function public.meu_barbeiro_id() from public;
revoke all on function public.is_staff() from public;
grant execute on function public.meu_barbeiro_id() to authenticated;
grant execute on function public.is_staff() to authenticated;

-- ---------------------------------------------------------------------
-- RLS: cada barbeiro enxerga/gerencia SOMENTE a própria agenda
-- ---------------------------------------------------------------------
drop policy if exists agendamentos_barbeiro_le on public.agendamentos;
create policy agendamentos_barbeiro_le on public.agendamentos
  for select to authenticated
  using (barbeiro_id = public.meu_barbeiro_id());

drop policy if exists agendamentos_barbeiro_atualiza on public.agendamentos;
create policy agendamentos_barbeiro_atualiza on public.agendamentos
  for update to authenticated
  using (barbeiro_id = public.meu_barbeiro_id())
  with check (barbeiro_id = public.meu_barbeiro_id());

drop policy if exists disponibilidade_barbeiro on public.disponibilidade;
create policy disponibilidade_barbeiro on public.disponibilidade
  for all to authenticated
  using (barbeiro_id = public.meu_barbeiro_id())
  with check (barbeiro_id = public.meu_barbeiro_id());

-- No painel só se altera o STATUS de um agendamento (nome, horário etc. não mudam)
revoke update on public.agendamentos from authenticated;
grant update (status) on public.agendamentos to authenticated;

-- ---------------------------------------------------------------------
-- Assinaturas Web Push (sem acesso direto: só via RPC e service role)
-- barbeiro_id NULL = administrador (recebe aviso de todos os barbeiros)
-- ---------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  barbeiro_id uuid references public.barbeiros(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  criado_em   timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

create or replace function public.salvar_push(
  p_endpoint text,
  p_p256dh   text,
  p_auth     text,
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Acesso negado.';
  end if;
  if coalesce(p_endpoint, '') = '' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'Assinatura inválida.';
  end if;

  insert into public.push_subscriptions (user_id, barbeiro_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), public.meu_barbeiro_id(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id     = excluded.user_id,
        barbeiro_id = excluded.barbeiro_id,
        p256dh      = excluded.p256dh,
        auth        = excluded.auth,
        user_agent  = excluded.user_agent;
end;
$$;

create or replace function public.remover_push(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Acesso negado.';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
end;
$$;

revoke all on function public.salvar_push(text, text, text, text) from public;
revoke all on function public.remover_push(text) from public;
grant execute on function public.salvar_push(text, text, text, text) to authenticated;
grant execute on function public.remover_push(text) to authenticated;

-- ---------------------------------------------------------------------
-- Gatilho: novo agendamento -> chama a Edge Function que envia o push
-- ---------------------------------------------------------------------
create table if not exists private.push_config (
  id     integer primary key default 1 check (id = 1),
  url    text not null,
  secret text not null
);

create or replace function private.notificar_agendamento()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_url    text;
  v_secret text;
  v_serv   text;
  v_barb   text;
begin
  select c.url, c.secret into v_url, v_secret from private.push_config c where c.id = 1;
  if v_url is null then
    return new; -- push ainda não configurado: não atrapalha o agendamento
  end if;

  select s.nome into v_serv from public.servicos s where s.id = new.servico_id;
  select b.nome into v_barb from public.barbeiros b where b.id = new.barbeiro_id;

  perform net.http_post(
    url     := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body    := jsonb_build_object(
      'barbeiro_id', new.barbeiro_id,
      'titulo', 'Novo agendamento · ' || coalesce(v_barb, ''),
      'corpo', new.nome_cliente || ' · ' || coalesce(v_serv, '') || ' · '
               || to_char(new.data, 'DD/MM') || ' às ' || to_char(new.horario_inicio, 'HH24:MI'),
      'url', '/admin/agenda'
    )
  );
  return new;
exception when others then
  return new; -- uma falha de notificação nunca pode derrubar um agendamento
end;
$$;

drop trigger if exists trg_notificar_agendamento on public.agendamentos;
create trigger trg_notificar_agendamento
  after insert on public.agendamentos
  for each row when (new.status = 'confirmado')
  execute function private.notificar_agendamento();

-- ---------------------------------------------------------------------
-- Realtime: o painel aberto atualiza sozinho (respeita a RLS acima)
-- ---------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.agendamentos;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ---------------------------------------------------------------------
-- DEPOIS DE RODAR (troque os valores):
--
-- 1) Configure o webhook (mesmo segredo usado em WEBHOOK_SECRET da função):
--    insert into private.push_config (id, url, secret) values
--      (1, 'https://SEU-PROJETO.supabase.co/functions/v1/notificar-agendamento', 'SEGREDO-LONGO');
--
-- 2) Vincule cada barbeiro ao usuário que você criou em Authentication > Users:
--    insert into public.barbeiro_usuarios (user_id, barbeiro_id)
--    select u.id, b.id from auth.users u, public.barbeiros b
--    where u.email = 'henri@exemplo.com' and b.nome = 'Henri';
--
--    insert into public.barbeiro_usuarios (user_id, barbeiro_id)
--    select u.id, b.id from auth.users u, public.barbeiros b
--    where u.email = 'marcao@exemplo.com' and b.nome = 'Marcão';
-- ---------------------------------------------------------------------
