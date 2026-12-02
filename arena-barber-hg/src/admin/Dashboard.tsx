import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { addDias, brl, dataBR, hhmm, hojeISO } from '../lib/format'
import type { Agendamento, Barbeiro } from '../types'
import { StatusBadge } from './ui'
import { useAuth } from './auth'
import { useAgendamentosRealtime } from './useRealtime'

export default function Dashboard() {
  const [lista, setLista] = useState<Agendamento[]>([])
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const hoje = hojeISO()
  const { barbeiroId } = useAuth()

  const carregar = useCallback(async () => {
    {
      const [a, b] = await Promise.all([
        supabase
          .from('agendamentos')
          .select('*, barbeiros(nome), servicos(nome, preco)')
          .order('data')
          .order('horario_inicio')
          .limit(5000),
        supabase.from('barbeiros').select('*').order('nome'),
      ])
      if (a.error || b.error) setErro('Não foi possível carregar os dados.')
      setLista((a.data as unknown as Agendamento[]) ?? [])
      setBarbeiros(((b.data as Barbeiro[]) ?? []).filter((x) => !barbeiroId || x.id === barbeiroId))
      setCarregando(false)
    }
  }, [barbeiroId])

  useEffect(() => {
    void carregar()
  }, [carregar])

  useAgendamentosRealtime(() => void carregar())

  const ativos = lista.filter((x) => x.status !== 'cancelado')
  const doDia = ativos.filter((x) => x.data === hoje)
  const proximos = ativos.filter((x) => x.data > hoje && x.data <= addDias(hoje, 7))
  const clientes = new Set(ativos.map((x) => x.telefone)).size

  if (carregando) return <p className="animate-pulse text-white/40">Carregando…</p>

  return (
    <div className="space-y-8">
      <h1 className="font-title text-4xl">Dashboard</h1>
      {erro && <p className="text-red-400">{erro}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat t="Hoje" v={doDia.length} />
        <Stat t="Próximos 7 dias" v={proximos.length} />
        <Stat t="Clientes" v={clientes} />
        <Stat t="Total ativos" v={ativos.length} />
      </div>

      <div>
        <h2 className="font-title mb-3 text-2xl">Por barbeiro</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {barbeiros.map((b) => {
            const meus = ativos.filter((x) => x.barbeiro_id === b.id)
            return (
              <div key={b.id} className="card p-5">
                <p className="font-title text-3xl text-neon">{b.nome}</p>
                <p className="mt-2 text-sm text-white/60">
                  Hoje: <b className="text-white">{meus.filter((x) => x.data === hoje).length}</b> · Próximos 7 dias:{' '}
                  <b className="text-white">{meus.filter((x) => x.data > hoje && x.data <= addDias(hoje, 7)).length}</b> · Total:{' '}
                  <b className="text-white">{meus.length}</b>
                </p>
              </div>
            )
          })}
        </div>
      </div>

      <Bloco titulo={`Agendamentos de hoje (${dataBR(hoje)})`} itens={doDia} vazio="Nenhum agendamento para hoje." />
      <Bloco titulo="Próximos 7 dias" itens={proximos} vazio="Nenhum agendamento nos próximos dias." mostrarData />
    </div>
  )
}

function Stat({ t, v }: { t: string; v: number }) {
  return (
    <div className="card p-5">
      <p className="text-xs uppercase tracking-widest text-white/45">{t}</p>
      <p className="font-title mt-1 text-5xl text-neon neon-text">{v}</p>
    </div>
  )
}

function Bloco({ titulo, itens, vazio, mostrarData }: { titulo: string; itens: Agendamento[]; vazio: string; mostrarData?: boolean }) {
  return (
    <div>
      <h2 className="font-title mb-3 text-2xl">{titulo}</h2>
      {itens.length === 0 ? (
        <p className="card p-5 text-white/50">{vazio}</p>
      ) : (
        <div className="grid gap-2">
          {itens.map((x) => (
            <div key={x.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold">
                  {mostrarData && <span className="mr-2 text-neon">{dataBR(x.data)}</span>}
                  {hhmm(x.horario_inicio)}–{hhmm(x.horario_fim)} · {x.nome_cliente}
                </p>
                <p className="text-sm text-white/50">
                  {x.servicos?.nome} · {x.barbeiros?.nome}
                  {(x.servicos as unknown as { preco?: number } | null)?.preco != null &&
                    ` · ${brl((x.servicos as unknown as { preco: number }).preco)}`}
                </p>
              </div>
              <StatusBadge s={x.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
