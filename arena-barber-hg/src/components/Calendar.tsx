import { useMemo } from 'react'
import { hojeISO, toISO } from '../lib/format'
import { IconChevron } from './Icons'

interface Props {
  /** Primeiro dia do mês exibido */
  mes: Date
  onMesChange: (d: Date) => void
  selecionado: string | null
  onSelecionar: (iso: string) => void
  /** Retorna true se o dia pode ser clicado */
  habilitado: (iso: string) => boolean
  /** Classe extra para marcar o dia (ex.: pontinhos no admin) */
  marcador?: (iso: string) => string | undefined
  carregando?: boolean
  /** Meses permitidos à frente do mês atual (padrão 3) */
  mesesAFrente?: number
  /** Permite navegar para meses passados (admin) */
  permitirPassado?: boolean
}

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export default function Calendar({
  mes,
  onMesChange,
  selecionado,
  onSelecionar,
  habilitado,
  marcador,
  carregando,
  mesesAFrente = 3,
  permitirPassado = false,
}: Props) {
  const hoje = hojeISO()
  const [hy, hm] = hoje.split('-').map(Number)
  const mesAtual = new Date(hy, hm - 1, 1)

  const celulas = useMemo(() => {
    const y = mes.getFullYear()
    const m = mes.getMonth()
    const offset = new Date(y, m, 1).getDay()
    const total = new Date(y, m + 1, 0).getDate()
    const arr: (string | null)[] = Array(offset).fill(null)
    for (let d = 1; d <= total; d++) arr.push(toISO(new Date(y, m, d)))
    return arr
  }, [mes])

  const podeVoltar = permitirPassado || mes.getTime() > mesAtual.getTime()
  const limite = new Date(mesAtual.getFullYear(), mesAtual.getMonth() + mesesAFrente, 1)
  const podeAvancar = mes.getTime() < limite.getTime()

  const titulo = mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  return (
    <div className="card p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <button
          className="rounded-lg p-2 text-neon transition hover:bg-neon/10 disabled:opacity-25"
          disabled={!podeVoltar}
          onClick={() => onMesChange(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}
          aria-label="Mês anterior"
        >
          <IconChevron dir="left" />
        </button>
        <h4 className="font-title text-xl capitalize">
          {titulo}
          {carregando && <span className="ml-2 inline-block h-2 w-2 animate-pulse rounded-full bg-neon" />}
        </h4>
        <button
          className="rounded-lg p-2 text-neon transition hover:bg-neon/10 disabled:opacity-25"
          disabled={!podeAvancar}
          onClick={() => onMesChange(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}
          aria-label="Próximo mês"
        >
          <IconChevron />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {SEMANA.map((s, i) => (
          <span key={i} className="pb-1 text-xs font-semibold text-white/40">
            {s}
          </span>
        ))}
        {celulas.map((iso, i) => {
          if (!iso) return <span key={`v${i}`} />
          const passado = !permitirPassado && iso < hoje
          const ok = !passado && habilitado(iso)
          const sel = iso === selecionado
          return (
            <button
              key={iso}
              type="button"
              disabled={!ok}
              onClick={() => onSelecionar(iso)}
              aria-pressed={sel}
              aria-label={iso}
              className={`relative aspect-square rounded-lg text-sm font-semibold transition ${
                sel
                  ? 'bg-neon text-ink shadow-neon'
                  : ok
                    ? 'bg-white/5 text-white hover:bg-neon/20 hover:text-neon'
                    : 'cursor-not-allowed text-white/20'
              } ${iso === hoje && !sel ? 'ring-1 ring-neon/60' : ''} ${marcador?.(iso) ?? ''}`}
            >
              {Number(iso.slice(8))}
            </button>
          )
        })}
      </div>
    </div>
  )
}
