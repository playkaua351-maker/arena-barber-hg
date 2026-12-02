import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

interface BookingCtx {
  /** Nome do barbeiro pré-selecionado pelos botões "Agendar com ..." */
  barbeiroPre: string | null
  /** Muda a cada clique, para o formulário reagir mesmo ao repetir o mesmo barbeiro */
  nonce: number
  abrirAgendamento: (nomeBarbeiro?: string) => void
}

const Ctx = createContext<BookingCtx | null>(null)

export function BookingProvider({ children }: { children: ReactNode }) {
  const [barbeiroPre, setBarbeiroPre] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  const abrirAgendamento = useCallback((nome?: string) => {
    setBarbeiroPre(nome ?? null)
    setNonce((n) => n + 1)
    document.getElementById('agendar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const value = useMemo(() => ({ barbeiroPre, nonce, abrirAgendamento }), [barbeiroPre, nonce, abrirAgendamento])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useBooking() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useBooking fora do BookingProvider')
  return c
}
