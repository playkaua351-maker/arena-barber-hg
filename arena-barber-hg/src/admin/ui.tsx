import type { StatusAgendamento } from '../types'

export function StatusBadge({ s }: { s: StatusAgendamento }) {
  const cor =
    s === 'confirmado'
      ? 'border-neon/50 bg-neon/10 text-neon'
      : s === 'cancelado'
        ? 'border-red-500/40 bg-red-500/10 text-red-400'
        : 'border-white/20 bg-white/5 text-white/70'
  return <span className={`rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${cor}`}>{s}</span>
}
