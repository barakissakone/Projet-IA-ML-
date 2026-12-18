import { useEffect, useState } from 'react'
import type { Draft, Listing, Zone } from './listing'

export interface MarketStats {
  listings: number
  updated_at: string
  median_price: number
  price_q1: number
  price_q3: number
  /** La dernière tranche est ouverte : `to` vaut null. */
  distribution: { from: number; to: number | null; count: number }[]
  by_zone: { key: string; median_price: number }[]
  by_property_type: { key: string; median_price: number }[]
  by_accommodates: { accommodates: number; median_price: number }[]
  /** Quartiers les plus chers, au moins 30 annonces chacun. Vide sans destination choisie. */
  by_neighbourhood: { key: string; median_price: number; listings: number }[]
}

/** MAE et RMSE en euros. */
export interface Scores {
  mae: number
  rmse: number
  r2: number
}

export interface ModelResult extends Scores {
  name: string
  /** Échantillon de couples de prix anonymes sous le plafond du graphique. */
  predictions: { actual: number; predicted: number }[]
  /** Écarts « prédit moins réel », en euros, par tranches contiguës. */
  errors: { from: number; to: number; count: number }[]
  /** Parts comprises entre 0 et 1, ou null si le modèle ne les fournit pas. */
  importances: { feature: string; weight: number }[] | null
  /** Toujours les quatre zones, quel que soit le filtre. */
  by_zone: (Scores & { zone: string; listings: number })[]
  /** Écarts trop grands pour l'histogramme. */
  errors_outside: number
  /** Scores sur les séjours de 7 nuits ou moins, proches de l'usage du site. */
  short_stays: Scores & { listings: number }
  /** Scores sans les prix extrêmes, bornés par l'entraînement. */
  usual_prices: Scores & { listings: number }
  /** Erreurs sur toutes les zones, selon le prix réel puis selon le nombre d'annonces semblables. */
  by_price: ErrorGroup[]
  by_coverage: ErrorGroup[]
  train_seconds: number
  /** Temps de calcul de 1 000 estimations, en millisecondes. */
  predict_ms: number
}

/** `relative_error` est l'écart relatif médian : 0,2 pour 20 % du prix réel. */
export interface ErrorGroup {
  label: string
  listings: number
  mae: number
  relative_error: number
}

export interface ModelReport {
  /** Null tant qu'aucun modèle n'est retenu. */
  selected: string | null
  /** Modèle chargé par l'API en ce moment, qui calcule les estimations. */
  served: string | null
  /** Comparaison qui a servi au choix, de la plus petite erreur à la plus grande. */
  validation: {
    listings: number
    /** `eligible` est faux si le modèle a prédit des prix nuls ou négatifs. */
    models: { name: string; mae: number; eligible: boolean }[]
  }
  evaluated_at: string
  /** Nombre d'annonces de test. */
  listings: number
  /** Limites d'affichage des graphiques, en euros. */
  price_limit: number
  error_limit: number
  /** MAE du modèle retenu selon la précision de la position, sur les mêmes annonces de test. */
  localisation?: { mae_destination: number; mae_quartier: number; mae_coordonnees: number }
  models: ModelResult[]
}

export class ApiError extends Error {}

/** Une API hébergée gratuitement s'endort sans visite et met jusqu'à une minute à redémarrer. */
export const WAKE = { delay: 3000, limit: 90000 }

/** Pendant le réveil, l'hébergeur répond par une page d'attente, jamais par le JSON de FastAPI. */
function asleep(response: Response): boolean {
  return [502, 503, 504].includes(response.status) && !response.headers.get('content-type')?.includes('json')
}

function pause(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    }, { once: true })
  })
}

/** Réessaie tant que l'API se réveille, dans la limite de WAKE.limit. */
async function reach(path: string, init: RequestInit): Promise<Response> {
  const start = Date.now()
  for (;;) {
    try {
      const response = await fetch(path, init)
      if (!asleep(response) || Date.now() - start >= WAKE.limit) return response
    } catch (error) {
      if (init.signal?.aborted || Date.now() - start >= WAKE.limit) throw error
    }
    await pause(WAKE.delay, init.signal)
  }
}

/** Réveille l'API dès l'ouverture du site, avant la première estimation. */
export function wakeApi() {
  fetch('/api/health').catch(() => undefined)
}

async function request(path: string, init: RequestInit): Promise<unknown> {
  let response: Response
  try {
    response = await reach(path, init)
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new ApiError('Le service est injoignable. Vérifiez votre connexion, puis réessayez.')
  }
  if (response.status === 404 && path.startsWith('/api/market')) {
    const body = await response.json().catch(() => null)
    if (body?.detail === "Trop peu d'annonces pour cette sélection.") return null
  }
  if (response.status === 422) {
    throw new ApiError('Ces caractéristiques ne sont pas acceptées. Modifiez-les, puis réessayez.')
  }
  if (response.status === 404) throw new ApiError("Trop peu d'annonces pour cette sélection. Retirez un filtre.")
  if (!response.ok) throw new ApiError('Le service ne répond pas. Réessayez dans un instant.')
  return response.json().catch(() => {
    throw new ApiError('Le service a renvoyé une réponse illisible.')
  })
}

/** Annonces réelles comparables. Elles situent l'estimation, sans la modifier. */
export interface Context {
  count: number
  /** Absent s'il y a moins de 10 annonces. */
  median_price?: number
  /** Vrai si ces annonces sont à moins de 1,5 km. */
  nearby: boolean
  coverage: 'bonne' | 'moyenne' | 'faible'
  typical_error: number
}

/** Prix par nuit, en euros, et nom du modèle qui l'a calculé. */
export interface Prediction {
  price: number
  model: string
  /** Absent si les annonces comparables sont indisponibles, à distinguer de `count: 0`. */
  context?: Context
  /** Faux si le quartier choisi est inconnu du modèle, absent sans quartier. */
  local?: boolean
}

/** Demande une estimation à l'API. */
export async function predictPrice(draft: Listing & Pick<Draft, 'address'>, signal: AbortSignal): Promise<Prediction> {
  const { address: _, ...listing } = draft
  const body = await request('/api/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(listing),
    signal,
  })
  const { price, model, context, quartier_utilise } = (body ?? {}) as {
    price?: unknown; model?: unknown; context?: Context; quartier_utilise?: boolean
  }
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || typeof model !== 'string') {
    throw new ApiError("Le service n'a pas renvoyé de prix exploitable.")
  }
  return { price, model, context, local: listing.quartier ? Boolean(quartier_utilise) : undefined }
}

export interface Address {
  label: string
  latitude: number
  longitude: number
}

/** Adresses de la destination correspondant à la saisie. */
export async function searchAddresses(text: string, zone: Zone, signal: AbortSignal): Promise<Address[]> {
  const query = new URLSearchParams({ zone, q: text })
  return (await request(`/api/addresses?${query}`, { signal })) as Address[]
}

export type Remote<T> =
  | { status: 'unavailable' }
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string }

/** Charge une ressource de l'API, seulement si le service est ouvert. */
export function useRemote<T>(path: string, enabled: boolean): Remote<T> {
  const [state, setState] = useState<Remote<T>>({ status: enabled ? 'loading' : 'unavailable' })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    setState({ status: 'loading' })
    request(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: 'ready', data: data as T })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState({ status: 'error', message: error instanceof ApiError ? error.message : 'Le chargement a échoué.' })
      })
    return () => controller.abort()
  }, [path, enabled])

  return state
}
