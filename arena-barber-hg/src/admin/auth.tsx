import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from '../lib/supabase'

interface AuthCtx {
  carregando: boolean
  session: Session | null
  /** administrador (dono): vê todos os barbeiros e gerencia serviços */
  isAdmin: boolean
  /** barbeiro vinculado a esta conta (null se for só administrador) */
  barbeiroId: string | null
  barbeiroNome: string | null
  /** tem acesso ao painel (administrador ou barbeiro) */
  isStaff: boolean
  entrar: (email: string, senha: string) => Promise<string | null>
  sair: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [barbeiroId, setBarbeiroId] = useState<string | null>(null)
  const [barbeiroNome, setBarbeiroNome] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)

  const verificarAcesso = async (s: Session | null) => {
    if (!s) {
      setIsAdmin(false)
      setBarbeiroId(null)
      setBarbeiroNome(null)
      return
    }
    const [a, b] = await Promise.all([supabase.rpc('is_admin'), supabase.rpc('meu_barbeiro_id')])
    setIsAdmin(a.data === true)
    const id = (b.data as string | null) ?? null
    setBarbeiroId(id)
    if (id) {
      const { data } = await supabase.from('barbeiros').select('nome').eq('id', id).maybeSingle()
      setBarbeiroNome((data as { nome: string } | null)?.nome ?? null)
    } else {
      setBarbeiroNome(null)
    }
  }

  useEffect(() => {
    if (!supabaseConfigured) {
      setCarregando(false)
      return
    }
    let vivo = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!vivo) return
      setSession(data.session)
      await verificarAcesso(data.session)
      if (vivo) setCarregando(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, s) => {
      setSession(s)
      // adia a chamada para fora do callback de auth (evita deadlock do supabase-js)
      setTimeout(() => void verificarAcesso(s), 0)
    })
    return () => {
      vivo = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const entrar = async (email: string, senha: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) return 'E-mail ou senha incorretos.'
    await verificarAcesso(data.session)
    return null
  }

  const sair = async () => {
    await supabase.auth.signOut()
    setIsAdmin(false)
    setBarbeiroId(null)
    setBarbeiroNome(null)
  }

  return (
    <Ctx.Provider
      value={{ carregando, session, isAdmin, barbeiroId, barbeiroNome, isStaff: isAdmin || barbeiroId !== null, entrar, sair }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth fora do AuthProvider')
  return c
}
