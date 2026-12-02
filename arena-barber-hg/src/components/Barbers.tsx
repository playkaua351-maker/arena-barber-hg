import { BARBEIROS_UI } from '../lib/config'
import { useBooking } from '../lib/booking-context'
import { IconArrow } from './Icons'

export default function Barbers() {
  const { abrirAgendamento } = useBooking()

  return (
    <section id="barbeiros" className="relative bg-graphite/40">
      <div className="section">
        <div className="reveal mb-14 text-center">
          <span className="eyebrow">Time</span>
          <h2 className="font-title text-4xl sm:text-6xl">
            Nossos <span className="text-neon">barbeiros</span>
          </h2>
        </div>

        <div className="mx-auto grid max-w-4xl gap-8 sm:grid-cols-2">
          {BARBEIROS_UI.map((b) => (
            <article
              key={b.chave}
              className="reveal group relative overflow-hidden rounded-3xl border border-white/10 bg-graphite transition duration-500 hover:-translate-y-2 hover:border-neon/60 hover:shadow-neon"
            >
              <div className="relative aspect-[4/5] overflow-hidden">
                <img
                  src={b.foto}
                  alt={`Barbeiro ${b.nome}`}
                  loading="lazy"
                  style={{ objectPosition: b.posicao }}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-graphite via-graphite/10 to-transparent" />
                <span className="font-title absolute right-4 top-3 text-6xl text-white/10">{b.numero}</span>
              </div>
              <div className="relative -mt-16 p-6">
                <p className="font-display text-sm font-bold uppercase italic tracking-[0.3em] text-neon">
                  Barbeiro {b.numero}
                </p>
                <h3 className="font-title mt-1 text-5xl">{b.nome}</h3>
                <button className="btn btn-neon mt-6 w-full" onClick={() => abrirAgendamento(b.nome)}>
                  Agendar com {b.nome} <IconArrow width={20} height={20} />
                </button>
              </div>
            </article>
          ))}
        </div>
        <p className="reveal mt-8 text-center text-sm text-white/40">Cada barbeiro possui a sua própria agenda.</p>
      </div>
    </section>
  )
}
