import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CORTES } from '../lib/config'
import { IconChevron, IconClose } from './Icons'

/**
 * Galeria circular 3D: as fotos reais ficam em um anel que gira na horizontal.
 * Arraste, use as setas ou deixe girar sozinho. Clique na foto da frente para ampliar.
 * Com poucas fotos, o conjunto é repetido para o anel fechar sem lacunas.
 */
export default function Gallery() {
  const itens = useMemo(() => {
    const reps = Math.max(2, Math.ceil(6 / CORTES.length))
    return Array.from({ length: CORTES.length * reps }, (_, i) => ({ ...CORTES[i % CORTES.length], k: i }))
  }, [])
  const n = itens.length
  const passo = 360 / n

  const [rot, setRot] = useState(0)
  const [arrastando, setArrastando] = useState(false)
  const [pausado, setPausado] = useState(false)
  const [larg, setLarg] = useState(260)
  const [zoom, setZoom] = useState<number | null>(null)

  const inicio = useRef<{ x: number; rot: number } | null>(null)
  const moveuRef = useRef(false) // true se o último gesto foi um arrasto (não um clique)

  useEffect(() => {
    const ajusta = () => setLarg(window.innerWidth < 640 ? 190 : 260)
    ajusta()
    window.addEventListener('resize', ajusta)
    return () => window.removeEventListener('resize', ajusta)
  }, [])

  // Raio para os cartões se encostarem sem sobrepor
  const raio = Math.round((larg / 2 / Math.tan(Math.PI / n)) * 1.12)
  const alto = Math.round(larg * 1.3)

  const frente = ((Math.round(-rot / passo) % n) + n) % n

  const girar = useCallback((dir: 1 | -1) => setRot((r) => r - dir * passo), [passo])

  // Rotação automática suave
  useEffect(() => {
    if (pausado || arrastando || zoom !== null) return
    const t = setInterval(() => setRot((r) => r - passo), 3800)
    return () => clearInterval(t)
  }, [pausado, arrastando, zoom, passo])

  const irPara = (i: number) => {
    // menor caminho até o índice i
    const atual = Math.round(-rot / passo)
    let delta = i - (((atual % n) + n) % n)
    if (delta > n / 2) delta -= n
    if (delta < -n / 2) delta += n
    setRot(-(atual + delta) * passo)
  }

  const onDown = (e: React.PointerEvent) => {
    inicio.current = { x: e.clientX, rot }
    moveuRef.current = false
  }
  const onMove = (e: React.PointerEvent) => {
    const s = inicio.current
    if (!s) return
    const dx = e.clientX - s.x
    if (!moveuRef.current) {
      if (Math.abs(dx) < 6) return
      // só captura o ponteiro quando vira arrasto, para os cliques nas fotos continuarem funcionando
      moveuRef.current = true
      setArrastando(true)
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    setRot(s.rot + dx * 0.35)
  }
  const onUp = () => {
    const s = inicio.current
    inicio.current = null
    setArrastando(false)
    if (s && moveuRef.current) setRot((r) => Math.round(r / passo) * passo) // encaixa na foto mais próxima
  }

  const clicar = (i: number) => {
    if (moveuRef.current) {
      moveuRef.current = false
      return
    }
    if (i === frente) setZoom(i)
    else irPara(i)
  }

  useEffect(() => {
    if (zoom === null) return
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoom(null)
      if (e.key === 'ArrowRight') setZoom((z) => (z === null ? z : (z + 1) % n))
      if (e.key === 'ArrowLeft') setZoom((z) => (z === null ? z : (z - 1 + n) % n))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [zoom, n])

  return (
    <section id="galeria" className="relative overflow-hidden">
      <div className="section">
        <div className="reveal mb-6 text-center">
          <span className="eyebrow">Galeria</span>
          <h2 className="font-title text-4xl sm:text-6xl">
            Nosso trabalho <span className="text-neon">fala por si</span>
          </h2>
          <p className="mt-4 text-sm text-white/50">Arraste para os lados ou use as setas.</p>
        </div>

        <div
          className="reveal relative mx-auto touch-pan-y select-none"
          style={{ height: alto + 90, perspective: 1400 }}
          onMouseEnter={() => setPausado(true)}
          onMouseLeave={() => setPausado(false)}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="region"
          aria-label="Galeria de cortes"
        >
          <div
            className="absolute left-1/2 top-1/2"
            style={{
              width: larg,
              height: alto,
              marginLeft: -larg / 2,
              marginTop: -alto / 2,
              transformStyle: 'preserve-3d',
              transform: `translateZ(${-raio}px) rotateY(${rot}deg)`,
              transition: arrastando ? 'none' : 'transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1)',
            }}
          >
            {itens.map((it, i) => (
              <button
                key={it.k}
                type="button"
                onClick={() => clicar(i)}
                aria-label={`Foto ${(i % CORTES.length) + 1}: ${it.alt}`}
                className={`group absolute inset-0 overflow-hidden rounded-3xl border bg-graphite transition-[border-color,box-shadow,opacity] duration-500 ${
                  i === frente ? 'border-neon shadow-neon-lg' : 'border-white/10 opacity-70'
                }`}
                style={{
                  transform: `rotateY(${i * passo}deg) translateZ(${raio}px)`,
                  backfaceVisibility: 'hidden',
                }}
              >
                <img
                  src={it.src}
                  alt={it.alt}
                  loading="lazy"
                  draggable={false}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                />
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-6">
          <button className="btn btn-dark btn-sm !px-3" onClick={() => girar(-1)} aria-label="Foto anterior">
            <IconChevron dir="left" />
          </button>
          <div className="flex gap-2">
            {itens.map((it, i) => (
              <button
                key={it.k}
                onClick={() => irPara(i)}
                aria-label={`Ir para a foto ${i + 1}`}
                className={`h-2 rounded-full transition-all ${i === frente ? 'w-8 bg-neon shadow-neon' : 'w-2 bg-white/25'}`}
              />
            ))}
          </div>
          <button className="btn btn-dark btn-sm !px-3" onClick={() => girar(1)} aria-label="Próxima foto">
            <IconChevron />
          </button>
        </div>
      </div>

      {zoom !== null && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-ink/95 p-4 backdrop-blur"
          onClick={() => setZoom(null)}
          role="dialog"
          aria-modal="true"
        >
          <button className="absolute right-4 top-4 rounded-full bg-white/10 p-3 text-white hover:text-neon" aria-label="Fechar">
            <IconClose />
          </button>
          <button
            className="absolute left-3 rounded-full bg-white/10 p-3 hover:text-neon"
            aria-label="Anterior"
            onClick={(e) => {
              e.stopPropagation()
              setZoom((zoom - 1 + n) % n)
            }}
          >
            <IconChevron dir="left" />
          </button>
          <img
            src={itens[zoom].src}
            alt={itens[zoom].alt}
            className="max-h-[88vh] max-w-full rounded-2xl border border-neon/50 object-contain shadow-neon-lg"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            className="absolute right-3 rounded-full bg-white/10 p-3 hover:text-neon"
            aria-label="Próxima"
            onClick={(e) => {
              e.stopPropagation()
              setZoom((zoom + 1) % n)
            }}
          >
            <IconChevron />
          </button>
        </div>
      )}
    </section>
  )
}
