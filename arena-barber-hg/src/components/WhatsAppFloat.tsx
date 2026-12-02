import { whatsappLink } from '../lib/config'
import { IconWhatsApp } from './Icons'

export default function WhatsAppFloat() {
  return (
    <a
      href={whatsappLink('Olá! Vim pelo site da Arena Barber HG.')}
      target="_blank"
      rel="noreferrer"
      aria-label="Conversar pelo WhatsApp"
      className="fixed bottom-5 right-5 z-40 grid h-14 w-14 animate-pulseGlow place-items-center rounded-full bg-neon text-ink transition hover:scale-110"
    >
      <IconWhatsApp width={30} height={30} />
    </a>
  )
}
