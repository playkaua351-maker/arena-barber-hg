import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { SITE, whatsappLink } from '../lib/config'
import { useBooking } from '../lib/booking-context'
import {
  apenasDigitos,
  brl,
  dataBR,
  dataLonga,
  duracaoTexto,
  hhmm,
  hojeISO,
  mascaraTelefone,
  precoTexto,
  semAcento,
  toISO,
} from '../lib/format'
import type { Barbeiro, Servico } from '../types'
import Calendar from './Calendar'
import { IconCheck, IconClock, IconWhatsApp } from './Icons'

const ETAPAS = ['Serviço', 'Barbeiro', 'Data', 'Horário', 'Seus dados', 'Confirmar']

interface Concluido {
  id: string
  servico: Servico
  barbeiro: Barbeiro
  data: string
  horario: string
  nome: string
}

export default function Booking() {
  const { barbeiroPre, nonce } = useBooking()

  const [servicos, setServicos] = useState<Servico[]>([])
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([])
  const [carregandoBase, setCarregandoBase] = useState(true)
  const [erroBase, setErroBase] = useState<string | null>(null)

  const [etapa, setEtapa] = useState(0)
  const [servico, setServico] = useState<Servico | null>(null)
  const [barbeiro, setBarbeiro] = useState<Barbeiro | null>(null)
  const [mes, setMes] = useState(() => {
    const [y, m] = hojeISO().split('-').map(Number)
    return new Date(y, m - 1, 1)
  })
  const [diasComVaga, setDiasComVaga] = useState<Set<string>>(new Set())
  const [carregandoDias, setCarregandoDias] = useState(false)
  const [data, setData] = useState<string | null>(null)
  const [horarios, setHorarios] = useState<string[]>([])
  const [carregandoHorarios, setCarregandoHorarios] = useState(false)
  const [horario, setHorario] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [concluido, setConcluido] = useState<Concluido | null>(null)

  // Carrega serviços e barbeiros ativos
  useEffect(() => {
    if (!supabaseConfigured) {
      setCarregandoBase(false)
      return
    }
    let vivo = true
    ;(async () => {
      const [s, b] = await Promise.all([
        supabase.from('servicos').select('*').eq('ativo', true).order('nome'),
        supabase.from('barbeiros').select('*').eq('ativo', true).order('nome'),
      ])
      if (!vivo) return
      if (s.error || b.error) setErroBase('Não foi possível carregar os dados do agendamento. Tente novamente em instantes.')
      setServicos((s.data as Servico[]) ?? [])
      setBarbeiros((b.data as Barbeiro[]) ?? [])
      setCarregandoBase(false)
    })()
    return () => {
      vivo = false
    }
  }, [])

  // Botões "Agendar com ..." pré-selecionam o barbeiro
  useEffect(() => {
    if (!barbeiroPre || barbeiros.length === 0) return
    const alvo = barbeiros.find((b) => semAcento(b.nome) === semAcento(barbeiroPre))
    if (alvo) {
      setBarbeiro(alvo)
      setData(null)
      setHorario(null)
    }
  }, [barbeiroPre, nonce, barbeiros])

  // Dias com vaga (consulta o banco)
  useEffect(() => {
    if (!barbeiro || !servico || etapa < 2) return
    let vivo = true
    setCarregandoDias(true)
    const ini = new Date(mes.getFullYear(), mes.getMonth(), 1)
    const fim = new Date(mes.getFullYear(), mes.getMonth() + 1, 0)
    supabase
      .rpc('dias_com_vagas', {
        p_barbeiro: barbeiro.id,
        p_servico: servico.id,
        p_inicio: toISO(ini),
        p_fim: toISO(fim),
      })
      .then(({ data: rows, error }) => {
        if (!vivo) return
        setCarregandoDias(false)
        if (error) {
          setErro('Não foi possível consultar as datas disponíveis.')
          return
        }
        setDiasComVaga(new Set((rows as { dia: string }[]).map((r) => r.dia)))
      })
    return () => {
      vivo = false
    }
  }, [barbeiro, servico, mes, etapa])

  const carregarHorarios = useCallback(async () => {
    if (!barbeiro || !servico || !data) return
    setCarregandoHorarios(true)
    const { data: rows, error } = await supabase.rpc('horarios_disponiveis', {
      p_barbeiro: barbeiro.id,
      p_servico: servico.id,
      p_data: data,
    })
    setCarregandoHorarios(false)
    if (error) {
      setErro('Não foi possível consultar os horários.')
      return
    }
    setHorarios((rows as { horario: string }[]).map((r) => hhmm(r.horario)))
  }, [barbeiro, servico, data])

  useEffect(() => {
    if (etapa === 3) carregarHorarios()
  }, [etapa, carregarHorarios])

  const telefoneOk = apenasDigitos(telefone).length >= 10
  const nomeOk = nome.trim().length >= 3

  const podeAvancar = useMemo(() => {
    switch (etapa) {
      case 0:
        return !!servico
      case 1:
        return !!barbeiro
      case 2:
        return !!data
      case 3:
        return !!horario
      case 4:
        return nomeOk && telefoneOk
      default:
        return false
    }
  }, [etapa, servico, barbeiro, data, horario, nomeOk, telefoneOk])

  const avancar = () => {
    setErro(null)
    setEtapa((e) => Math.min(5, e + 1))
  }
  const voltar = () => {
    setErro(null)
    setEtapa((e) => Math.max(0, e - 1))
  }

  const confirmar = async () => {
    if (!servico || !barbeiro || !data || !horario) return
    setEnviando(true)
    setErro(null)
    const { data: id, error } = await supabase.rpc('criar_agendamento', {
      p_nome: nome.trim(),
      p_telefone: apenasDigitos(telefone),
      p_barbeiro: barbeiro.id,
      p_servico: servico.id,
      p_data: data,
      p_horario: horario,
    })
    setEnviando(false)
    if (error) {
      setErro(error.message || 'Não foi possível concluir o agendamento.')
      // O horário pode ter sido tomado por outra pessoa: volta e atualiza a lista
      setHorario(null)
      setEtapa(3)
      carregarHorarios()
      return
    }
    setConcluido({ id: id as string, servico, barbeiro, data, horario, nome: nome.trim() })
  }

  const reiniciar = () => {
    setConcluido(null)
    setEtapa(0)
    setServico(null)
    setBarbeiro(null)
    setData(null)
    setHorario(null)
    setNome('')
    setTelefone('')
    setErro(null)
  }

  /* ----------------------------- renderização ----------------------------- */

  const wrapper = (conteudo: React.ReactNode) => (
    <section id="agendar" className="relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-neon/60 to-transparent" />
      <div className="section">
        <div className="reveal mb-12 text-center">
          <span className="eyebrow">Agendamento online</span>
          <h2 className="font-title text-4xl sm:text-6xl">
            Agende seu <span className="text-neon">horário</span>
          </h2>
        </div>
        <div className="mx-auto max-w-3xl">{conteudo}</div>
      </div>
    </section>
  )

  if (!supabaseConfigured) {
    return wrapper(
      <div className="card p-8 text-center">
        <p className="text-white/70">O agendamento online está sendo configurado. Enquanto isso, fale conosco pelo WhatsApp.</p>
        <a href={whatsappLink('Olá! Gostaria de agendar um horário.')} target="_blank" rel="noreferrer" className="btn btn-neon mt-6">
          <IconWhatsApp /> Chamar no WhatsApp
        </a>
      </div>,
    )
  }

  if (carregandoBase) {
    return wrapper(<div className="card animate-pulse p-16 text-center text-white/40">Carregando…</div>)
  }

  if (erroBase || servicos.length === 0 || barbeiros.length === 0) {
    return wrapper(
      <div className="card p-8 text-center">
        <p className="text-white/70">
          {erroBase ?? 'Os serviços para agendamento online ainda estão sendo cadastrados. Fale conosco pelo WhatsApp.'}
        </p>
        <a href={whatsappLink('Olá! Gostaria de agendar um horário.')} target="_blank" rel="noreferrer" className="btn btn-neon mt-6">
          <IconWhatsApp /> Chamar no WhatsApp
        </a>
      </div>,
    )
  }

  if (concluido) {
    const msg =
      `Olá! Acabei de agendar pelo site da ${SITE.nome}.\n` +
      `Nome: ${concluido.nome}\nServiço: ${concluido.servico.nome}\nBarbeiro: ${concluido.barbeiro.nome}\n` +
      `Data: ${dataBR(concluido.data)} às ${concluido.horario}`
    return wrapper(
      <div className="card border-neon/50 p-8 text-center shadow-neon sm:p-12">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-neon text-ink shadow-neon-lg">
          <IconCheck width={40} height={40} />
        </div>
        <h3 className="font-title mt-6 text-4xl">Agendamento confirmado!</h3>
        <p className="mt-3 text-white/70">
          {concluido.nome.split(' ')[0]}, seu horário com <b className="text-neon">{concluido.barbeiro.nome}</b> está reservado.
        </p>
        <dl className="mx-auto mt-8 grid max-w-sm gap-3 rounded-2xl bg-ink p-5 text-left text-sm">
          <Linha t="Serviço" v={concluido.servico.nome} />
          <Linha t="Data" v={`${dataLonga(concluido.data)}`} />
          <Linha t="Horário" v={concluido.horario} />
          <Linha t="Valor" v={precoTexto(concluido.servico.preco)} />
        </dl>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <a href={whatsappLink(msg)} target="_blank" rel="noreferrer" className="btn btn-neon">
            <IconWhatsApp /> Confirmar pelo WhatsApp
          </a>
          <button className="btn btn-dark" onClick={reiniciar}>
            Novo agendamento
          </button>
        </div>
      </div>,
    )
  }

  return wrapper(
    <div className="card p-5 sm:p-8">
      {/* Indicador de etapas */}
      <ol className="mb-8 flex items-center justify-between gap-1" aria-label="Etapas do agendamento">
        {ETAPAS.map((t, i) => (
          <li key={t} className="flex flex-1 flex-col items-center gap-1.5">
            <span
              className={`grid h-8 w-8 place-items-center rounded-full border text-sm font-bold transition ${
                i < etapa
                  ? 'border-neon bg-neon text-ink'
                  : i === etapa
                    ? 'border-neon text-neon shadow-neon'
                    : 'border-white/15 text-white/30'
              }`}
            >
              {i < etapa ? <IconCheck width={16} height={16} /> : i + 1}
            </span>
            <span className={`hidden text-[11px] uppercase tracking-wider sm:block ${i === etapa ? 'text-neon' : 'text-white/30'}`}>{t}</span>
          </li>
        ))}
      </ol>

      {erro && (
        <div role="alert" className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </div>
      )}

      {etapa === 0 && (
        <div>
          <h3 className="font-title mb-5 text-2xl">1 · Escolha o serviço</h3>
          <div className="grid gap-3">
            {servicos.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setServico(s)
                  setData(null)
                  setHorario(null)
                }}
                className={`rounded-xl border p-4 text-left transition ${
                  servico?.id === s.id ? 'border-neon bg-neon/10 shadow-neon' : 'border-white/10 hover:border-neon/50'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-display text-2xl font-bold uppercase italic">{s.nome}</p>
                    {s.descricao && <p className="mt-1 text-sm text-white/55">{s.descricao}</p>}
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-white/45">
                      <IconClock width={14} height={14} /> {duracaoTexto(s.duracao_minutos)}
                    </p>
                  </div>
                  {s.preco != null && (
                    <span className="shrink-0 font-display text-2xl font-extrabold text-neon">{brl(s.preco)}</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {etapa === 1 && (
        <div>
          <h3 className="font-title mb-5 text-2xl">2 · Escolha o barbeiro</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {barbeiros.map((b) => (
              <button
                key={b.id}
                onClick={() => {
                  setBarbeiro(b)
                  setData(null)
                  setHorario(null)
                }}
                className={`rounded-xl border p-6 text-center transition ${
                  barbeiro?.id === b.id ? 'border-neon bg-neon/10 shadow-neon' : 'border-white/10 hover:border-neon/50'
                }`}
              >
                <p className="font-title text-4xl">{b.nome}</p>
                <p className="mt-1 text-xs uppercase tracking-widest text-white/40">Agenda própria</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {etapa === 2 && (
        <div>
          <h3 className="font-title mb-1 text-2xl">3 · Escolha a data</h3>
          <p className="mb-5 text-sm text-white/50">
            Agenda de <b className="text-white">{barbeiro?.nome}</b>. Só aparecem dias com horários livres.
          </p>
          <Calendar
            mes={mes}
            onMesChange={setMes}
            selecionado={data}
            onSelecionar={(d) => {
              setData(d)
              setHorario(null)
            }}
            habilitado={(iso) => diasComVaga.has(iso)}
            carregando={carregandoDias}
          />
          {!carregandoDias && diasComVaga.size === 0 && (
            <p className="mt-4 text-center text-sm text-white/50">
              Nenhum dia liberado neste mês. Tente outro mês ou fale conosco pelo WhatsApp.
            </p>
          )}
        </div>
      )}

      {etapa === 3 && (
        <div>
          <h3 className="font-title mb-1 text-2xl">4 · Escolha o horário</h3>
          <p className="mb-5 text-sm capitalize text-white/50">
            {data && dataLonga(data)} · {barbeiro?.nome}
          </p>
          {carregandoHorarios ? (
            <p className="animate-pulse py-10 text-center text-white/40">Consultando horários…</p>
          ) : horarios.length === 0 ? (
            <p className="rounded-xl bg-white/5 p-6 text-center text-white/60">
              Não há mais horários livres neste dia. Volte e escolha outra data.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {horarios.map((h) => (
                <button
                  key={h}
                  onClick={() => setHorario(h)}
                  className={`rounded-xl border py-3 font-display text-xl font-bold transition ${
                    horario === h ? 'border-neon bg-neon text-ink shadow-neon' : 'border-white/10 hover:border-neon/60 hover:text-neon'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {etapa === 4 && (
        <div>
          <h3 className="font-title mb-5 text-2xl">5 · Seus dados</h3>
          <div className="grid gap-4">
            <div>
              <label className="label" htmlFor="nome">
                Nome completo
              </label>
              <input
                id="nome"
                className="input"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                autoComplete="name"
                maxLength={120}
                placeholder="Seu nome e sobrenome"
              />
            </div>
            <div>
              <label className="label" htmlFor="tel">
                Telefone / WhatsApp
              </label>
              <input
                id="tel"
                className="input"
                value={telefone}
                onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
                autoComplete="tel-national"
                inputMode="tel"
                placeholder="(24) 99999-9999"
              />
            </div>
          </div>
        </div>
      )}

      {etapa === 5 && servico && barbeiro && data && horario && (
        <div>
          <h3 className="font-title mb-5 text-2xl">6 · Confirme seu agendamento</h3>
          <dl className="grid gap-3 rounded-2xl bg-ink p-5 text-sm">
            <Linha t="Nome" v={nome.trim()} />
            <Linha t="Telefone" v={telefone} />
            <Linha t="Serviço" v={`${servico.nome} (${duracaoTexto(servico.duracao_minutos)})`} />
            <Linha t="Barbeiro" v={barbeiro.nome} />
            <Linha t="Data" v={dataLonga(data)} />
            <Linha t="Horário" v={horario} />
            <Linha t="Valor" v={precoTexto(servico.preco)} destaque />
          </dl>
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        <button className="btn btn-dark btn-sm" onClick={voltar} disabled={etapa === 0 || enviando}>
          Voltar
        </button>
        {etapa < 5 ? (
          <button className="btn btn-neon" onClick={avancar} disabled={!podeAvancar}>
            Continuar
          </button>
        ) : (
          <button className="btn btn-neon" onClick={confirmar} disabled={enviando}>
            {enviando ? 'Confirmando…' : 'Confirmar agendamento'}
          </button>
        )}
      </div>
    </div>,
  )
}

function Linha({ t, v, destaque }: { t: string; v: string; destaque?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-white/5 pb-2 last:border-0 last:pb-0">
      <dt className="text-white/45">{t}</dt>
      <dd className={`text-right capitalize ${destaque ? 'font-display text-2xl font-extrabold text-neon' : 'font-semibold'}`}>{v}</dd>
    </div>
  )
}
