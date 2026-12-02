import { useBooking } from '../lib/booking-context'

export default function Hero() {
  const { abrirAgendamento } = useBooking()

  return (
    <section id="inicio" className="relative flex min-h-[100svh] items-center overflow-hidden pt-[68px]">
      {/* Foto real de trabalho como fundo */}
      <img
        src="/images/corte-3.webp"
        alt=""
        className="absolute inset-0 h-full w-full scale-110 object-cover object-[70%_30%] opacity-60"
        fetchPriority="high"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/70" />
      {/* Detalhes neon */}
      <div className="pointer-events-none absolute -left-32 top-1/3 h-72 w-72 rounded-full bg-neon/20 blur-[110px]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px overflow-hidden bg-neon/20">
        <div className="h-full w-1/3 animate-scan bg-gradient-to-r from-transparent via-neon to-transparent" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <div className="mb-8 w-fit animate-floaty">
          <img
            src="/images/logo.png"
            alt="Logo Arena Barber HG"
            className="rise h-36 w-36 rounded-full shadow-neon-lg sm:h-44 sm:w-44"
            style={{ animationDelay: '0.05s' }}
          />
        </div>
        <h1
          className="rise font-title max-w-3xl text-[3.4rem] leading-[0.95] sm:text-7xl md:text-8xl"
          style={{ animationDelay: '0.2s' }}
        >
          Seu estilo,
          <br />
          <span className="text-neon neon-text">nossa marca.</span>
        </h1>
        <p
          className="rise mt-6 max-w-xl text-lg text-white/75 sm:text-xl"
          style={{ animationDelay: '0.4s' }}
        >
          Muito mais que um corte. Uma experiência.
        </p>
        <div className="rise mt-10 flex flex-col gap-4 sm:flex-row" style={{ animationDelay: '0.6s' }}>
          <button className="btn btn-neon text-xl" onClick={() => abrirAgendamento()}>
            Agendar horário
          </button>
          <a href="#galeria" className="btn btn-ghost text-xl">
            Conheça nosso trabalho
          </a>
        </div>
      </div>
    </section>
  )
}
