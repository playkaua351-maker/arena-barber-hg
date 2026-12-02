export const SITE = {
  nome: 'Arena Barber HG',
  slogan: 'Seu estilo, nossa marca.',
  enderecoLinha1: 'Rua Benedito Ferreira Jordão, 330',
  enderecoLinha2: 'Monsuaba, Angra dos Reis – RJ',
  enderecoBusca: 'Rua Benedito Ferreira Jordão, 330, Monsuaba, Angra dos Reis, RJ, Brasil',
  instagramUser: 'arena_barber_hg',
  instagramUrl: 'https://www.instagram.com/arena_barber_hg/',
  whatsappExibicao: '(24) 99333-8653',
  whatsappNumero: '5524993338653',
} as const

export const whatsappLink = (mensagem?: string) =>
  `https://wa.me/${SITE.whatsappNumero}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`

export const MAPS_EMBED = `https://www.google.com/maps?q=${encodeURIComponent(SITE.enderecoBusca)}&output=embed`
export const MAPS_ROTA = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(SITE.enderecoBusca)}`

/** Fotos dos barbeiros (as cartas são fixas; a agenda vem do banco pelo nome). */
export const BARBEIROS_UI = [
  { chave: 'henri', nome: 'Henri', foto: '/images/henri.webp', posicao: '50% 18%', numero: '01' },
  { chave: 'marcao', nome: 'Marcão', foto: '/images/marcao.webp', posicao: '50% 40%', numero: '02' },
] as const

export const CORTES = [
  { src: '/images/corte-1.webp', alt: 'Corte com desenho de bolinhas vermelhas e brancas' },
  { src: '/images/corte-2.webp', alt: 'Corte com textura xadrez e cabelo platinado' },
  { src: '/images/corte-3.webp', alt: 'Degradê com risquinhos laterais' },
] as const
