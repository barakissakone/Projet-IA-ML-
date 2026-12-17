import {
  Bath, BedDouble, BedSingle, Check, DoorOpen, House, MapPin, Pause, Play, Sofa, Users, type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router'
import { useRemote, type ModelReport, type Scores } from '../api'
import { DecisionFlow, type FlowKind } from '../components/DecisionFlow'
import { CompactBars, ErrorHistogram, PredictionScatter, Value } from '../components/evaluation'
import { FranceMap } from '../components/FranceMap'
import { Notice } from '../components/Notice'
import { usePageTitle } from '../components/usePageTitle'
import { MODELS_READY } from '../config'
import { euros, number } from '../format'
import { ZONES, findOption } from '../listing'

const MODELS: { name: string; kind: FlowKind; idea: string }[] = [
  { name: 'Régression linéaire simple', kind: 'simple', idea: 'Une seule variable, une droite.' },
  { name: 'Régression linéaire multiple', kind: 'multiple', idea: 'Toutes les variables, chacune avec son poids.' },
  { name: 'Random Forest', kind: 'forest', idea: 'Des arbres en parallèle, puis leur moyenne.' },
  { name: 'XGBoost', kind: 'boosting', idea: 'Des arbres en série, chacun corrige le précédent.' },
]
const DEFAULT_MODEL = 'XGBoost'

/** Variables d'entrée. L'API emploie les mêmes noms pour leurs importances. */
const FEATURES: { name: string; icon: LucideIcon }[] = [
  { name: 'Destination', icon: MapPin },
  { name: 'Type de bien', icon: House },
  { name: 'Espace loué', icon: DoorOpen },
  { name: 'Voyageurs', icon: Users },
  { name: 'Chambres', icon: BedDouble },
  { name: 'Lits', icon: BedSingle },
  { name: 'Salles de bain', icon: Bath },
  { name: 'Équipements', icon: Sofa },
]
const EQUAL_WEIGHTS = FEATURES.map(() => 1)

const ratio = (value: number) =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

interface Metric {
  key: keyof Scores
  label: string
  title: string
  best: (...values: number[]) => number
  format: (value: number) => string
}

const METRICS: Metric[] = [
  { key: 'mae', label: 'MAE', title: 'Erreur absolue moyenne', best: Math.min, format: euros },
  { key: 'rmse', label: 'RMSE', title: 'Erreur quadratique moyenne', best: Math.min, format: euros },
  { key: 'r2', label: 'R²', title: 'Variance expliquée', best: Math.max, format: ratio },
]

const ZONES_BY_NAME = [...ZONES].sort((a, b) => a.label.localeCompare(b.label, 'fr'))

function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', notify)
      return () => media.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
  )
}

