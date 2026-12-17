import { useEffect, useState } from 'react'
import type { Listing } from './listing'

export interface MarketStats {
  listings: number
  updated_at: string
  median_price: number
  price_q1: number
  price_q3: number
  distribution: { from: number; to: number; count: number }[]
  by_zone: { key: string; median_price: number }[]
  by_property_type: { key: string; median_price: number }[]
  by_accommodates: { accommodates: number; median_price: number }[]
}

/** MAE et RMSE en euros. */
export interface Scores {
  mae: number
  rmse: number
  r2: number
}

export interface ModelResult extends Scores {
  name: string
  /** Échantillon des annonces de test, prix par nuit en euros. */
  predictions: { actual: number; predicted: number }[]
  /** Écarts « prédit moins réel », en euros, par tranches contiguës. */
  errors: { from: number; to: number; count: number }[]
  /** Parts comprises entre 0 et 1, ou null si le modèle ne les fournit pas. */
  importances: { feature: string; weight: number }[] | null
  /** Toujours les quatre zones, quel que soit le filtre. */
  by_zone: (Scores & { zone: string; listings: number })[]
}

export interface ModelReport {
  /** Null tant qu'aucun modèle n'est retenu. */
  selected: string | null
  evaluated_at: string
  /** Nombre d'annonces de test. */
  listings: number
  models: ModelResult[]
}

export class ApiError extends Error {}

async function request(path: string, init: RequestInit): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(path, init)
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new ApiError('Le service est injoignable. Vérifiez votre connexion, puis réessayez.')
  }
  if (response.status === 422) {
    throw new ApiError('Ces caractéristiques ne sont pas acceptées. Modifiez-les, puis réessayez.')
  }
  if (!response.ok) throw new ApiError('Le service ne répond pas. Réessayez dans un instant.')
  return response.json().catch(() => {
    throw new ApiError('Le service a renvoyé une réponse illisible.')
  })
}

/** Demande une estimation et renvoie le prix par nuit, en euros. */
export async function predictPrice(listing: Listing, signal: AbortSignal): Promise<number> {
  const body = await request('/api/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(listing),
    signal,
  })
  const price = (body as { price?: unknown } | null)?.price
  if (typeof price !== 'number' || !Number.isFinite(price)) {
    throw new ApiError("Le service n'a pas renvoyé de prix exploitable.")
  }
  return price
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
