# Arena Barber HG — Site oficial

Site em React + TypeScript + Tailwind com agendamento online e painel administrativo, ligados ao Supabase.
Identidade: preto `#050505`, verde neon `#39FF14`, branco e cinza `#171717`.

## 1. Instalar e rodar

```bash
npm install
cp .env.example .env     # preencha com a URL e a chave ANON do seu projeto Supabase
npm run dev
```

> Use **somente** a chave pública (`anon`/`publishable`). A `service_role` nunca vai para o frontend.

## 2. Banco de dados (Supabase)

O projeto `hrezchnbddetmkqtodnd` **já está configurado**: migrações 001 a 004 aplicadas (tabelas, funções, RLS, permissões), com Henri e Marcão cadastrados e os serviços Corte, Barba e Corte + Barba **sem preço** (o site mostra "Consulte os valores"). Em um projeto novo, rode os arquivos de `supabase/migrations/` em ordem no SQL Editor.

O `.env` já vem preenchido com a URL e a chave pública (publishable). A `service_role` nunca entra no frontend.

**Falta só criar os acessos (uma vez):**

1. Supabase → **Authentication → Users → Add user** (e-mail e senha) para o dono e para cada barbeiro.
2. No **SQL Editor**, vincule:

```sql
-- dono / administrador (vê tudo)
insert into public.admins (user_id)
select id from auth.users where email = 'email-do-dono@exemplo.com';

-- barbeiros (cada um vê só a própria agenda)
insert into public.barbeiro_usuarios (user_id, barbeiro_id)
select u.id, b.id from auth.users u, public.barbeiros b
where u.email = 'email-do-henri@exemplo.com' and b.nome = 'Henri';

insert into public.barbeiro_usuarios (user_id, barbeiro_id)
select u.id, b.id from auth.users u, public.barbeiros b
where u.email = 'email-do-marcao@exemplo.com' and b.nome = 'Marcão';
```

3. Entre em `/admin`, libere **dias e horários** de cada barbeiro em *Disponibilidade* (sem isso o site não mostra horários) e, quando tiver os valores, preencha os **preços** em *Serviços* (vazio = "Consulte os valores").

## 3. Como o agendamento evita conflitos

- `horarios_disponiveis` gera horários a cada 30 min dentro das janelas liberadas, descontando bloqueios e agendamentos do **mesmo barbeiro**, considerando a duração do serviço. Henri e Marcão têm agendas independentes.
- `criar_agendamento` trava por barbeiro (`pg_advisory_xact_lock`), revalida o horário e grava. Dois clientes simultâneos: o segundo recebe "horário ocupado".
- Rede de segurança: constraint de exclusão (`btree_gist`) que o próprio banco aplica contra sobreposição por barbeiro.
- Visitantes não leem nem alteram `agendamentos` e `disponibilidade` (RLS); só usam as funções RPC. O limite é de 5 agendamentos futuros ativos por telefone.

## 4. Painel dos barbeiros e notificações push (migração 002)

O painel em `/admin` agora é de uso exclusivo dos barbeiros: cada um entra com o próprio e-mail/senha e vê **apenas a própria agenda** (as regras ficam no banco, via RLS). O dono (administrador da seção 2) continua vendo os dois barbeiros e gerenciando serviços.

**Configuração (uma vez):**

1. Rode `supabase/migrations/002_painel_barbeiros_push.sql` (ative a extensão `pg_net` se pedir).
2. Crie um usuário para cada barbeiro em *Authentication → Users* e vincule-os com os `insert into public.barbeiro_usuarios` que estão no fim do arquivo 002.
3. Gere as chaves: `node scripts/gerar-vapid.mjs`. Coloque `VITE_VAPID_PUBLIC_KEY` no `.env` e rode o comando `supabase secrets set ...` que o script imprime (inclua um `WEBHOOK_SECRET` longo e aleatório).
4. Publique a função: `supabase functions deploy notificar-agendamento --no-verify-jwt`.
5. Ligue o gatilho ao banco com o `insert into private.push_config ...` do fim do arquivo 002 (URL da função + o mesmo `WEBHOOK_SECRET`).
6. Cada barbeiro abre o site **em HTTPS**, entra em `/admin/login` e toca em **Ativar notificações**. No iPhone: Safari → Compartilhar → *Adicionar à Tela de Início* e abrir pelo ícone (iOS 16.4+).

A partir daí, cada agendamento novo dispara um push para o celular do barbeiro escolhido (e dos administradores com push ativo). Com o painel aberto, a agenda também atualiza sozinha e mostra um aviso na tela.

## 5. Painel admin (`/admin`)

Agenda do dia · Resumo · Agendamentos (filtros por data, barbeiro e status; confirmar/cancelar) · Disponibilidade (calendário, liberar, bloquear horário/dia, liberar período em lote) · Serviços.

## 6. Publicar

`npm run build` gera `dist/`. Em Vercel/Netlify, o roteamento SPA já está configurado (`vercel.json`, `public/_redirects`).
Adicione as duas variáveis `VITE_SUPABASE_*` no painel da hospedagem.

## Estrutura

```
public/images      logo, fotos dos barbeiros e dos cortes (assets reais enviados)
src/components     seções do site (Hero, Barbers, Gallery, Booking, Location…)
src/admin          painel administrativo
src/lib            Supabase, config de contato, utilidades
supabase/migrations  SQL (001 base, 002 painel dos barbeiros + push)
supabase/functions   Edge Function que envia o Web Push
scripts              gerador de chaves VAPID
public/sw.js         service worker das notificações
```
