import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import Calendar from '../components/Calendar'
import { addDias, dataLonga, fromISO, hhmm, hojeISO, toISO } from '../lib/format'
import type { Agendamento, Barbeiro, Disponibilidade as Disp } from '../types'
import { useAuth } from './auth'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export default function Disponibilidade() {
  const { barbeiroId: meuId } = useAuth()
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([])
  const [barbeiroId, setBarbeiroId] = useState('')
  const [mes, setMes] = useState(() => {
    const [y, m] = hojeISO().split('-').map(Number)
    return new Date(y, m - 1, 1)
  })
  const [dia, setDia] = useState<string | null>(null)
  const [regs, setRegs] = useState<Disp[]>([])
  const [ags, setAgs] = useState<Agendamento[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  // formulários do dia
  const [ini, setIni] = useState('09:00')
  const [fim, setFim] = useState('18:00')
  const [bIni, setBIni] = useState('12:00')
  const [bFim, setBFim] = useState('13:00')

  // liberar vários dias
  const [loteDe, setLoteDe] = useState(hojeISO())
  const [loteAte, setLoteAte] = useState(addDias(hojeISO(), 30))
  const [loteIni, setLoteIni] = useState('09:00')
  const [loteFim, setLoteFim] = useState('18:00')
  const [loteDias, setLoteDias] = useState<number[]>([1, 2, 3, 4, 5, 6])

  useEffect(() => {
    supabase
      .from('barbeiros')
      .select('*')
      .order('nome')
      .then(({ data }) => {
        const b = ((data as Barbeiro[]) ?? []).filter((x) => !meuId || x.id === meuId)
        setBarbeiros(b)
        if (b[0]) setBarbeiroId(b[0].id)
      })
  }, [meuId])

  const carregar = useCallback(async () => {
    if (!barbeiroId) return
    const de = toISO(new Date(mes.getFullYear(), mes.getMonth(), 1))
    const ate = toISO(new Date(mes.getFullYear(), mes.getMonth() + 1, 0))
    const [d, a] = await Promise.all([
      supabase.from('disponibilidade').select('*').eq('barbeiro_id', barbeiroId).gte('data', de).lte('data', ate).order('horario_inicio'),
      supabase
        .from('agendamentos')
        .select('*, servicos(nome), barbeiros(nome)')
        .eq('barbeiro_id', barbeiroId)
        .neq('status', 'cancelado')
        .gte('data', de)
        .lte('data', ate)
        .order('horario_inicio'),
    ])
    if (d.error || a.error) setErro('Não foi possível carregar a agenda.')
    setRegs((d.data as Disp[]) ?? [])
    setAgs((a.data as unknown as Agendamento[]) ?? [])
  }, [barbeiroId, mes])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const porDia = useMemo(() => {
    const m = new Map<string, { abre: boolean; bloqueia: boolean; reservas: number }>()
    for (const r of regs) {
      const x = m.get(r.data) ?? { abre: false, bloqueia: false, reservas: 0 }
      if (r.disponivel) x.abre = true
      else x.bloqueia = true
      m.set(r.data, x)
    }
    for (const a of ags) {
      const x = m.get(a.data) ?? { abre: false, bloqueia: false, reservas: 0 }
      x.reservas++
      m.set(a.data, x)
    }
    return m
  }, [regs, ags])

  const marcador = (iso: string) => {
    const x = porDia.get(iso)
    if (!x) return undefined
    if (x.bloqueia && !x.abre) return 'ring-1 ring-red-500/60 !text-red-300'
    if (x.abre) return 'ring-1 ring-neon/60 !text-neon'
    return undefined
  }

  const regsDia = regs.filter((r) => r.data === dia)
  const agsDia = ags.filter((a) => a.data === dia)

  const executar = async (fn: () => PromiseLike<{ error: unknown }>, ok?: string) => {
    setErro(null)
    setAviso(null)
    const { error } = await fn()
    if (error) return setErro('Não foi possível salvar a alteração.')
    if (ok) setAviso(ok)
    void carregar()
  }

  const validaFaixa = (a: string, b: string) => {
    if (!a || !b || b <= a) {
      setErro('O horário final precisa ser depois do inicial.')
      return false
    }
    return true
  }

  const liberar = () => {
    if (!dia || !validaFaixa(ini, fim)) return
    void executar(
      () => supabase.from('disponibilidade').insert({ barbeiro_id: barbeiroId, data: dia, horario_inicio: ini, horario_fim: fim, disponivel: true }),
      'Horário liberado.',
    )
  }

  const bloquear = () => {
    if (!dia || !validaFaixa(bIni, bFim)) return
    void executar(
      () => supabase.from('disponibilidade').insert({ barbeiro_id: barbeiroId, data: dia, horario_inicio: bIni, horario_fim: bFim, disponivel: false }),
      'Horário bloqueado.',
    )
  }

  const bloquearDia = () => {
    if (!dia) return
    void executar(
      () => supabase.from('disponibilidade').insert({ barbeiro_id: barbeiroId, data: dia, horario_inicio: '00:00', horario_fim: '23:59', disponivel: false }),
      'Dia bloqueado.',
    )
  }

  const remover = (id: string) => void executar(() => supabase.from('disponibilidade').delete().eq('id', id))

  const limparDia = () => {
    if (!dia || !window.confirm('Remover todas as liberações e bloqueios deste dia? (Agendamentos existentes não são apagados.)')) return
    void executar(() => supabase.from('disponibilidade').delete().eq('barbeiro_id', barbeiroId).eq('data', dia))
  }

  const liberarLote = async () => {
    if (!validaFaixa(loteIni, loteFim)) return
    if (loteAte < loteDe) return setErro('A data final precisa ser depois da inicial.')
    if (loteDias.length === 0) return setErro('Selecione ao menos um dia da semana.')
    const linhas: Omit<Disp, 'id'>[] = []
    for (let d = loteDe, i = 0; d <= loteAte && i < 370; d = addDias(d, 1), i++) {
      if (!loteDias.includes(fromISO(d).getDay())) continue
      linhas.push({ barbeiro_id: barbeiroId, data: d, horario_inicio: loteIni, horario_fim: loteFim, disponivel: true })
    }
    if (linhas.length === 0) return setErro('Nenhum dia no período corresponde aos dias da semana escolhidos.')
    if (!window.confirm(`Liberar ${linhas.length} dia(s) para ${barbeiros.find((b) => b.id === barbeiroId)?.nome}, das ${loteIni} às ${loteFim}?`)) return
    await executar(() => supabase.from('disponibilidade').insert(linhas), `${linhas.length} dia(s) liberado(s).`)
  }

  const nomeBarbeiro = barbeiros.find((b) => b.id === barbeiroId)?.nome

  return (
    <div className="space-y-8">
      <h1 className="font-title text-4xl">Disponibilidade</h1>

      <div className={`card p-4 ${barbeiros.length <= 1 ? 'hidden' : ''}`}>
        <label className="label">Barbeiro</label>
        <div className="flex gap-2">
          {barbeiros.map((b) => (
            <button
              key={b.id}
              onClick={() => {
                setBarbeiroId(b.id)
                setDia(null)
              }}
              className={`btn btn-sm flex-1 sm:flex-none ${b.id === barbeiroId ? 'btn-neon' : 'btn-dark'}`}
            >
              {b.nome}
            </button>
          ))}
        </div>
      </div>

      {erro && <p role="alert" className="text-red-400">{erro}</p>}
      {aviso && <p className="text-neon">{aviso}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <Calendar
            mes={mes}
            onMesChange={setMes}
            selecionado={dia}
            onSelecionar={setDia}
            habilitado={() => true}
            marcador={marcador}
            mesesAFrente={12}
            permitirPassado
          />
          <p className="mt-3 flex flex-wrap gap-4 text-xs text-white/50">
            <span><span className="mr-1 inline-block h-3 w-3 rounded border border-neon/60" />liberado</span>
            <span><span className="mr-1 inline-block h-3 w-3 rounded border border-red-500/60" />bloqueado</span>
          </p>
        </div>

        <div className="card space-y-5 p-5">
          {!dia ? (
            <p className="text-white/50">Selecione um dia no calendário para gerenciar a agenda de {nomeBarbeiro}.</p>
          ) : (
            <>
              <div>
                <h2 className="font-title text-2xl capitalize">{dataLonga(dia)}</h2>
                <p className="text-sm text-white/50">Agenda de {nomeBarbeiro}</p>
              </div>

              <div>
                <p className="label">Janelas e bloqueios</p>
                {regsDia.length === 0 ? (
                  <p className="text-sm text-white/40">Dia sem atendimento (nada liberado).</p>
                ) : (
                  <ul className="grid gap-2">
                    {regsDia.map((r) => (
                      <li key={r.id} className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${r.disponivel ? 'border-neon/40 text-neon' : 'border-red-500/40 text-red-300'}`}>
                        <span>
                          {r.disponivel ? 'Liberado' : 'Bloqueado'} · {hhmm(r.horario_inicio)}–{hhmm(r.horario_fim)}
                        </span>
                        <button className="text-white/50 hover:text-white" onClick={() => remover(r.id)} aria-label="Remover">
                          Remover
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <p className="label">Já reservados neste dia</p>
                {agsDia.length === 0 ? (
                  <p className="text-sm text-white/40">Nenhum agendamento.</p>
                ) : (
                  <ul className="grid gap-2 text-sm">
                    {agsDia.map((a) => (
                      <li key={a.id} className="rounded-lg bg-white/5 px-3 py-2">
                        {hhmm(a.horario_inicio)}–{hhmm(a.horario_fim)} · {a.nome_cliente} · {a.servicos?.nome}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Faixa titulo="Liberar horário" a={ini} b={fim} setA={setIni} setB={setFim} acao="Liberar" onClick={liberar} neon />
              <Faixa titulo="Bloquear horário (pausa/compromisso)" a={bIni} b={bFim} setA={setBIni} setB={setBFim} acao="Bloquear" onClick={bloquear} />

              <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
                <button className="btn btn-danger btn-sm" onClick={bloquearDia}>
                  Bloquear dia inteiro
                </button>
                <button className="btn btn-dark btn-sm" onClick={limparDia}>
                  Limpar o dia
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="card space-y-4 p-5">
        <h2 className="font-title text-2xl">Liberar vários dias de uma vez — {nomeBarbeiro}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label">De</label>
            <input type="date" className="input" value={loteDe} onChange={(e) => setLoteDe(e.target.value)} />
          </div>
          <div>
            <label className="label">Até</label>
            <input type="date" className="input" value={loteAte} onChange={(e) => setLoteAte(e.target.value)} />
          </div>
          <div>
            <label className="label">Das</label>
            <input type="time" className="input" value={loteIni} onChange={(e) => setLoteIni(e.target.value)} />
          </div>
          <div>
            <label className="label">Às</label>
            <input type="time" className="input" value={loteFim} onChange={(e) => setLoteFim(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {DIAS.map((n, i) => (
            <button
              key={n}
              type="button"
              onClick={() => setLoteDias((v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i]))}
              className={`btn btn-sm !px-4 ${loteDias.includes(i) ? 'btn-neon' : 'btn-dark'}`}
            >
              {n}
            </button>
          ))}
        </div>
        <button className="btn btn-neon btn-sm" onClick={liberarLote}>
          Liberar período
        </button>
        <p className="text-xs text-white/40">Os horários ficam disponíveis a cada 30 minutos dentro da janela, respeitando a duração do serviço escolhido pelo cliente.</p>
      </div>
    </div>
  )
}

function Faixa({
  titulo,
  a,
  b,
  setA,
  setB,
  acao,
  onClick,
  neon,
}: {
  titulo: string
  a: string
  b: string
  setA: (v: string) => void
  setB: (v: string) => void
  acao: string
  onClick: () => void
  neon?: boolean
}) {
  return (
    <div>
      <p className="label">{titulo}</p>
      <div className="flex flex-wrap items-center gap-2">
        <input type="time" className="input !w-auto" value={a} onChange={(e) => setA(e.target.value)} />
        <span className="text-white/40">às</span>
        <input type="time" className="input !w-auto" value={b} onChange={(e) => setB(e.target.value)} />
        <button className={`btn btn-sm ${neon ? 'btn-neon' : 'btn-danger'}`} onClick={onClick}>
          {acao}
        </button>
      </div>
    </div>
  )
}
