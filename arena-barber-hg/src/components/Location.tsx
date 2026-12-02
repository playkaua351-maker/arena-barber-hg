import { MAPS_EMBED, MAPS_ROTA, SITE, whatsappLink } from '../lib/config'
import { IconArrow, IconInstagram, IconPin, IconWhatsApp } from './Icons'

export default function Location() {
  return (
    <section id="contato" className="relative bg-graphite/40">
      <div className="section">
        <div className="reveal mb-12 text-center">
          <span className="eyebrow">Localização</span>
          <h2 className="font-title text-4xl sm:text-6xl">
            Venha nos <span className="text-neon">visitar</span>
          </h2>
        </div>

        <div className="grid gap-8 lg:grid-cols-5">
          <div className="reveal card flex flex-col justify-between p-7 lg:col-span-2">
            <div>
              <h3 className="font-title text-3xl">{SITE.nome}</h3>
              <p className="mt-5 flex items-start gap-3 text-white/80">
                <IconPin className="mt-1 shrink-0 text-neon" />
                <span>
                  {SITE.enderecoLinha2.split(',')[0]}, {SITE.enderecoLinha1}
                  <br />
                  Angra dos Reis – RJ
                </span>
              </p>
              <p className="mt-4 flex items-center gap-3 text-white/80">
                <IconInstagram className="shrink-0 text-neon" /> @{SITE.instagramUser}
              </p>
              <p className="mt-4 flex items-center gap-3 text-white/80">
                <IconWhatsApp className="shrink-0 text-neon" /> {SITE.whatsappExibicao}
              </p>
            </div>

            <div className="mt-8 grid gap-3">
              <a href={SITE.instagramUrl} target="_blank" rel="noreferrer" className="btn btn-dark">
                <IconInstagram /> Abrir Instagram
              </a>
              <a href={whatsappLink('Olá! Vim pelo site da Arena Barber HG.')} target="_blank" rel="noreferrer" className="btn btn-dark">
                <IconWhatsApp /> Conversar no WhatsApp
              </a>
              <a href={MAPS_ROTA} target="_blank" rel="noreferrer" className="btn btn-neon">
                Como chegar <IconArrow width={20} height={20} />
              </a>
            </div>
          </div>

          <div className="reveal overflow-hidden rounded-2xl border border-neon/40 shadow-neon lg:col-span-3">
            <iframe
              title="Mapa da Arena Barber HG"
              src={MAPS_EMBED}
              className="h-[360px] w-full border-0 grayscale invert-[.92] contrast-[.9] hue-rotate-[180deg] sm:h-[460px] lg:h-full lg:min-h-[420px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </section>
  )
}
