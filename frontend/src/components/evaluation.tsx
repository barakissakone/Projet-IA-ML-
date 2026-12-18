import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import type { ModelResult } from '../api'
import { euros, number } from '../format'

/* Graphiques d'évaluation, dessinés en pixels réels : les textes gardent la même taille sur tous les écrans. */
const HEIGHT = 288
const MARGIN = { left: 52, right: 12, top: 12, bottom: 44 }
const BOTTOM = HEIGHT - MARGIN.bottom
const PLOT_HEIGHT = BOTTOM - MARGIN.top

/** Graduations rondes couvrant l'intervalle. */
function ticksBetween(min: number, max: number, target: number) {
  const rough = (max - min) / target || 1
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5, 10].find((factor) => factor * power >= rough) ?? 10) * power
  const first = Math.floor(min / step)
  const last = Math.max(first + 1, Math.ceil(max / step))
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step)
}

interface FrameProps {
  label: string
  xTitle: string
  yTitle: string
  /** État annoncé tant que les données manquent. */
  waiting?: string
  /** Repère de lecture, visible avec ou sans données. */
  guide: 'diagonal' | 'zero'
  children?: (width: number) => ReactNode
}

/** Cadre commun : axes, intitulés et, sans données, un message d'attente. */
function Frame({ label, xTitle, yTitle, waiting, guide, children }: FrameProps) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  const right = width - MARGIN.right
  const middle = (MARGIN.left + right) / 2

  return (
    <div className="eval-plot" ref={box} style={{ height: HEIGHT }}>
      {width > 0 && (
        <>
          {waiting ? (
            <svg width={width} height={HEIGHT} aria-hidden>
              {[0, 1, 2, 3, 4].map((line) => {
                const y = BOTTOM - (line / 4) * PLOT_HEIGHT
                return <line key={line} className="rule" x1={MARGIN.left} x2={width - MARGIN.right} y1={y} y2={y} />
              })}
              {guide === 'diagonal' ? (
                <line className="reference" x1={MARGIN.left} y1={BOTTOM} x2={right} y2={MARGIN.top} />
              ) : (
                <line className="reference" x1={middle} x2={middle} y1={MARGIN.top} y2={BOTTOM} />
              )}
            </svg>
          ) : (
            children?.(width)
          )}
          <svg
            className="eval-titles"
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={waiting ? `${label} : ${waiting}` : label}
          >
            <text x={middle} y={HEIGHT - 4} textAnchor="middle">
              {xTitle}
            </text>
            <text transform={`translate(11 ${MARGIN.top + PLOT_HEIGHT / 2}) rotate(-90)`} textAnchor="middle">
              {yTitle}
            </text>
            {guide === 'diagonal' ? (
              <text x={right} y={BOTTOM - 10} textAnchor="end">
                Pointillés : prédiction exacte
              </text>
            ) : (
              <>
                <text x={MARGIN.left + 2} y={MARGIN.top + 14}>
                  Sous-estimé
                </text>
                <text x={right} y={MARGIN.top + 14} textAnchor="end">
                  Surestimé
                </text>
              </>
            )}
          </svg>
        </>
      )}
    </div>
  )
}

function Tip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  // Près d'un bord, l'infobulle s'aligne vers l'intérieur du graphique.
  const shiftX = x < 90 ? '0%' : x > width - 90 ? '-100%' : '-50%'
  const shiftY = y < 70 ? '12px' : 'calc(-100% - 12px)'
  return (
    <div className="eval-tip" style={{ left: x, top: y, transform: `translate(${shiftX}, ${shiftY})` }}>
      {children}
    </div>
  )
}

interface PlotProps<T> {
  data: T[] | undefined
  waiting: string
}

/** Prix réels en abscisse, prix prédits en ordonnée, sur la même échelle. */
export function PredictionScatter({ data, waiting }: PlotProps<ModelResult['predictions'][number]>) {
  const [active, setActive] = useState<number | null>(null)
  const frame = { label: 'Prix prédits selon les prix affichés', xTitle: 'Prix affiché (€)', yTitle: 'Prix prédit (€)', guide: 'diagonal' } as const
  if (!data?.length) return <Frame {...frame} waiting={waiting} />

  const ticks = ticksBetween(0, data.reduce((max, point) => Math.max(max, point.actual, point.predicted), 0), 4)
  const top = ticks[ticks.length - 1]

  return (
    <Frame {...frame} label={`${frame.label}, ${data.length} annonces`}>
      {(width) => {
        const x = (value: number) => MARGIN.left + (value / top) * (width - MARGIN.left - MARGIN.right)
        const y = (value: number) => BOTTOM - (Math.max(0, value) / top) * PLOT_HEIGHT
        const point = active === null ? undefined : data[active]

        function findNearest(event: PointerEvent<SVGSVGElement>) {
          const bounds = event.currentTarget.getBoundingClientRect()
          const left = event.clientX - bounds.left
          const above = event.clientY - bounds.top
          let nearest: number | null = null
          let shortest = 24
          data?.forEach((item, index) => {
            const distance = Math.hypot(x(item.actual) - left, y(item.predicted) - above)
            if (distance < shortest) {
              nearest = index
              shortest = distance
            }
          })
          setActive(nearest)
        }

        return (
          <>
            <svg width={width} height={HEIGHT} aria-hidden onPointerMove={findNearest} onPointerLeave={() => setActive(null)}>
              {ticks.map((tick) => (
                <g key={tick}>
                  <line className="rule" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
                  <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
                    {number(tick, 0)}
                  </text>
                  <text x={x(tick)} y={BOTTOM + 18} textAnchor={tick === top ? 'end' : 'middle'}>
                    {number(tick, 0)}
                  </text>
                </g>
              ))}
              {data.map((item, index) => (
                <circle key={index} className="cloud" cx={x(item.actual)} cy={y(item.predicted)} r={3.5} />
              ))}
              <line className="reference" x1={x(0)} y1={y(0)} x2={x(top)} y2={y(top)} />
              {point && <circle className="cloud-active" cx={x(point.actual)} cy={y(point.predicted)} r={5.5} />}
            </svg>
            {point && (
              <Tip x={x(point.actual)} y={y(point.predicted)} width={width}>
                <strong>Prédit {euros(point.predicted)}</strong>
                <span>Affiché {euros(point.actual)}</span>
              </Tip>
            )}
          </>
        )
      }}
    </Frame>
  )
}

