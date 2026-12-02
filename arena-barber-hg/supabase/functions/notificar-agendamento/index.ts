// Edge Function (Deno): envia Web Push aos barbeiros quando um agendamento é criado.
// Chamada pelo gatilho do banco (pg_net) com o cabeçalho x-webhook-secret.
// Deploy: supabase functions deploy notificar-agendamento --no-verify-jwt
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

interface Corpo {
  barbeiro_id: string
  titulo: string
  corpo: string
  url?: string
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('método não permitido', { status: 405 })
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET')) {
    return new Response('proibido', { status: 403 })
  }

  const msg = (await req.json()) as Corpo
  if (!msg?.barbeiro_id || !msg?.titulo) return new Response('corpo inválido', { status: 400 })

  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT')!,
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  )

  // SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem no ambiente das Edge Functions (só no servidor).
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // Recebe: o barbeiro do agendamento + administradores (barbeiro_id nulo)
  const { data: subs, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .or(`barbeiro_id.eq.${msg.barbeiro_id},barbeiro_id.is.null`)

  if (error) return new Response('erro ao buscar assinaturas', { status: 500 })

  const payload = JSON.stringify({
    titulo: msg.titulo,
    corpo: msg.corpo,
    url: msg.url ?? '/admin/agenda',
    tag: `agendamento-${Date.now()}`,
  })

  let enviados = 0
  const expiradas: string[] = []

  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 })
        enviados++
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) expiradas.push(s.id) // assinatura morta: limpar
      }
    }),
  )

  if (expiradas.length) await supabase.from('push_subscriptions').delete().in('id', expiradas)

  return Response.json({ enviados, removidas: expiradas.length })
})