export function PerformancePage() {
  usePageTitle('Performances des modèles')
  const [params, setParams] = useSearchParams()
  const [choice, setChoice] = useState<string | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [turn, setTurn] = useState(0)
  const [paused, setPaused] = useState(false)
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const vertical = useMedia('(max-width: 44rem)')
  const still = paused || reduced
  const zone = findOption(ZONES, params.get('zone'))

  const remote = useRemote<ModelReport>(`/api/models${zone ? `?zone=${zone.value}` : ''}`, MODELS_READY)
  // Pendant un changement de zone, les résultats précédents restent affichés, estompés.
  const [latest, setLatest] = useState<ModelReport | null>(null)
  if (remote.status === 'ready' && remote.data !== latest) setLatest(remote.data)
  const loading = remote.status === 'loading'
  const report = loading || remote.status === 'ready' ? latest : null
  const status = loading ? 'Chargement' : remote.status === 'error' ? 'Indisponible' : 'Pas encore évalué'

  // Un seul modèle est observé à la fois, dans toute la page.
  const model = MODELS.find(({ name }) => name === (choice ?? report?.selected)) ?? MODELS.find(({ name }) => name === DEFAULT_MODEL)!
  const resultOf = (name: string) => report?.models.find((item) => item.name === name)
  const result = resultOf(model.name)
  const importances = result?.importances

  const weights = useMemo(() => {
    const measured = FEATURES.map(({ name }) => importances?.find((item) => item.feature === name)?.weight ?? 0)
    return measured.some((weight) => weight > 0) ? measured : EQUAL_WEIGHTS
  }, [importances])
  const measured = weights !== EQUAL_WEIGHTS

  // La régression simple n'utilise qu'une variable : tant qu'elle n'est pas connue, chacune passe à son tour.
  const single = model.kind === 'simple'
  useEffect(() => {
    if (!single || measured || still || hovered !== null) return
    const timer = window.setInterval(() => setTurn((value) => (value + 1) % FEATURES.length), 2600)
    return () => window.clearInterval(timer)
  }, [single, measured, still, hovered])
  const only = !single ? null : measured ? weights.indexOf(Math.max(...weights)) : (hovered ?? turn)
  const lit = only ?? hovered

  // Sur petit écran, l'onglet actif reste visible dans la bande défilante.
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const active = tabs.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (active && tabs.current) tabs.current.scrollLeft = active.offsetLeft - (tabs.current.clientWidth - active.offsetWidth) / 2
  }, [model.name])

  /** Meilleure valeur d'un indicateur, dès que deux modèles au moins sont évalués. */
  const bestOf = (metric: Metric) =>
    report && report.models.length > 1 ? metric.best(...report.models.map((item) => item[metric.key])) : undefined

  const setZone = (value: string) =>
    setParams(value ? { zone: value } : {}, { replace: true, preventScrollReset: true })

  return (
    <div className="performance">
      <section className="stage" aria-busy={loading}>
        <div className="wrap">
          <header className="stage-head">
            <h1>Performances des modèles</h1>
            <div className="segments" role="group" aria-label="Zone géographique">
              {[{ value: '', label: 'Toutes les zones' }, ...ZONES_BY_NAME].map(({ value, label }) => (
                <button key={value} type="button" aria-pressed={value === (zone?.value ?? '')} onClick={() => setZone(value)}>
                  {label}
                </button>
              ))}
            </div>
          </header>

          <div className="model-tabs" ref={tabs} role="group" aria-label="Modèle observé">
            {MODELS.map(({ name }) => (
              <button key={name} type="button" aria-pressed={name === model.name} onClick={() => setChoice(name)}>
                {name}
                {name === report?.selected && <Check aria-label="retenu" size={16} strokeWidth={2.5} />}
              </button>
            ))}
          </div>

          <div className="flow">
            <ul className="flow-inputs" onPointerLeave={() => setHovered(null)}>
              {FEATURES.map(({ name, icon: Icon }, index) => (
                <li key={name}>
                  <button
                    type="button"
                    className={lit === index ? 'lit' : lit === null ? undefined : 'dim'}
                    aria-label={name}
                    onPointerEnter={() => setHovered(index)}
                    onFocus={() => setHovered(index)}
                    onBlur={() => setHovered(null)}
                  >
                    <Icon aria-hidden size={18} strokeWidth={1.75} />
                    <span>{name}</span>
                    {measured && <em>{number(weights[index] * 100, 0)} %</em>}
                  </button>
                </li>
              ))}
            </ul>

            <p className="flow-caption" aria-hidden>
              {lit === null ? 'Touchez une variable pour suivre son parcours' : FEATURES[lit].name}
            </p>

            <DecisionFlow kind={model.kind} weights={weights} only={only} highlight={hovered} vertical={vertical} still={still} />

            <div className="flow-output" aria-live="polite">
              <p className="flow-target">Prix par nuit</p>
              <h2>{model.name}</h2>
              <p>{model.idea}</p>
              {result ? (
                <dl>
                  {METRICS.map((metric) => (
                    <div key={metric.key}>
                      <dt title={metric.title}>{metric.label}</dt>
                      <dd>{metric.format(result[metric.key])}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="flow-status">{status}</p>
              )}
            </div>
          </div>

          <footer className="stage-foot">
            <p>
              {measured
                ? 'Densité du flux : importance mesurée de chaque variable.'
                : "Architecture du modèle. Le flux suivra les importances mesurées après l'évaluation."}
            </p>
            {!reduced && (
              <button type="button" onClick={() => setPaused((value) => !value)}>
                {paused ? <Play aria-hidden size={16} /> : <Pause aria-hidden size={16} />}
                {paused ? 'Reprendre' : 'Pause'}
              </button>
            )}
          </footer>
        </div>
      </section>

      <div className="wrap perf-body" aria-busy={loading}>
        {remote.status === 'error' && <Notice tone="error">{remote.message}</Notice>}

        <section className="perf-section">
          <header>
            <h2>Comparaison des modèles</h2>
            <p>
              {report
                ? `${number(report.listings, 0)} annonces de test, ${new Date(report.evaluated_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`
                : status}
            </p>
          </header>
          <div className="panel table-scroll">
            <table className="model-table">
              <thead>
                <tr>
                  <th scope="col">Modèle</th>
                  {METRICS.map((metric) => (
                    <th key={metric.key} scope="col">
                      {metric.label} <span>{metric.title}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MODELS.map(({ name }) => {
                  const row = resultOf(name)
                  return (
                    <tr key={name} className={name === model.name ? 'observed' : undefined}>
                      <th scope="row">
                        <button type="button" aria-pressed={name === model.name} onClick={() => setChoice(name)}>
                          {name}
                        </button>
                        {name === report?.selected && (
                          <span className="badge">
                            <Check aria-hidden size={13} strokeWidth={2.75} />
                            Retenu
                          </span>
                        )}
                      </th>
                      {METRICS.map((metric) => {
                        const value = row?.[metric.key]
                        const top = metric.key === 'r2' ? 1 : Math.max(...(report?.models.map((item) => item[metric.key]) ?? [1]))
                        return (
                          <td key={metric.key} className={value !== undefined && value === bestOf(metric) ? 'best' : undefined}>
                            <Value>{value === undefined ? undefined : metric.format(value)}</Value>
                            <span className="track">
                              {value !== undefined && <span style={{ width: `${Math.max(0, (value / top) * 100)}%` }} />}
                            </span>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="perf-section">
          <header>
            <h2>Analyse des prédictions</h2>
            <p>{result ? model.name : status}</p>
          </header>
          <div className="perf-grid">
            <section className="panel">
              <h3>Prix réels et prix prédits</h3>
              <PredictionScatter data={result?.predictions} waiting={status} />
            </section>
            <section className="panel">
              <h3>Distribution des erreurs</h3>
              <ErrorHistogram data={result?.errors} waiting={status} />
            </section>
            <section className="panel">
              <h3>Importance des variables</h3>
              {importances?.length ? (
                <CompactBars
                  format={(value) => `${number(value * 100)} %`}
                  bars={[...importances]
                    .sort((a, b) => b.weight - a.weight)
                    .slice(0, FEATURES.length)
                    .map(({ feature, weight }) => ({ key: feature, label: feature, value: weight, highlighted: true }))}
                />
              ) : result ? (
                <p className="unavailable">Non disponible pour ce modèle</p>
              ) : (
                <CompactBars format={String} bars={FEATURES.map(({ name }) => ({ key: name, label: name, value: undefined }))} />
              )}
            </section>
          </div>
        </section>

        <section className="perf-section">
          <header>
            <h2>Performances géographiques</h2>
            <p>{result ? model.name : status}</p>
          </header>
          <div className="panel geography">
            <FranceMap
              zones={ZONES_BY_NAME.map(({ value, label }) => {
                const scores = result?.by_zone.find((item) => item.zone === value)
                return { value, label, score: scores && euros(scores.mae) }
              })}
              selected={zone?.value}
              onSelect={(value) => setZone(value === zone?.value ? '' : value)}
            />
            <ul className="zones">
              {ZONES_BY_NAME.map(({ value, label }) => {
                const scores = result?.by_zone.find((item) => item.zone === value)
                return (
                  <li key={value}>
                    <button
                      type="button"
                      aria-pressed={value === zone?.value}
                      onClick={() => setZone(value === zone?.value ? '' : value)}
                    >
                      <strong>{label}</strong>
                      <span className="zone-scores">
                        {METRICS.map((metric) => (
                          <span key={metric.key}>
                            <small>{metric.label}</small>
                            <Value>{scores && metric.format(scores[metric.key])}</Value>
                          </span>
                        ))}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  )
}
