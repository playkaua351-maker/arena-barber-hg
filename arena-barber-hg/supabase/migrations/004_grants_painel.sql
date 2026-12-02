-- 004 — Permissões do painel administrativo
-- Neste projeto as tabelas do schema public NÃO herdam privilégios padrão para o role
-- "authenticated". Sem estes GRANTs o painel recebia "permission denied" mesmo com RLS correta.
-- O RLS (policies das migrações 001/002) continua decidindo QUEM pode o quê.

grant select, insert, update, delete on public.servicos         to authenticated;
grant select, insert, update, delete on public.barbeiros        to authenticated;
grant select, insert, update, delete on public.disponibilidade  to authenticated;
grant select                         on public.agendamentos     to authenticated;
grant update (status)                on public.agendamentos     to authenticated;
grant select                         on public.admins           to authenticated;
grant select                         on public.barbeiro_usuarios to authenticated;

-- Função de gatilho nunca deve ser executável via API.
revoke execute on function private.notificar_agendamento() from public, anon, authenticated;
