import { CORTES } from '../lib/config'

export default function About() {
  return (
    <section id="sobre" className="section">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div className="reveal">
          <span className="eyebrow">Sobre nós</span>
          <h2 className="font-title text-4xl leading-none sm:text-6xl">
            Bem-vindo à <span className="text-neon">Arena Barber HG</span>
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
            Na Arena Barber HG, cada detalhe importa. Nosso compromisso é oferecer qualidade, estilo e
            atendimento diferenciado, valorizando a personalidade de cada cliente.
          </p>
          <div className="mt-8 flex items-center gap-4">
            <div className="h-[2px] w-16 bg-neon shadow-neon" />
            <span className="font-display text-lg font-bold uppercase italic tracking-[0.25em] text-white/50">
              Monsuaba · Angra dos Reis
            </span>
          </div>
        </div>

        {/* Mosaico com fotos reais */}
        <div className="reveal grid grid-cols-2 gap-4">
          <div className="space-y-4">
            <figure className="group overflow-hidden rounded-2xl border border-white/10">
              <img
                src={CORTES[0].src}
                alt={CORTES[0].alt}
                loading="lazy"
                className="aspect-[3/4] w-full object-cover transition duration-700 group-hover:scale-110"
              />
            </figure>
            <figure className="group overflow-hidden rounded-2xl border border-neon/40 shadow-neon">
              <img
                src={CORTES[2].src}
                alt={CORTES[2].alt}
                loading="lazy"
                className="aspect-square w-full object-cover transition duration-700 group-hover:scale-110"
              />
            </figure>
          </div>
          <figure className="group mt-10 overflow-hidden rounded-2xl border border-white/10">
            <img
              src={CORTES[1].src}
              alt={CORTES[1].alt}
              loading="lazy"
              className="aspect-[3/5] h-full w-full object-cover transition duration-700 group-hover:scale-110"
            />
          </figure>
        </div>
      </div>
    </section>
  )
}
