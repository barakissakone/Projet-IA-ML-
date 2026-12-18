import { useEffect, useRef, useState } from 'react'
import { ApiError, predictPrice, type Prediction } from './api'
import { ESTIMATION_READY } from './config'
import { EMPTY_DRAFT, isComplete, suggestRooms, type Draft } from './listing'

export type Estimate =
  | { status: 'idle' }
  | { status: 'loading' }
  | ({ status: 'success' } & Prediction)
  | { status: 'unavailable' }
  | { status: 'error'; message: string }

export interface Estimation {
  draft: Draft
  estimate: Estimate
  update: (changes: Partial<Draft>) => void
  submit: () => Promise<void>
}

const ROOMS = ['bedrooms', 'beds', 'bathrooms'] as const

/** Logement décrit et estimation associée, conservés d'une page à l'autre. */
export function useEstimation(): Estimation {
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [estimate, setEstimate] = useState<Estimate>({ status: 'idle' })
  const pending = useRef<AbortController | null>(null)
  /** Pièces réglées par le visiteur : elles ne sont plus préremplies. */
  const chosen = useRef(new Set<string>())

  useEffect(() => () => pending.current?.abort(), [])

  // Une estimation ne vaut que pour le logement décrit : tout changement l'efface.
  function update(changes: Partial<Draft>) {
    pending.current?.abort()
    for (const room of ROOMS) if (room in changes) chosen.current.add(room)
    const kept = [...chosen.current]
    setDraft((current) => {
      const next = { ...current, ...changes }
      // Un quartier et une adresse n'existent que dans leur destination.
      const moved = next.zone !== current.zone
      if (moved) next.quartier = null
      if (moved || changes.quartier) Object.assign(next, { address: null, latitude: null, longitude: null })
      const suggested = Object.entries(suggestRooms(next)).filter(([room]) => !kept.includes(room))
      return { ...next, ...Object.fromEntries(suggested) }
    })
    setEstimate({ status: 'idle' })
  }

  async function submit() {
    if (!isComplete(draft)) return
    if (!ESTIMATION_READY) return setEstimate({ status: 'unavailable' })
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    setEstimate({ status: 'loading' })

    try {
      const prediction = await predictPrice(draft, controller.signal)
      if (!controller.signal.aborted) setEstimate({ status: 'success', ...prediction })
    } catch (error) {
      if (controller.signal.aborted) return
      setEstimate({
        status: 'error',
        message: error instanceof ApiError ? error.message : "L'estimation a échoué. Réessayez.",
      })
    }
  }

  return { draft, estimate, update, submit }
}
