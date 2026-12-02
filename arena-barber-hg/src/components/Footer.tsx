import { SITE, whatsappLink } from '../lib/config'
import { IconInstagram, IconPin, IconWhatsApp } from './Icons'

export default function Footer() {
  return (
    <footer className="border-t border-neon/30 bg-ink">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <img src="/images/logo.png" alt="Arena Barber HG" className="h-16 w-16 rounded-full" />
            <span className="font-title text-2xl leading-none">
              Arena <span className="text-neon">Barber</span> HG
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm text-white/50">Seu estilo, nossa marca. Muito mais que um corte. Uma experiência.</p>
        </div>

        <div>
          <h4 className="font-title mb-4 text-lg text-neon">Contato</h4>
          <ul className="space-y-3 text-sm text-white/70">
            <li>
              <a href={SITE.instagramUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-neon">
                <IconInstagram width={18} height={18} /> @{SITE.instagramUser}
              </a>
            </li>
            <li>
              <a href={whatsappLink()} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-neon">
                <IconWhatsApp width={18} height={18} /> {SITE.whatsappExibicao}
              </a>
            </li>
            <li className="flex items-start gap-2">
              <IconPin width={18} height={18} className="mt-0.5 shrink-0" />
              <span>
                {SITE.enderecoLinha1}
                <br />
                {SITE.enderecoLinha2}
              </span>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-title mb-4 text-lg text-neon">Navegação</h4>
          <ul className="grid grid-cols-2 gap-3 text-sm text-white/70">
            {[
              ['#inicio', 'Início'],
              ['#sobre', 'Sobre'],
              ['#barbeiros', 'Barbeiros'],
              ['#galeria', 'Galeria'],
              ['#agendar', 'Agendar'],
              ['#contato', 'Contato'],
            ].map(([href, t]) => (
              <li key={href}>
                <a href={href} className="hover:text-neon">
                  {t}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 px-5 py-5 text-center text-xs text-white/40">
        © {new Date().getFullYear()} Arena Barber HG. Todos os direitos reservados.
      </div>
    </footer>
  )
}
