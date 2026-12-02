import { useEffect, useState } from 'react'
import { useBooking } from '../lib/booking-context'
import { IconClose, IconMenu } from './Icons'

const LINKS = [
  { href: '#inicio', rotulo: 'Início' },
  { href: '#sobre', rotulo: 'Sobre' },
  { href: '#barbeiros', rotulo: 'Barbeiros' },
  { href: '#galeria', rotulo: 'Galeria' },
  { href: '#contato', rotulo: 'Contato' },
]

export default function Header() {
  const [aberto, setAberto] = useState(false)
  const [rolou, setRolou] = useState(false)
  const { abrirAgendamento } = useBooking()

  useEffect(() => {
    const on = () => setRolou(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition duration-300 ${
        rolou || aberto ? 'border-b border-white/10 bg-ink/90 backdrop-blur-md' : 'bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between px-5 sm:px-8">
        <a href="#inicio" className="flex items-center gap-3" aria-label="Arena Barber HG – início">
          <img src="/images/logo.png" alt="" className="h-11 w-11 rounded-full" />
          <span className="font-title hidden text-xl leading-none sm:block">
            Arena <span className="text-neon">Barber</span> HG
          </span>
        </a>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Principal">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="font-display text-lg font-bold uppercase italic tracking-wider text-white/70 transition hover:text-neon"
            >
              {l.rotulo}
            </a>
          ))}
          <button className="btn btn-neon btn-sm" onClick={() => abrirAgendamento()}>
            Agendar
          </button>
        </nav>

        <button
          className="rounded-lg p-2 text-neon md:hidden"
          onClick={() => setAberto((v) => !v)}
          aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={aberto}
        >
          {aberto ? <IconClose width={28} height={28} /> : <IconMenu width={28} height={28} />}
        </button>
      </div>

      {aberto && (
        <nav className="flex flex-col gap-1 border-t border-white/10 px-5 pb-6 pt-3 md:hidden" aria-label="Menu móvel">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setAberto(false)}
              className="rounded-lg px-3 py-3 font-display text-2xl font-bold uppercase italic tracking-wider text-white/80 hover:bg-white/5 hover:text-neon"
            >
              {l.rotulo}
            </a>
          ))}
          <button
            className="btn btn-neon mt-3"
            onClick={() => {
              setAberto(false)
              abrirAgendamento()
            }}
          >
            Agendar horário
          </button>
        </nav>
      )}
    </header>
  )
}
