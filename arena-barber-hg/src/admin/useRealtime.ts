import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

export interface EventoAgendamento {
  tipo: 'INSERT' | 'UPDATE' | 'DELETE'
  novo: Record<string, unknown>
}

/** Escuta mudanças em agendamentos (a RLS garante que cada barbeiro só recebe os seus). */
export function useAgendamentosRealtime(aoMudar: (e: EventoAgendamento) => void) {
  const ref = useRef(aoMudar)
  ref.current = aoMudar

  useEffect(() => {
    const canal = supabase
      .channel(`agendamentos-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agendamentos' }, (p) => {
        ref.current({ tipo: p.eventType as EventoAgendamento['tipo'], novo: (p.new ?? {}) as Record<string, unknown> })
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(canal)
    }
  }, [])
}
