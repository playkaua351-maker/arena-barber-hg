import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { addDias, apenasDigitos, brl, dataLonga, hhmm, hojeISO, mascaraTelefone } from '../lib/format'
import { IconChevron } from '../components/Icons'
import type { Agendamento, Barbeiro, Disponibilidade, StatusAgendamento } from '../types'
import { useAuth } from './auth'
import { useAgendamentosRealtime } from './useRealtime'
import { StatusBadge } from './ui'

type AgComPreco = Agendamento & { servicos?: { nome: string; preco?: number } | null }

export default function Agenda() {
  const { barbeiroId } = useAuth()
  const [dia, setDia] = useState(hojeISO())
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([])
  const [sel, setSel] = useState<string>(barbeiroId ?? '')
  const [ags, setAgs] = useState<AgComPreco[]>([])
  const [regs, setRegs] = useState<Disponibilidade[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('barbeiros')
      .select('*')
      .order('nome')
      .then(({ data }) => {
        const b = ((data as Barbeiro[]) ?? []).filter((x) => !barbeiroId || x.id === barbeiroId)
        setBarbeiros(b)
        if (!sel && b[0]) setSel(b[0].id)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barbeiroId])

  const carregar = useCallback(async () => {
    if (!sel) return
    const [a, d] = await Promise.all([
      supabase
        .from('agendamentos')
        .select('*, servicos(nome, preco), barbeiros(nome)')
        .eq('barbeiro_id', sel)
        .eq('data', dia)
        .order('horario_inicio'),
      supabase.from('disponibilidade').select('*').eq('barbeiro_id', sel).eq('data', dia).order('horario_inicio'),
    ])
    setErro(a.error || d.error ? 'Não foi possível carregar a agenda.' : null)
    setAgs((a.data as unknown as AgComPreco[]) ?? [])
    setRegs((d.data as Disponibilidade[]) ?? [])
    setCarregando(false)
  }, [sel, dia])

  useEffect(() => {
    setCarregando(true)
    void carregar()
  }, [carregar])

  // Agenda ao vivo: quando alguém marca ou cancela, a lista atualiza sozinha
  useAgendamentosRealtime(() => void carregar())

  const mudar = async (a: Agendamento, novo: StatusAgendamento) => {
    if (novo === 'cancelado' && !window.confirm(`Cancelar o horário de ${a.nome_cliente}?`)) return
    const { error } = await supabase.from('agendamentos').update({ status: novo }).eq('id', a.id)
    if (error) setErro('Não foi possível atualizar o agendamento.')
    else void carregar()
  }

  const ativos = ags.filter((a) => a.status !== 'cancelado')
  const total = useMemo(() => ativos.reduce((s, a) => s + Number(a.servicos?.preco ?? 0), 0), [ativos])
  const janelas = regs.filter((r) => r.disponivel)
  const bloqueios = regs.filter((r) => !r.disponivel)

  return (
    <div className="space-y-6">
      <h1 className="font-title text-4xl">Agenda</h1>

      <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-2">
          <button className="btn btn-dark btn-sm !px-3" onClick={() => setDia(addDias(dia, -1))} aria-label="Dia anterior">
            <IconChevron dir="left" />
          </button>
          <input type="date" className="input !w-auto" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} />
          <button className="btn btn-dark btn-sm !px-3" onClick={() => setDia(addDias(dia, 1))} aria-label="Próximo dia">
            <IconChevron />
          </button>
          {dia !== hojeISO() && (
            <button className="btn btn-ghost btn-sm" onClick={() => setDia(hojeISO())}>
              Hoje
            </button>
          )}
        </div>
        {barbeiros.length > 1 && (
          <div className="flex gap-2">
            {barbeiros.map((b) => (
              <button key={b.id} onClick={() => setSel(b.id)} className={`btn btn-sm ${b.id === sel ? 'btn-neon' : 'btn-dark'}`}>
                {b.nome}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="font-title text-2xl capitalize">{dataLonga(dia)}</h2>
        <p className="mt-1 text-sm text-white/55">
          {ativos.length} {ativos.length === 1 ? 'horário marcado' : 'horários marcados'}
          {ativos.length > 0 && total > 0 && <> · previsto {brl(total)}</>}
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {janelas.length === 0 ? (
            <span className="rounded-full border border-white/15 px-3 py-1 text-white/50">Sem atendimento liberado</span>
          ) : (
            janelas.map((j) => (
              <span key={j.id} className="rounded-full border border-neon/40 px-3 py-1 text-neon">
                Atende {hhmm(j.horario_inicio)}–{hhmm(j.horario_fim)}
              </span>
            ))
          )}
          {bloqueios.map((b) => (
            <span key={b.id} className="rounded-full border border-red-500/40 px-3 py-1 text-red-300">
              Bloqueado {hhmm(b.horario_inicio)}–{hhmm(b.horario_fim)}
            </span>
          ))}
        </div>
      </div>

      {erro && <p role="alert" className="text-red-400">{erro}</p>}

      {carregando ? (
        <p className="animate-pulse text-white/40">Carregando…</p>
      ) : ags.length === 0 ? (
        <p className="card p-6 text-white/50">Nenhum cliente marcado para este dia.</p>
      ) : (
        <ol className="grid gap-3">
          {ags.map((a) => (
            <li key={a.id} className={`card flex gap-4 p-4 ${a.status === 'cancelado' ? 'opacity-50' : ''}`}>
              <div className="w-20 shrink-0 text-center">
                <p className="font-title text-3xl text-neon">{hhmm(a.horario_inicio)}</p>
                <p className="text-xs text-white/40">até {hhmm(a.horario_fim)}</p>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="truncate text-lg font-semibold">{a.nome_cliente}</p>
                  <StatusBadge s={a.status} />
                </div>
                <p className="text-sm text-white/55">
                  {a.servicos?.nome}
                  {a.servicos?.preco != null && ` · ${brl(Number(a.servicos.preco))}`} · {mascaraTelefone(a.telefone)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    className="btn btn-dark btn-sm"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://wa.me/55${apenasDigitos(a.telefone).replace(/^55/, '')}`}
                  >
                    WhatsApp
                  </a>
                  {a.status === 'confirmado' && (
                    <button className="btn btn-dark btn-sm" onClick={() => mudar(a, 'concluido')}>
                      Concluir
                    </button>
                  )}
                  {a.status !== 'cancelado' && (
                    <button className="btn btn-danger btn-sm" onClick={() => mudar(a, 'cancelado')}>
                      Cancelar
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
