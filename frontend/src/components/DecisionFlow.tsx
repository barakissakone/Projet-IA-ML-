import { useEffect, useRef } from 'react'

/*
 * Le parcours d'une estimation : chaque particule part d'une variable, traverse
 * l'architecture du modèle et rejoint le prix. Le tracé décrit la structure du
 * modèle ; seule la répartition des particules dépend de résultats mesurés.
 */

export type FlowKind = 'simple' | 'multiple' | 'tree' | 'forest' | 'boosting'

type Point = [number, number]

interface Route {
  feature: number
  /** Positions x, y alternées, à intervalles réguliers le long du trajet. */
  path: Float32Array
}

interface Shape {
  /** Trajets rangés par variable de départ. */
  routes: Route[][]
  edges: [Point, Point][]
  nodes: Point[]
}

const STEPS = 160
const OUTPUT: Point = [1, 0.5]
const RAMP = buildRamp(['#63c795', '#b9ecd0', '#fff3e2', '#ffad73', '#ff8744'], 48)

function buildRamp(stops: string[], size: number) {
  const colors = stops.map((hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)))
  return Array.from({ length: size }, (_, index) => {
    const position = (index / (size - 1)) * (colors.length - 1)
    const left = Math.min(colors.length - 2, Math.floor(position))
    const mix = colors[left].map((channel, i) => Math.round(channel + (colors[left + 1][i] - channel) * (position - left)))
    return `rgb(${mix.join(' ')})`
  })
}

/** Point d'une courbe qui quitte et rejoint ses extrémités à l'horizontale. */
function along([ax, ay]: Point, [bx, by]: Point, t: number): Point {
  const ease = t * t * (3 - 2 * t)
  return [ax + (bx - ax) * t, ay + (by - ay) * ease]
}

function toPath(points: Point[]) {
  const dense: Point[] = []
  for (let i = 1; i < points.length; i++) {
    for (let step = 0; step < 24; step++) dense.push(along(points[i - 1], points[i], step / 24))
  }
  dense.push(points[points.length - 1])

  const lengths = [0]
  for (let i = 1; i < dense.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]))
  }
  const total = lengths[lengths.length - 1]
  const path = new Float32Array(STEPS * 2)
  let cursor = 1
  for (let step = 0; step < STEPS; step++) {
    const wanted = (step / (STEPS - 1)) * total
    while (cursor < dense.length - 1 && lengths[cursor] < wanted) cursor++
    const span = lengths[cursor] - lengths[cursor - 1] || 1
    const t = (wanted - lengths[cursor - 1]) / span
    path[step * 2] = dense[cursor - 1][0] + (dense[cursor][0] - dense[cursor - 1][0]) * t
    path[step * 2 + 1] = dense[cursor - 1][1] + (dense[cursor][1] - dense[cursor - 1][1]) * t
  }
  return path
}

/** Arbre couché : une racine, deux branches, quatre feuilles. */
function tree(x: number, y: number, length: number, spread: number) {
  const root: Point = [x, y]
  const branches: Point[] = [-1, 1].map((side) => [x + length / 2, y + side * spread * 0.5])
  const leaves: Point[] = [-0.78, -0.26, 0.26, 0.78].map((offset) => [x + length, y + offset * spread])
  const edges: [Point, Point][] = [
    ...branches.map((branch): [Point, Point] => [root, branch]),
    ...leaves.map((leaf, index): [Point, Point] => [branches[index >> 1], leaf]),
  ]
  return { root, leaves, edges, nodes: [root, ...branches, ...leaves], through: (leaf: number) => [root, branches[leaf >> 1], leaves[leaf]] }
}

