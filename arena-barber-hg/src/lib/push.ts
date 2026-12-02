import { supabase } from './supabase'

const VAPID_PUBLIC = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type EstadoPush = 'carregando' | 'nao-suportado' | 'sem-chave' | 'bloqueado' | 'desativado' | 'ativo'

export const pushSuportado = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function chaveParaBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64Url.length % 4)) % 4)
  const raw = atob((base64Url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export async function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return null
  return navigator.serviceWorker.register('/sw.js')
}

export async function estadoPush(): Promise<EstadoPush> {
  if (!pushSuportado()) return 'nao-suportado'
  if (!VAPID_PUBLIC) return 'sem-chave'
  if (Notification.permission === 'denied') return 'bloqueado'
  const reg = await registrarServiceWorker()
  const sub = await reg?.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'ativo' : 'desativado'
}

/** Pede permissão, assina o push e grava a assinatura no banco. Retorna mensagem de erro ou null. */
export async function ativarPush(): Promise<string | null> {
  if (!pushSuportado() || !VAPID_PUBLIC) return 'Notificações não estão disponíveis neste navegador.'
  const permissao = await Notification.requestPermission()
  if (permissao !== 'granted') return 'Permissão negada. Libere as notificações nas configurações do navegador.'

  const reg = await registrarServiceWorker()
  if (!reg) return 'Não foi possível iniciar o serviço de notificações.'
  await navigator.serviceWorker.ready

  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(VAPID_PUBLIC) })
    } catch {
      return 'Não foi possível assinar as notificações neste aparelho.'
    }
  }

  const json = sub.toJSON()
  const { error } = await supabase.rpc('salvar_push', {
    p_endpoint: json.endpoint,
    p_p256dh: json.keys?.p256dh,
    p_auth: json.keys?.auth,
    p_user_agent: navigator.userAgent,
  })
  if (error) return 'Não foi possível salvar a assinatura. Confirme que sua conta é de barbeiro.'
  return null
}

export async function desativarPush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await supabase.rpc('remover_push', { p_endpoint: sub.endpoint })
  await sub.unsubscribe()
}

/** Notificação local de teste (confirma que o aparelho exibe os avisos). */
export async function testarNotificacao(): Promise<void> {
  const reg = await registrarServiceWorker()
  await navigator.serviceWorker.ready
  await reg?.showNotification('Arena Barber HG', {
    body: 'Teste: as notificações estão funcionando neste aparelho.',
    icon: '/icon-192.png',
    badge: '/favicon.png',
    data: { url: '/admin/agenda' },
  })
}