/** Histogramme de l'écart « prix prédit moins prix réel ». */
export function ErrorHistogram({ data, waiting }: PlotProps<ModelResult['errors'][number]>) {
  const [active, setActive] = useState<number | null>(null)
  const frame = { label: 'Distribution des erreurs', xTitle: 'Prix prédit − prix affiché (€)', yTitle: 'Annonces', guide: 'zero' } as const
  if (!data?.length) return <Frame {...frame} waiting={waiting} />

  // Deux tranches ouvertes aux extrémités, avec la même largeur que les tranches de 50 €.
  const from = -500
  const to = 500
  const xTicks = [-400, -200, 0, 200, 400]
  const yTicks = ticksBetween(0, Math.max(...data.map((bin) => bin.count)), 4)
  const top = yTicks[yTicks.length - 1]

  return (
    <>
      <Frame {...frame}>
        {(width) => {
          const x = (value: number) => MARGIN.left + ((Math.max(from, Math.min(to, value)) - from) / (to - from)) * (width - MARGIN.left - MARGIN.right)
          const y = (value: number) => BOTTOM - (value / top) * PLOT_HEIGHT
          const bin = active === null ? undefined : data[active]

          return (
            <>
              <svg width={width} height={HEIGHT} aria-hidden onPointerLeave={() => setActive(null)}>
                {yTicks.map((tick) => (
                  <g key={tick}>
                    <line className="rule" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
                    <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
                      {number(tick)}
                    </text>
                  </g>
                ))}
                {data.map((item, index) => {
                  const left = x(item.from) + 1
                  const barWidth = Math.max(1, x(item.to) - x(item.from) - 2)
                  const height = BOTTOM - y(item.count)
                  const r = Math.min(3, barWidth / 2, height)
                  return (
                    <g key={item.from} onPointerEnter={() => setActive(index)}>
                      <rect x={left - 1} y={MARGIN.top} width={barWidth + 2} height={PLOT_HEIGHT} fill="transparent" />
                      <path
                        className={active === null || active === index ? 'bar' : 'bar dimmed'}
                        d={`M${left} ${BOTTOM}v${r - height}q0 ${-r} ${r} ${-r}h${barWidth - 2 * r}q${r} 0 ${r} ${r}v${height - r}z`}
                      />
                    </g>
                  )
                })}
                {from < 0 && to > 0 && (
                  <line className="reference" x1={x(0)} x2={x(0)} y1={MARGIN.top} y2={BOTTOM} />
                )}
                {xTicks.map((tick) => (
                  <text key={tick} x={x(tick)} y={BOTTOM + 18} textAnchor={tick === to ? 'end' : 'middle'}>
                    {number(tick, 0)}
                  </text>
                ))}
              </svg>
              {bin && (
                <Tip x={x((bin.from + bin.to) / 2)} y={y(bin.count)} width={width}>
                  <strong>{number(bin.count, 0)} annonces</strong>
                  <span>
                    {number(bin.from, 0)} à {euros(bin.to)}
                  </span>
                </Tip>
              )}
            </>
          )
        }}
      </Frame>
      <table className="sr-only">
        <caption>Distribution des erreurs</caption>
        <tbody>
          {data.map((bin) => (
            <tr key={bin.from}>
              <th scope="row">
                {number(bin.from, 0)} à {euros(bin.to)}
              </th>
              <td>{number(bin.count, 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

interface Bar {
  key: string
  label: string
  value: number | undefined
  highlighted?: boolean
}

/** Barres compactes partant de zéro. Sans valeur, la piste reste vide. */
export function CompactBars({ bars, max, format }: { bars: Bar[]; max?: number; format: (value: number) => string }) {
  const top = max ?? Math.max(0, ...bars.map((bar) => bar.value ?? 0))

  return (
    <ul className="compact-bars">
      {bars.map(({ key, label, value, highlighted }) => (
        <li key={key} className={highlighted ? 'highlighted' : undefined}>
          <span>{label}</span>
          <Value>{value === undefined ? undefined : format(value)}</Value>
          <span className="track">
            {value !== undefined && top > 0 && (
              <span style={{ width: `${Math.min(100, Math.max(0, (value / top) * 100))}%` }} />
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Valeur mesurée, ou tiret tant qu'elle n'existe pas. */
export function Value({ children }: { children: string | undefined }) {
  if (children !== undefined) return <span className="value">{children}</span>
  return (
    <span className="value none">
      <span aria-hidden>—</span>
      <span className="sr-only">En attente</span>
    </span>
  )
}