function buildShape(kind: FlowKind, count: number): Shape {
  const inputs = Array.from({ length: count }, (_, index): Point => [0, (index + 0.5) / count])
  const toRoutes = (variants: (input: Point, index: number) => Point[][]) =>
    inputs.map((input, feature) => variants(input, feature).map((points) => ({ feature, path: toPath(points) })))

  if (kind === 'simple' || kind === 'multiple') {
    const hub: Point = [kind === 'simple' ? 0.5 : 0.62, 0.5]
    return {
      routes: toRoutes((input) => [[input, hub, OUTPUT]]),
      edges: [...inputs.map((input): [Point, Point] => [input, hub]), [hub, OUTPUT]],
      nodes: [hub],
    }
  }

  if (kind === 'tree') {
    const item = tree(0.27, 0.5, 0.44, 0.42)
    return {
      routes: toRoutes((input) => item.leaves.map((_, leaf) => [input, ...item.through(leaf), OUTPUT])),
      edges: [
        ...inputs.map((input): [Point, Point] => [input, item.root]),
        ...item.edges,
        ...item.leaves.map((leaf): [Point, Point] => [leaf, OUTPUT]),
      ],
      nodes: item.nodes,
    }
  }

  if (kind === 'forest') {
    const trees = [0, 1, 2, 3, 4].map((index) => tree(0.34, (index + 0.5) / 5, 0.22, 0.085))
    const mean: Point = [0.8, 0.5]
    return {
      routes: toRoutes((input) =>
        trees.flatMap((item) => item.leaves.map((_, leaf) => [input, ...item.through(leaf), mean, OUTPUT])),
      ),
      edges: [
        ...trees.flatMap((item) => [
          ...inputs.map((input): [Point, Point] => [input, item.root]),
          ...item.edges,
          ...item.leaves.map((leaf): [Point, Point] => [leaf, mean]),
        ]),
        [mean, OUTPUT],
      ],
      nodes: [...trees.flatMap((item) => item.nodes), mean],
    }
  }

  // Chaque arbre corrige le précédent : l'écart qui reste se resserre.
  const trees = [tree(0.2, 0.5, 0.14, 0.5), tree(0.43, 0.5, 0.11, 0.31), tree(0.62, 0.5, 0.08, 0.18), tree(0.77, 0.5, 0.06, 0.1)]
  return {
    routes: toRoutes((input, index) =>
      Array.from({ length: 12 }, (_, variant) => [
        input,
        ...trees.flatMap((item, depth) => item.through((index + variant * (depth * 2 + 1) + (variant >> 2)) % 4)),
        OUTPUT,
      ]),
    ),
    edges: [
      ...inputs.map((input): [Point, Point] => [input, trees[0].root]),
      ...trees.flatMap((item, depth) => [
        ...item.edges,
        ...item.leaves.map((leaf): [Point, Point] => [leaf, trees[depth + 1]?.root ?? OUTPUT]),
      ]),
    ],
    nodes: trees.flatMap((item) => item.nodes),
  }
}

interface Particle {
  feature: number
  variant: number
  t: number
  speed: number
  drift: number
  size: number
  x: number
  y: number
}

interface DecisionFlowProps {
  kind: FlowKind
  /** Part de chaque variable dans le flux. */
  weights: number[]
  /** Seule variable utilisée, pour un modèle qui n'en prend qu'une. */
  only: number | null
  /** Variable mise en avant par le visiteur. */
  highlight: number | null
  vertical: boolean
  still: boolean
}

