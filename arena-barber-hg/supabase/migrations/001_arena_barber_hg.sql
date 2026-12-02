-- =====================================================================
-- ARENA BARBER HG — Esquema Supabase
-- Execute no SQL Editor do Supabase (ou via `supabase db push`).
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- TABELAS
-- ---------------------------------------------------------------------
create table if not exists public.barbeiros (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null unique,
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);

create table if not exists public.servicos (
  id               uuid primary key default gen_random_uuid(),
  nome             text not null,
  descricao        text,
  preco            numeric(10,2) not null check (preco >= 0),
  duracao_minutos  integer not null check (duracao_minutos between 5 and 480),
  ativo            boolean not null default true,
  criado_em        timestamptz not null default now()
);

create table if not exists public.agendamentos (
  id             uuid primary key default gen_random_uuid(),
  nome_cliente   text not null check (char_length(btrim(nome_cliente)) between 3 and 120),
  telefone       text not null check (telefone ~ '^[0-9]{10,13}$'),
  barbeiro_id    uuid not null references public.barbeiros(id),
  servico_id     uuid not null references public.servicos(id),
  data           date not null,
  horario_inicio time not null,
  horario_fim    time not null,
  status         text not null default 'confirmado'
                 check (status in ('confirmado','cancelado','concluido')),
  criado_em      timestamptz not null default now(),
  check (horario_fim > horario_inicio),
  -- Última linha de defesa: o próprio banco recusa dois agendamentos
  -- sobrepostos para o MESMO barbeiro (barbeiros diferentes não conflitam).
  constraint agendamentos_sem_conflito
    exclude using gist (
      barbeiro_id with =,
      tsrange((data + horario_inicio), (data + horario_fim)) with &&
    ) where (status <> 'cancelado')
);

-- disponivel = true  -> janela de atendimento liberada
-- disponivel = false -> bloqueio (pausa, compromisso, dia inteiro)
create table if not exists public.disponibilidade (
  id             uuid primary key default gen_random_uuid(),
  barbeiro_id    uuid not null references public.barbeiros(id) on delete cascade,
  data           date not null,
  horario_inicio time not null,
  horario_fim    time not null,
  disponivel     boolean not null default true,
  check (horario_fim > horario_inicio)
);

create index if not exists idx_agendamentos_barbeiro_data on public.agendamentos (barbeiro_id, data);
create index if not exists idx_agendamentos_data on public.agendamentos (data);
create index if not exists idx_disponibilidade_barbeiro_data on public.disponibilidade (barbeiro_id, data);

-- Administradores (usuários do Supabase Auth autorizados no painel)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ---------------------------------------------------------------------
-- DADOS INICIAIS (apenas os dois barbeiros; serviços e horários ficam
-- por conta do painel administrativo — nada é inventado aqui)
-- ---------------------------------------------------------------------
insert into public.barbeiros (nome) values ('Henri'), ('Marcão')
on conflict (nome) do nothing;

-- ---------------------------------------------------------------------
-- FUNÇÕES AUXILIARES
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Horários livres (a cada 30 min, dentro das janelas liberadas), já
-- descontando bloqueios e agendamentos ativos do barbeiro escolhido,
-- considerando a duração do serviço. Horário de Brasília.
create or replace function public.horarios_disponiveis(
  p_barbeiro uuid,
  p_servico  uuid,
  p_data     date
)
returns table (horario time)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_dur   integer;
  v_agora timestamp := (now() at time zone 'America/Sao_Paulo');
begin
  select s.duracao_minutos into v_dur
    from servicos s where s.id = p_servico and s.ativo;
  if v_dur is null then return; end if;

  if not exists (select 1 from barbeiros b where b.id = p_barbeiro and b.ativo) then
    return;
  end if;

  if p_data < v_agora::date then return; end if;

  return query
  select distinct g.t::time
  from disponibilidade d
  cross join lateral generate_series(
      (p_data + d.horario_inicio),
      (p_data + d.horario_fim) - make_interval(mins => v_dur),
      interval '30 minutes'
  ) as g(t)
  where d.barbeiro_id = p_barbeiro
    and d.data = p_data
    and d.disponivel
    and g.t > v_agora
    and not exists (
      select 1 from disponibilidade x
      where x.barbeiro_id = p_barbeiro and x.data = p_data and not x.disponivel
        and tsrange(g.t, g.t + make_interval(mins => v_dur))
            && tsrange((p_data + x.horario_inicio), (p_data + x.horario_fim))
    )
    and not exists (
      select 1 from agendamentos a
      where a.barbeiro_id = p_barbeiro and a.status <> 'cancelado'
        and tsrange(g.t, g.t + make_interval(mins => v_dur))
            && tsrange((a.data + a.horario_inicio), (a.data + a.horario_fim))
    )
  order by 1;
end;
$$;

