import { RotateCcw } from 'lucide-react'
import { euros, number } from '../format'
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
          <p>{estimate.local === false
            ? "Ce quartier est inconnu. L’estimation utilise la destination seule."
            : estimate.local
              ? "Prix indicatif tenant compte du quartier et des caractéristiques du logement."
              : "Prix indicatif pour cette destination, sans précision de quartier."}</p>
          {estimate.context && (
            <div className="estimate-context">
              <strong>{estimate.context.count === 0 ? 'Aucune annonce comparable'
                : number(estimate.context.count, 0) + (estimate.context.count === 1 ? ' annonce comparable' : ' annonces comparables')}</strong>
              {estimate.context.median_price !== undefined && (
                <p>Prix médian {estimate.context.nearby ? 'à moins de 1,5 km du centre du secteur' : 'dans la destination'} · {euros(estimate.context.median_price)}</p>
              )}
              <p>Couverture {estimate.context.coverage}. En validation, l’écart relatif médian pour ce niveau de couverture était de {number(estimate.context.typical_error * 100)} %.</p>
            </div>
          )}
          <p className="estimate-model">Estimation par {estimate.model}</p>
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
