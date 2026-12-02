import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './auth'

export default function Login() {
  const { entrar, session, isStaff, carregando } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (!carregando && session && isStaff) return <Navigate to="/admin/agenda" replace />

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro(await entrar(email.trim(), senha))
    setEnviando(false)
  }

  return (
    <div className="grid min-h-screen place-items-center px-5">
      <form onSubmit={enviar} className="card w-full max-w-sm p-8 shadow-neon">
        <img src="/images/logo.png" alt="Arena Barber HG" className="mx-auto h-24 w-24 rounded-full" />
        <h1 className="font-title mt-5 text-center text-3xl">Painel dos barbeiros</h1>
        <div className="mt-6 grid gap-4">
          <div>
            <label className="label" htmlFor="email">
              E-mail
            </label>
            <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
          </div>
          <div>
            <label className="label" htmlFor="senha">
              Senha
            </label>
            <input id="senha" type="password" required className="input" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
          </div>
        </div>
        {erro && <p role="alert" className="mt-4 text-sm text-red-400">{erro}</p>}
        {session && !isStaff && !carregando && (
          <p role="alert" className="mt-4 text-sm text-red-400">Esta conta não está vinculada a um barbeiro.</p>
        )}
        <button className="btn btn-neon mt-6 w-full" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <a href="/" className="mt-4 block text-center text-sm text-white/40 hover:text-neon">
          ← Voltar ao site
        </a>
      </form>
    </div>
  )
}
