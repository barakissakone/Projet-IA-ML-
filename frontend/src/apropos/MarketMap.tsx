import { useEffect, useRef, useState } from 'react'
import { number } from '../format'
import { ZONES, findOption, type Zone } from '../listing'

type MapData = Record<Zone, { annonces: number; points: number[] }>

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const DURATION = 1300
/** Du moins cher au plus cher, sur fond vert. Le dernier ton isole les secteurs les plus chers. */
const TONES = ['#2c5f48', '#347054', '#3d8163', '#4f9674', '#66ab88', '#82c09f', '#a3d4b9', '#c6e7d4', '#eaf7ee', '#f0935f']

/** Vraies annonces, regroupées par secteur : la ville apparaît sans fond de carte. */
export function MarketMap() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [data, setData] = useState<MapData | null>(null)
  const [zone, setZone] = useState<Zone>('paris')
  /** Position, ton et taille de chaque point, gardés d'une ville à l'autre. */
  const dots = useRef<Float32Array | null>(null)

  useEffect(() => {
    let alive = true
    void import('./carte.json').then((file) => {
      if (alive) setData(file.default)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const element = canvas.current
    const context = element?.getContext('2d')
    if (!element || !context || !data) return

    const total = Math.max(...Object.values(data).map(({ points }) => points.length / 4))
    if (!dots.current) {
      dots.current = new Float32Array(total * 4)
      for (let i = 0; i < total; i++) {
        dots.current.set([Math.random() * 1600 - 500, Math.random() * 1000, 0, 0.4], i * 4)
      }
    }
    const current = dots.current
    const from = current.slice()
    const { points } = data[zone]
    const filled = points.length / 4
    let frame = 0
    let start = 0

    function draw() {
      if (!element || !context) return
      const size = Math.round(element.clientWidth * Math.min(window.devicePixelRatio || 1, 2))
      if (element.width !== size) element.width = element.height = size
      const scale = (size * 0.94) / 1000
      const margin = size * 0.03
      context.clearRect(0, 0, size, size)
      TONES.forEach((color, tone) => {
        context.fillStyle = color
        context.beginPath()
        for (let i = 0; i < total; i++) {
          if (Math.round(current[i * 4 + 2]!) !== tone || current[i * 4 + 3]! <= 0.05) continue
          const x = margin + current[i * 4]! * scale
          const y = margin + current[i * 4 + 1]! * scale
          const radius = (1.9 + current[i * 4 + 3]! * 0.72) * scale
          context.moveTo(x + radius, y)
          context.arc(x, y, radius, 0, Math.PI * 2)
        }
        context.fill()
      })
    }

    function step(now: number) {
      start ||= now
      const elapsed = prefersStill() ? 2 : (now - start) / DURATION
      for (let i = 0; i < total; i++) {
        const source = (i % filled) * 4
        // Les points partent l'un après l'autre : la ville se dessine au lieu de sauter.
        const local = Math.min(Math.max(elapsed * 1.35 - (i / total) * 0.35, 0), 1)
        const eased = 1 - (1 - local) ** 3
        for (let k = 0; k < 4; k++) {
          const target = k === 3 && i >= filled ? 0 : points[source + k]!
          current[i * 4 + k] = from[i * 4 + k]! + (target - from[i * 4 + k]!) * eased
        }
      }
      draw()
      if (elapsed < 1) frame = window.requestAnimationFrame(step)
    }

    frame = window.requestAnimationFrame(step)
    const observer = new ResizeObserver(draw)
    observer.observe(element)
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [data, zone])

  const place = findOption(ZONES, zone)?.place

  return (
    <>
      <canvas
        ref={canvas}
        className="ab-map"
        role="img"
        aria-label={`Carte des prix ${place} : chaque point regroupe au moins trois annonces.`}
      />
      <div className="ab-map-panel">
        <div className="ab-cities" role="group" aria-label="Destination affichée">
          {ZONES.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={value === zone} onClick={() => setZone(value)}>
              {label}
            </button>
          ))}
        </div>
        <p className="ab-scale">
          <span>moins cher</span>
          <i aria-hidden />
          <span>plus cher</span>
        </p>
        <p className="ab-map-note" aria-live="polite">
          {data ? `${number(data[zone].annonces)} annonces réelles ${place}. Aucun fond de carte.` : ' '}
        </p>
      </div>
    </>
  )
}
