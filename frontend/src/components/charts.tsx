import { ChartColumn, ChevronRight, Table2, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { number } from '../format'
import type { ImageName } from '../images'
import { Photo } from './Photo'

/* Géométrie commune aux graphiques SVG, dessinés dans un repère fixe. */
const WIDTH = 640
const HEIGHT = 280
const PLOT = { left: 52, right: 12, top: 16, bottom: 44 }
const PLOT_WIDTH = WIDTH - PLOT.left - PLOT.right
const PLOT_HEIGHT = HEIGHT - PLOT.top - PLOT.bottom
const BASELINE = PLOT.top + PLOT_HEIGHT

/** Échelle partant de zéro, avec des graduations rondes. */
function scaleFor(max: number) {
  const rough = max / 4 || 1
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5, 10].find((factor) => factor * power >= rough) ?? 10) * power
  const top = Math.max(step, Math.ceil(max / step) * step)
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step)
  return { ticks, y: (value: number) => BASELINE - (value / top) * PLOT_HEIGHT }
}

function Grid({ ticks, y, format }: { ticks: number[]; y: (value: number) => number; format: (value: number) => string }) {
  return (
    <g className="grid">
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={PLOT.left} x2={WIDTH - PLOT.right} y1={y(tick)} y2={y(tick)} />
          <text x={PLOT.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
            {format(tick)}
          </text>
        </g>
      ))}
    </g>
  )
}

function AxisTitle({ children }: { children: string }) {
  return (
    <text className="axis-title" x={PLOT.left + PLOT_WIDTH / 2} y={HEIGHT - 4} textAnchor="middle">
      {children}
    </text>
  )
}

/** Cadre d'un graphique sans données : axes et intitulés, aucune valeur. */
function EmptyPlot({ xTitle, question }: { xTitle: string; question: string }) {
  return (
    <div className="empty-plot">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden>
        <g className="grid">
          {[0, 1, 2, 3, 4].map((line) => {
            const y = BASELINE - (line / 4) * PLOT_HEIGHT
            return <line key={line} x1={PLOT.left} x2={WIDTH - PLOT.right} y1={y} y2={y} />
          })}
        </g>
        <AxisTitle>{xTitle}</AxisTitle>
      </svg>
      <p>
        <span>
          <strong>{question}</strong>
          Réponse à l'ouverture des statistiques
        </span>
      </p>
    </div>
  )
}

export interface Point {
  label: string
  value: number
}

interface PlotProps {
  /** Question à laquelle répondra le graphique, affichée tant qu'il est vide. */
  question: string
  points: Point[] | null
  xTitle: string
  format: (value: number) => string
}