-- Dias de um intervalo (máx. 62 dias) que têm ao menos um horário livre.
create or replace function public.dias_com_vagas(
  p_barbeiro uuid,
  p_servico  uuid,
  p_inicio   date,
  p_fim      date
)
returns table (dia date)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_fim < p_inicio or (p_fim - p_inicio) > 62 then
    raise exception 'Intervalo inválido';
  end if;

  return query
  select (p_inicio + i)::date
  from generate_series(0, p_fim - p_inicio) as i
  where exists (
    select 1 from public.horarios_disponiveis(p_barbeiro, p_servico, (p_inicio + i)::date)
  );
end;
$$;

-- Cria o agendamento de forma atômica. O lock por barbeiro serializa
-- reservas simultâneas; a constraint de exclusão é a rede de segurança.
create or replace function public.criar_agendamento(
  p_nome     text,
  p_telefone text,
  p_barbeiro uuid,
  p_servico  uuid,
  p_data     date,
  p_horario  time
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_tel  text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_nome text := btrim(coalesce(p_nome, ''));
  v_dur  integer;
  v_id   uuid;
begin
  if char_length(v_nome) < 3 or char_length(v_nome) > 120 then
    raise exception 'Informe seu nome completo.';
  end if;
  if char_length(v_tel) < 10 or char_length(v_tel) > 13 then
    raise exception 'Informe um telefone/WhatsApp válido com DDD.';
  end if;

  -- Proteção simples contra abuso: no máximo 5 agendamentos futuros ativos por telefone.
  if (select count(*) from agendamentos a
        where a.telefone = v_tel and a.status = 'confirmado'
          and a.data >= (now() at time zone 'America/Sao_Paulo')::date) >= 5 then
    raise exception 'Limite de agendamentos ativos para este telefone atingido. Fale conosco pelo WhatsApp.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_barbeiro::text, 0));

  select s.duracao_minutos into v_dur
    from servicos s where s.id = p_servico and s.ativo;
  if v_dur is null then
    raise exception 'Serviço indisponível.';
  end if;

  if not exists (
    select 1 from public.horarios_disponiveis(p_barbeiro, p_servico, p_data) h
    where h.horario = p_horario
  ) then
    raise exception 'Esse horário acabou de ser ocupado ou não está disponível. Escolha outro.';
  end if;

  insert into agendamentos
    (nome_cliente, telefone, barbeiro_id, servico_id, data, horario_inicio, horario_fim, status)
  values
    (v_nome, v_tel, p_barbeiro, p_servico, p_data, p_horario,
     (p_horario + make_interval(mins => v_dur))::time, 'confirmado')
  returning id into v_id;

  return v_id;
exception
  when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado. Escolha outro.';
end;
$$;

-- ---------------------------------------------------------------------
-- PERMISSÕES DAS FUNÇÕES
-- ---------------------------------------------------------------------
revoke all on function public.horarios_disponiveis(uuid, uuid, date) from public;
revoke all on function public.dias_com_vagas(uuid, uuid, date, date) from public;
revoke all on function public.criar_agendamento(text, text, uuid, uuid, date, time) from public;
revoke all on function public.is_admin() from public;

grant execute on function public.horarios_disponiveis(uuid, uuid, date) to anon, authenticated;
grant execute on function public.dias_com_vagas(uuid, uuid, date, date) to anon, authenticated;
grant execute on function public.criar_agendamento(text, text, uuid, uuid, date, time) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS
-- Visitantes: só leem barbeiros/serviços ativos e usam as funções acima.
-- Não leem, alteram nem excluem agendamentos ou disponibilidade.
-- ---------------------------------------------------------------------
alter table public.barbeiros       enable row level security;
alter table public.servicos        enable row level security;
alter table public.agendamentos    enable row level security;
alter table public.disponibilidade enable row level security;
alter table public.admins          enable row level security;

drop policy if exists barbeiros_publico_le on public.barbeiros;
create policy barbeiros_publico_le on public.barbeiros
  for select to anon, authenticated using (ativo);

drop policy if exists barbeiros_admin on public.barbeiros;
create policy barbeiros_admin on public.barbeiros
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists servicos_publico_le on public.servicos;
create policy servicos_publico_le on public.servicos
  for select to anon, authenticated using (ativo);

drop policy if exists servicos_admin on public.servicos;
create policy servicos_admin on public.servicos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists agendamentos_admin on public.agendamentos;
create policy agendamentos_admin on public.agendamentos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists disponibilidade_admin on public.disponibilidade;
create policy disponibilidade_admin on public.disponibilidade
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists admins_le_proprio on public.admins;
create policy admins_le_proprio on public.admins
  for select to authenticated using (user_id = auth.uid());

-- Privilégios de tabela mínimos para o papel anônimo
revoke all on public.agendamentos, public.disponibilidade, public.admins from anon;
revoke insert, update, delete on public.barbeiros, public.servicos from anon;

-- ---------------------------------------------------------------------
-- COMO CRIAR O PRIMEIRO ADMINISTRADOR
-- 1) Supabase > Authentication > Users > Add user (e-mail + senha).
-- 2) Rode (trocando o e-mail):
--    insert into public.admins (user_id)
--    select id from auth.users where email = 'seu-email@exemplo.com';
-- ---------------------------------------------------------------------
