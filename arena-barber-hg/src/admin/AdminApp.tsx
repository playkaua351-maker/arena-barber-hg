import { useEffect, useRef, useState } from 'react'
import { NavLink, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { supabaseConfigured } from '../lib/supabase'
import { dataBR, hhmm } from '../lib/format'
import { registrarServiceWorker } from '../lib/push'
import { IconBell } from '../components/Icons'
import { AuthProvider, useAuth } from './auth'
import { useAgendamentosRealtime } from './useRealtime'
import PushToggle from './PushToggle'
import Login from './Login'
import Dashboard from './Dashboard'
import Agenda from './Agenda'
import Agendamentos from './Agendamentos'
import Disponibilidade from './Disponibilidade'
import Servicos from './Servicos'

function Layout() {
  const { sair, session, isAdmin, barbeiroNome } = useAuth()
  const [aviso, setAviso] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    void registrarServiceWorker()
  }, [])

  // Aviso dentro do painel quando chega um agendamento novo (com a aba aberta)
  useAgendamentosRealtime((e) => {
    if (e.tipo !== 'INSERT') return
    const n = e.novo as { nome_cliente?: string; data?: string; horario_inicio?: string }
    setAviso(`Novo agendamento: ${n.nome_cliente ?? 'cliente'} · ${n.data ? dataBR(n.data) : ''} às ${n.horario_inicio ? hhmm(n.horario_inicio) : ''}`)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAviso(null), 9000)
  })

  const link = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-lg px-4 py-2 font-display text-lg font-bold uppercase italic tracking-wider transition ${
      isActive ? 'bg-neon text-ink shadow-neon' : 'text-white/60 hover:text-neon'
    }`

  return (
    <div className="min-h-screen bg-ink">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <a href="/" className="flex items-center gap-3">
            <img src="/images/logo.png" alt="" className="h-10 w-10 rounded-full" />
            <span className="font-title hidden text-lg sm:block">
              Painel <span className="text-neon">{barbeiroNome ?? 'Arena'}</span>
            </span>
          </a>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-white/40 md:block">{session?.user.email}</span>
            <button className="btn btn-dark btn-sm" onClick={sair}>
              Sair
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3">
          <NavLink to="/admin/agenda" className={link}>
            Agenda
          </NavLink>
          <NavLink to="/admin" end className={link}>
            Resumo
          </NavLink>
          <NavLink to="/admin/agendamentos" className={link}>
            Agendamentos
          </NavLink>
          <NavLink to="/admin/disponibilidade" className={link}>
            Disponibilidade
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin/servicos" className={link}>
              Serviços
            </NavLink>
          )}
        </nav>
      </header>

      {aviso && (
        <div role="status" className="fixed inset-x-0 top-24 z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-2xl border border-neon bg-ink/95 px-4 py-3 shadow-neon-lg backdrop-blur">
          <IconBell className="shrink-0 text-neon" />
          <p className="text-sm font-semibold">{aviso}</p>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-8">
        <PushToggle />
        <Outlet />
      </main>
    </div>
  )
}

function Guard() {
  const { carregando, session, isStaff, sair } = useAuth()
  if (carregando) return <div className="grid min-h-screen place-items-center text-white/40">Carregando…</div>
  if (!session) return <Navigate to="/admin/login" replace />
  if (!isStaff)
    return (
      <div className="grid min-h-screen place-items-center px-5 text-center">
        <div className="card max-w-md p-8">
          <h1 className="font-title text-3xl">Acesso restrito</h1>
          <p className="mt-3 text-white/60">Esta conta não está vinculada a um barbeiro da Arena Barber HG.</p>
          <button className="btn btn-dark mt-6" onClick={sair}>
            Sair
          </button>
        </div>
      </div>
    )
  return <Layout />
}

function SomenteAdmin({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth()
  return isAdmin ? <>{children}</> : <Navigate to="/admin/agenda" replace />
}

export default function AdminApp() {
  if (!supabaseConfigured)
    return (
      <div className="grid min-h-screen place-items-center px-5 text-center">
        <p className="max-w-md text-white/60">
          Configure <code className="text-neon">VITE_SUPABASE_URL</code> e <code className="text-neon">VITE_SUPABASE_ANON_KEY</code> no arquivo .env.
        </p>
      </div>
    )
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<Login />} />
        <Route element={<Guard />}>
          <Route index element={<Dashboard />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="agendamentos" element={<Agendamentos />} />
          <Route path="disponibilidade" element={<Disponibilidade />} />
          <Route
            path="servicos"
            element={
              <SomenteAdmin>
                <Servicos />
              </SomenteAdmin>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/admin/agenda" replace />} />
      </Routes>
    </AuthProvider>
  )
}
