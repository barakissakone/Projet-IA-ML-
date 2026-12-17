import { RotateCcw } from 'lucide-react'
import { euros } from '../format'
import type { Estimate } from '../useEstimation'

/** Prix estimé par nuit, dans chacun de ses états. */
export function PriceResult({ estimate, onRetry }: { estimate: Estimate; onRetry: () => void }) {
  return (
    <div className="price-result" aria-live="polite">
      <p className="price-label">Prix estimé par nuit</p>

      {(estimate.status === 'loading' || estimate.status === 'idle') && (
        <>
          <p className="price-loading">
            <span className="sr-only">Calcul en cours</span>
          </p>
          <p>Nous comparons votre logement aux annonces de sa destination.</p>
        </>
      )}

      {estimate.status === 'success' && (
        <>
          <p className="price-value">{euros(estimate.price)}</p>
          <p>Un prix indicatif, calculé à partir des caractéristiques de votre logement.</p>
        </>
      )}

      {estimate.status === 'unavailable' && (
        <>
          <p className="price-soon">Bientôt disponible</p>
          <p>
            Notre moteur d'estimation n'est pas encore ouvert. Dès son lancement, le prix de votre logement
            s'affichera ici.
          </p>
        </>
      )}

      {estimate.status === 'error' && (
        <>
          <p className="price-soon">Estimation interrompue</p>
          <p>{estimate.message}</p>
          <button type="button" className="button" onClick={onRetry}>
            <RotateCcw aria-hidden size={18} />
            Réessayer
          </button>
        </>
      )}
    </div>
  )
}
