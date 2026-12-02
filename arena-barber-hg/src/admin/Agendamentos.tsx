import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { apenasDigitos, dataBR, hhmm, hojeISO, mascaraTelefone } from '../lib/format'
import type { Agendamento, Barbeiro, StatusAgendamento } from '../types'
import { StatusBadge } from './ui'
import { useAuth } from './auth'
import { useAgendamentosRealtime } from './useRealtime'

export default function Agendamentos() {
  const { barbeiroId } = useAuth()
  const [lista, setLista] = useState<Agendamento[]>([])
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([])
  const [data, setData] = useState('')
  const [barbeiro, setBarbeiro] = useState('')
  const [status, setStatus] = useState('')
  const [passados, setPassados] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('barbeiros')
      .select('*')
      .order('nome')
      .then(({ data: b }) => setBarbeiros(((b as Barbeiro[]) ?? []).filter((x) => !barbeiroId || x.id === barbeiroId)))
  }, [barbeiroId])

  const carregar = useCallback(async () => {
    setCarregando(true)
    let q = supabase
      .from('agendamentos')
      .select('*, barbeiros(nome), servicos(nome)')
      .order('data')
      .order('horario_inicio')
      .limit(1000)
    if (data) q = q.eq('data', data)
    else if (!passados) q = q.gte('data', hojeISO())
    if (barbeiro) q = q.eq('barbeiro_id', barbeiro)
    if (status) q = q.eq('status', status)
    const { data: rows, error } = await q
    setErro(error ? 'Não foi possível carregar os agendamentos.' : null)
    setLista((rows as unknown as Agendamento[]) ?? [])
    setCarregando(false)
  }, [data, barbeiro, status, passados])

  useEffect(() => {
    void carregar()
  }, [carregar])

  useAgendamentosRealtime(() => void carregar())

  const mudar = async (a: Agendamento, novo: StatusAgendamento) => {
    if (novo === 'cancelado' && !window.confirm(`Cancelar o agendamento de ${a.nome_cliente}?`)) return
    const { error } = await supabase.from('agendamentos').update({ status: novo }).eq('id', a.id)
    if (error) {
      setErro(
        error.code === '23P01'
          ? 'Não foi possível reativar: o horário já foi ocupado por outro agendamento.'
          : 'Não foi possível atualizar o agendamento.',
      )
      return
    }
    setErro(null)
    void carregar()
  }

  return (
    <div className="space-y-6">
      <h1 className="font-title text-4xl">Agendamentos</h1>

      <div className="card grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label">Data</label>
          <input type="date" className="input" value={data} onChange={(e) => setData(e.target.value)} />
        </div>
        <div className={barbeiroId ? 'hidden' : ''}>
          <label className="label">Barbeiro</label>
          <select className="input" value={barbeiro} onChange={(e) => setBarbeiro(e.target.value)}>
            <option value="">Todos</option>
            {barbeiros.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>
            <option value="confirmado">Confirmado</option>
            <option value="concluido">Concluído</option>
            <option value="cancelado">Cancelado</option>
          </select>
        </div>
        <div className="flex items-end gap-3">
          <label className="flex cursor-pointer items-center gap-2 pb-3 text-sm text-white/70">
            <input type="checkbox" className="h-4 w-4 accent-[#39FF14]" checked={passados} onChange={(e) => setPassados(e.target.checked)} />
            Incluir passados
          </label>
          {data && (
            <button className="btn btn-dark btn-sm mb-0.5" onClick={() => setData('')}>
              Limpar data
            </button>
          )}
        </div>
      </div>

      {erro && <p role="alert" className="text-red-400">{erro}</p>}
      {carregando ? (
        <p className="animate-pulse text-white/40">Carregando…</p>
      ) : lista.length === 0 ? (
        <p className="card p-6 text-white/50">Nenhum agendamento encontrado.</p>
      ) : (
        <div className="grid gap-3">
          {lista.map((a) => (
            <div key={a.id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button className="text-left" onClick={() => setAberto(aberto === a.id ? null : a.id)}>
                  <p className="font-semibold">
                    <span className="mr-2 text-neon">{dataBR(a.data)}</span>
                    {hhmm(a.horario_inicio)}–{hhmm(a.horario_fim)} · {a.nome_cliente}
                  </p>
                  <p className="text-sm text-white/50">
                    {a.servicos?.nome} · com {a.barbeiros?.nome}
                  </p>
                </button>
                <StatusBadge s={a.status} />
              </div>

              {aberto === a.id && (
                <div className="mt-4 space-y-4 border-t border-white/10 pt-4 text-sm">
                  <p className="text-white/70">
                    Cliente: <b className="text-white">{a.nome_cliente}</b> · Telefone:{' '}
                    <b className="text-white">{mascaraTelefone(a.telefone)}</b>
                  </p>
                  <p className="text-white/40">Agendado em {new Date(a.criado_em).toLocaleString('pt-BR')}</p>
                  <div className="flex flex-wrap gap-2">
                    {a.status !== 'confirmado' && (
                      <button className="btn btn-neon btn-sm" onClick={() => mudar(a, 'confirmado')}>
                        Confirmar
                      </button>
                    )}
                    {a.status === 'confirmado' && (
                      <button className="btn btn-dark btn-sm" onClick={() => mudar(a, 'concluido')}>
                        Marcar concluído
                      </button>
                    )}
                    {a.status !== 'cancelado' && (
                      <button className="btn btn-danger btn-sm" onClick={() => mudar(a, 'cancelado')}>
                        Cancelar
                      </button>
                    )}
                    <a
                      className="btn btn-dark btn-sm"
                      target="_blank"
                      rel="noreferrer"
                      href={`https://wa.me/55${apenasDigitos(a.telefone).replace(/^55/, '')}?text=${encodeURIComponent(
                        `Olá, ${a.nome_cliente.split(' ')[0]}! Aqui é da Arena Barber HG sobre seu horário em ${dataBR(a.data)} às ${hhmm(a.horario_inicio)}.`,
                      )}`}
                    >
                      WhatsApp do cliente
                    </a>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