function Tooltip({ point, x, y, format }: { point: Point; x: number; y: number; format: (value: number) => string }) {
  return (
    <div className="tooltip" style={{ left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` }}>
      <strong>{format(point.value)}</strong>
      <span>{point.label}</span>
    </div>
  )
}

/** Histogramme vertical, pour une distribution. */
export function ColumnChart({ points, xTitle, format, question }: PlotProps) {
  const [active, setActive] = useState<number | null>(null)
  if (!points?.length) return <EmptyPlot xTitle={xTitle} question={question} />

  const { ticks, y } = scaleFor(Math.max(...points.map((point) => point.value)))
  const slot = PLOT_WIDTH / points.length
  const width = Math.max(2, Math.min(24, slot - 2))
  const labelEvery = Math.ceil(points.length / 8)
  const center = (index: number) => PLOT.left + slot * (index + 0.5)
  const current = active === null ? undefined : points[active]

  return (
    <div className="plot" onPointerLeave={() => setActive(null)}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${xTitle}, ${points.length} valeurs`}>
        <Grid ticks={ticks} y={y} format={(value) => number(value)} />
        {points.map((point, index) => {
          const height = BASELINE - y(point.value)
          const radius = Math.min(4, width / 2, height)
          const x = center(index) - width / 2
          return (
            <g key={point.label} onPointerEnter={() => setActive(index)}>
              <rect x={PLOT.left + slot * index} y={PLOT.top} width={slot} height={PLOT_HEIGHT} fill="transparent" />
              <path
                className={active === null || active === index ? 'mark' : 'mark dimmed'}
                d={`M${x} ${BASELINE}v${radius - height}q0 ${-radius} ${radius} ${-radius}h${width - 2 * radius}q${radius} 0 ${radius} ${radius}v${height - radius}z`}
              />
              {index % labelEvery === 0 && (
                <text className="tick" x={center(index)} y={BASELINE + 18} textAnchor="middle">
                  {point.label}
                </text>
              )}
            </g>
          )
        })}
        <AxisTitle>{xTitle}</AxisTitle>
      </svg>
      {current && active !== null && (
        <Tooltip point={current} x={center(active)} y={y(current.value)} format={format} />
      )}
    </div>
  )
}

/** Courbe, pour une évolution le long d'une variable ordonnée. */
export function LineChart({ points, xTitle, format, question }: PlotProps) {
  const [active, setActive] = useState<number | null>(null)
  if (!points?.length) return <EmptyPlot xTitle={xTitle} question={question} />

  const { ticks, y } = scaleFor(Math.max(...points.map((point) => point.value)))
  const slot = PLOT_WIDTH / points.length
  const x = (index: number) => PLOT.left + slot * (index + 0.5)
  const current = active === null ? undefined : points[active]

  return (
    <div className="plot" onPointerLeave={() => setActive(null)}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${xTitle}, ${points.length} valeurs`}>
        <Grid ticks={ticks} y={y} format={(value) => number(value)} />
        {active !== null && <line className="crosshair" x1={x(active)} x2={x(active)} y1={PLOT.top} y2={BASELINE} />}
        <polyline className="line" points={points.map((point, index) => `${x(index)},${y(point.value)}`).join(' ')} />
        {points.map((point, index) => (
          <g key={point.label} onPointerEnter={() => setActive(index)}>
            <rect x={PLOT.left + slot * index} y={PLOT.top} width={slot} height={PLOT_HEIGHT} fill="transparent" />
            <circle className="dot" cx={x(index)} cy={y(point.value)} r={active === index ? 6 : 4} />
            <text className="tick" x={x(index)} y={BASELINE + 18} textAnchor="middle">
              {point.label}
            </text>
          </g>
        ))}
        <AxisTitle>{xTitle}</AxisTitle>
      </svg>
      {current && active !== null && (
        <Tooltip point={current} x={x(active)} y={y(current.value)} format={format} />
      )}
    </div>
  )
}

interface BarListProps {
  items: { key: string; label: string; value: number | null; image?: ImageName; selected?: boolean }[]
  format: (value: number) => string
  /** Rend chaque ligne cliquable, pour filtrer sur sa catégorie. */
  onSelect?: (key: string) => void
}

/** Barres horizontales étiquetées. Sans valeur, la catégorie reste affichée, sans barre. */
export function BarList({ items, format, onSelect }: BarListProps) {
  const max = Math.max(0, ...items.map((item) => item.value ?? 0))

  return (
    <ul className="bar-list">
      {items.map(({ key, label, value, image, selected }) => {
        const content = (
          <>
            {image && (
              <span className="bar-thumb">
                <Photo name={image} alt="" sizes="64px" />
              </span>
            )}
            <span className="bar-label">{label}</span>
            <span className="bar-value">
              {value !== null ? format(value) : onSelect ? <ChevronRight aria-hidden size={18} /> : <Missing />}
            </span>
            {value !== null && max > 0 && (
              <span className="bar-track">
                <span style={{ width: `${Math.max(0, (value / max) * 100)}%` }} />
              </span>
            )}
          </>
        )
        const className = `bar-row${image ? ' with-thumb' : ''}${selected ? ' selected' : ''}`

        return (
          <li key={key}>
            {onSelect ? (
              <button type="button" className={className} aria-pressed={selected} onClick={() => onSelect(key)}>
                {content}
              </button>
            ) : (
              <div className={className}>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Valeur pas encore connue. */
export function Missing() {
  return <span className="missing">À venir</span>
}

interface ChartCardProps {
  title: string
  description: string
  children: ReactNode
  /** Données du graphique, proposées aussi sous forme de tableau. */
  table?: { points: Point[] | null; headers: [string, string]; format: (value: number) => string }
  className?: string
}

export function ChartCard({ title, description, children, table, className = '' }: ChartCardProps) {
  const [showTable, setShowTable] = useState(false)
  const rows = table?.points

  return (
    <section className={`chart-card ${className}`}>
      <div className="chart-head">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {rows && (
          <button type="button" className="ghost" onClick={() => setShowTable((shown) => !shown)}>
            {showTable ? <ChartColumn aria-hidden size={18} /> : <Table2 aria-hidden size={18} />}
            {showTable ? 'Graphique' : 'Tableau'}
          </button>
        )}
      </div>
      {showTable && rows && table ? (
        <div className="chart-table">
          <table>
            <thead>
              <tr>
                <th scope="col">{table.headers[0]}</th>
                <th scope="col">{table.headers[1]}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{table.format(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </section>
  )
}

interface StatProps {
  label: string
  value: string | null
  hint: string
  icon?: LucideIcon
}

export function Stat({ label, value, hint, icon: Icon }: StatProps) {
  return (
    <div className="stat">
      <dt>
        {Icon && <Icon aria-hidden size={20} strokeWidth={1.75} />}
        {label}
      </dt>
      <dd>{value ?? <Missing />}</dd>
      <dd className="stat-hint">{hint}</dd>
    </div>
  )
}
