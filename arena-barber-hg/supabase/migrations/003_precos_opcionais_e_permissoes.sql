-- 003 — Preço opcional + permissões de leitura do site público
-- (já aplicada no projeto Supabase; arquivo mantido aqui para o repositório refletir o banco.
--  Idempotente: pode ser executado novamente sem efeito colateral.)

-- Preço ainda não definido => NULL (o site mostra "Consulte os valores").
alter table public.servicos alter column preco drop not null;
alter table public.servicos drop constraint if exists servicos_preco_check;
alter table public.servicos
  add constraint servicos_preco_check check (preco is null or preco >= 0);

-- O site público só lê serviços e barbeiros ativos (RLS filtra por "ativo").
grant select on public.servicos, public.barbeiros to anon;