export function DecisionFlow(props: DecisionFlowProps) {
  const { kind, weights, only, highlight, vertical, still } = props
  const box = useRef<HTMLDivElement>(null)
  const lines = useRef<HTMLCanvasElement>(null)
  const dots = useRef<HTMLCanvasElement>(null)
  const particles = useRef<Particle[]>([])
  const latest = useRef(props)
  latest.current = props

  useEffect(() => {
    const container = box.current
    const lineLayer = lines.current
    const dotLayer = dots.current
    const lineContext = lineLayer?.getContext('2d')
    const context = dotLayer?.getContext('2d')
    if (!container || !lineLayer || !dotLayer || !lineContext || !context) return

    const shape = buildShape(kind, weights.length)
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    let width = 0
    let height = 0
    let frame = 0
    let previous = 0
    let visible = true

    const place = (x: number, y: number): Point => {
      const main = 8 + x * ((vertical ? height : width) - 16)
      return vertical ? [y * width, main] : [main, y * height]
    }

    function pickFeature() {
      if (latest.current.only !== null) return latest.current.only
      let draw = Math.random() * total
      return Math.max(0, weights.findIndex((weight) => (draw -= weight) <= 0))
    }

    function assign(particle: Particle) {
      particle.feature = pickFeature()
      particle.variant = Math.floor(Math.random() * shape.routes[particle.feature].length)
    }

    function target(particle: Particle) {
      const { path } = shape.routes[particle.feature][particle.variant]
      const position = particle.t * (STEPS - 1)
      const index = Math.min(STEPS - 2, Math.floor(position))
      const mix = position - index
      const [x, y] = place(
        path[index * 2] * (1 - mix) + path[index * 2 + 2] * mix,
        path[index * 2 + 1] * (1 - mix) + path[index * 2 + 3] * mix,
      )
      // Le flux s'affine en approchant du prix.
      const drift = particle.drift * (1 - particle.t * 0.75)
      return vertical ? [x + drift, y] : [x, y + drift]
    }

    function drawLines() {
      if (!lineContext) return
      const focus = latest.current.highlight ?? latest.current.only
      lineContext.clearRect(0, 0, width, height)
      lineContext.lineWidth = 1
      for (const [from, to] of shape.edges) {
        const source = from[0] === 0 ? Math.round(from[1] * weights.length - 0.5) : null
        const strong = source !== null && source === focus
        lineContext.strokeStyle = strong ? 'rgb(150 225 185 / 55%)' : source !== null && focus !== null ? 'rgb(150 200 175 / 7%)' : 'rgb(150 200 175 / 17%)'
        lineContext.beginPath()
        for (let step = 0; step <= 24; step++) {
          const [x, y] = place(...along(from, to, step / 24))
          if (step) lineContext.lineTo(x, y)
          else lineContext.moveTo(x, y)
        }
        lineContext.stroke()
      }
      for (const node of shape.nodes) {
        const [x, y] = place(...node)
        lineContext.beginPath()
        lineContext.arc(x, y, 3.5, 0, Math.PI * 2)
        lineContext.fillStyle = '#0d1512'
        lineContext.fill()
        lineContext.strokeStyle = 'rgb(185 236 208 / 70%)'
        lineContext.stroke()
      }
    }

    function drawParticles() {
      if (!context) return
      const { highlight: focus } = latest.current
      for (const particle of particles.current) {
        context.globalAlpha = focus === null ? 0.85 : particle.feature === focus ? 1 : 0.1
        context.fillStyle = RAMP[Math.floor(particle.t * (RAMP.length - 1))]
        context.beginPath()
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
        context.fill()
      }
      context.globalAlpha = 1
    }

    function settle() {
      for (const particle of particles.current) {
        assign(particle)
        ;[particle.x, particle.y] = target(particle)
      }
      context?.clearRect(0, 0, width, height)
      drawParticles()
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick)
      const elapsed = Math.min(0.05, (now - previous) / 1000)
      previous = now
      if (!context) return

      // L'image précédente s'efface peu à peu et laisse une traînée.
      context.globalCompositeOperation = 'destination-out'
      context.fillStyle = 'rgb(0 0 0 / 20%)'
      context.fillRect(0, 0, width, height)
      context.globalCompositeOperation = 'source-over'

      const pull = 1 - Math.exp(-elapsed * 8)
      for (const particle of particles.current) {
        particle.t += particle.speed * elapsed
        const restarted = particle.t >= 1
        if (restarted) {
          particle.t = 0
          assign(particle)
        }
        const [x, y] = target(particle)
        particle.x += (x - particle.x) * (restarted ? 1 : pull)
        particle.y += (y - particle.y) * (restarted ? 1 : pull)
      }
      drawParticles()
    }

    function start() {
      cancelAnimationFrame(frame)
      if (still || !visible || !width) return
      previous = performance.now()
      frame = requestAnimationFrame(tick)
    }

    const resize = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width
      height = entry.contentRect.height
      if (!width || !height) return
      const density = Math.min(2, window.devicePixelRatio || 1)
      for (const layer of [lineLayer, dotLayer]) {
        layer.width = Math.round(width * density)
        layer.height = Math.round(height * density)
        layer.getContext('2d')?.setTransform(density, 0, 0, density, 0, 0)
      }
      const first = particles.current.length === 0
      if (first) {
        particles.current = Array.from({ length: vertical ? 700 : 1600 }, () => ({
          feature: 0,
          variant: 0,
          t: Math.random(),
          speed: 0.09 + Math.random() * 0.1,
          drift: (Math.random() + Math.random() - 1) * 13,
          size: 0.6 + Math.random() ** 2 * 1.7,
          x: 0,
          y: 0,
        }))
      }
      drawLines()
      // Au changement de modèle, les particules gardent leur place et rejoignent la nouvelle forme.
      if (first || still) settle()
      else particles.current.forEach(assign)
      start()
    })
    resize.observe(container)

    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      start()
    })
    sight.observe(container)

    const refresh = () => {
      drawLines()
      if (still) settle()
    }
    container.addEventListener('flow:refresh', refresh)

    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      sight.disconnect()
      container.removeEventListener('flow:refresh', refresh)
    }
  }, [kind, weights, vertical, still])

  // Le survol ne change que l'éclairage : inutile de reconstruire la scène.
  useEffect(() => {
    box.current?.dispatchEvent(new Event('flow:refresh'))
  }, [highlight, only])

  return (
    <div className="flow-canvas" ref={box} aria-hidden>
      <canvas ref={lines} />
      <canvas ref={dots} />
    </div>
  )
}
