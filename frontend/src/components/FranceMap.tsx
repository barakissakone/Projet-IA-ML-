import type { Zone } from '../listing'

type Position = [longitude: number, latitude: number]

/* Contours simplifiés, en degrés : assez précis pour une trame de points. */
const MAINLAND: Position[] = [
  [2.5, 51.1], [3.2, 50.75], [4.2, 49.95], [4.9, 50.1], [5.8, 49.55], [6.4, 49.45], [8.2, 48.97], [7.6, 47.6],
  [6.9, 47.3], [6.1, 46.3], [6.8, 46.4], [7, 45.9], [6.7, 45.1], [7, 44.7], [6.9, 44.2], [7.5, 43.8], [6.6, 43.2],
  [5.9, 43.05], [5, 43.35], [4.1, 43.5], [3.1, 43.1], [3.15, 42.45], [1.7, 42.5], [0.7, 42.7], [-0.5, 42.8],
  [-1.75, 43.3], [-1.45, 43.6], [-1.25, 44.6], [-1.1, 45.6], [-1.2, 46.2], [-2.1, 46.9], [-2.6, 47.4], [-4.3, 47.85],
  [-4.7, 48.1], [-4.7, 48.5], [-3.3, 48.85], [-1.9, 48.65], [-1.5, 48.7], [-1.6, 49.2], [-1.9, 49.7], [-1.25, 49.65],
  [-1.1, 49.35], [0.1, 49.3], [0.2, 49.7], [1.5, 50.15], [1.6, 50.85],
]
const CORSICA: Position[] = [[8.6, 42.4], [9.3, 42.75], [9.4, 43], [9.5, 42.2], [9.2, 41.4], [8.7, 41.7]]

const PLACES: Record<Zone, { at: Position; side: 'left' | 'right' }> = {
  paris: { at: [2.35, 48.86], side: 'right' },
  lyon: { at: [4.84, 45.76], side: 'left' },
  bordeaux: { at: [-0.58, 44.84], side: 'right' },
  'pays-basque': { at: [-1.48, 43.48], side: 'right' },
}

const WIDTH = 440
const HEIGHT = 432
const SCALE = 43
const STEP = 10

/** À ces latitudes, un degré de longitude vaut environ 0,69 degré de latitude. */
const project = ([longitude, latitude]: Position): Position => [
  (longitude + 4.9) * 0.69 * SCALE + 8,
  (51.2 - latitude) * SCALE + 6,
]

function contains(outline: Position[], x: number, y: number) {
  let inside = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i]
    const [bx, by] = outline[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
  }
  return inside
}

const OUTLINES = [MAINLAND, CORSICA].map((outline) => outline.map(project))

const DOTS: Position[] = []
for (let row = 0; row * STEP * 0.87 < HEIGHT; row++) {
  for (let x = row % 2 ? STEP / 2 : 0; x < WIDTH; x += STEP) {
    const y = row * STEP * 0.87
    if (OUTLINES.some((outline) => contains(outline, x, y))) DOTS.push([x, y])
  }
}

interface FranceMapProps {
  zones: { value: Zone; label: string; score?: string }[]
  selected: Zone | undefined
  onSelect: (zone: Zone) => void
}

/** Carte des zones évaluées. La liste voisine propose les mêmes choix au clavier. */
export function FranceMap({ zones, selected, onSelect }: FranceMapProps) {
  const centers = zones.map(({ value }) => ({ value, center: project(PLACES[value].at) }))

  return (
    <svg className="france" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden>
      {DOTS.map(([x, y]) => {
        const near = centers.find(({ center }) => Math.hypot(center[0] - x, center[1] - y) < 36)
        const className = !near ? undefined : near.value === selected ? 'near on' : 'near'
        return <circle key={`${x}-${y}`} className={className} cx={x} cy={y} r={2.6} />
      })}
      {zones.map(({ value, label, score }) => {
        const { at, side } = PLACES[value]
        const [x, y] = project(at)
        const direction = side === 'right' ? 1 : -1
        return (
          <g key={value} className={value === selected ? 'place on' : 'place'} onClick={() => onSelect(value)}>
            <circle className="hit" cx={x} cy={y} r={36} />
            <circle className="halo" cx={x} cy={y} r={13} />
            <circle className="pin" cx={x} cy={y} r={6} />
            <text x={x + direction * 19} y={y + 5} textAnchor={side === 'right' ? 'start' : 'end'}>
              {label}
              {score && <tspan> {score}</tspan>}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
