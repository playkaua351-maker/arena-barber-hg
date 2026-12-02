import { useEffect, useState } from 'react'
import { ativarPush, desativarPush, estadoPush, testarNotificacao, type EstadoPush } from '../lib/push'
import { IconBell } from '../components/Icons'

export default function PushToggle() {
  const [estado, setEstado] = useState<EstadoPush>('carregando')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    void estadoPush().then(setEstado)
  }, [])

  const ativar = async () => {
    setOcupado(true)
    setErro(null)
    const e = await ativarPush()
    setErro(e)
    setEstado(await estadoPush())
    setOcupado(false)
  }

  const desativar = async () => {
    setOcupado(true)
    await desativarPush()
    setEstado(await estadoPush())
    setOcupado(false)
  }

  if (estado === 'carregando') return null

  const caixa = 'mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm'

  if (estado === 'ativo')
    return (
      <div className={`${caixa} border-neon/40 bg-neon/5`}>
        <span className="flex items-center gap-2 text-neon">
          <IconBell width={18} height={18} /> Notificações ativas neste aparelho
        </span>
        <span className="flex gap-2">
          <button className="btn btn-dark btn-sm" onClick={() => void testarNotificacao()}>
            Testar
          </button>
          <button className="btn btn-dark btn-sm" onClick={desativar} disabled={ocupado}>
            Desativar
          </button>
        </span>
      </div>
    )

  if (estado === 'desativado')
    return (
      <div className={`${caixa} border-white/15 bg-graphite`}>
        <span className="text-white/70">Receba um aviso no celular sempre que alguém marcar horário.</span>
        <button className="btn btn-neon btn-sm" onClick={ativar} disabled={ocupado}>
          <IconBell width={18} height={18} /> {ocupado ? 'Ativando…' : 'Ativar notificações'}
        </button>
        {erro && (
          <p role="alert" className="w-full text-red-400">
            {erro}
          </p>
        )}
      </div>
    )

  const texto =
    estado === 'bloqueado'
      ? 'As notificações estão bloqueadas neste navegador. Libere nas configurações do site para receber os avisos.'
      : estado === 'sem-chave'
        ? 'Notificações ainda não configuradas (falta VITE_VAPID_PUBLIC_KEY no .env).'
        : 'Este navegador não suporta notificações. No iPhone, abra o site no Safari, toque em Compartilhar › Adicionar à Tela de Início e abra pelo ícone (iOS 16.4 ou mais novo).'
  return <div className={`${caixa} border-white/15 bg-graphite text-white/60`}>{texto}</div>
}
