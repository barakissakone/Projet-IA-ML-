import { ChartColumn, CloudOff, Info, RotateCcw } from 'lucide-react'
import { Link } from 'react-router'
import type { Context } from '../api'
import { count, euros } from '../format'
import type { Estimate } from '../useEstimation'

/** Ce que disent les annonces réelles. Un cas rare et une panne sont deux messages différents. */
function landmark(context: Context | undefined) {
  if (!context) {
    return {
      icon: CloudOff,
      title: 'Annonces comparables indisponibles',
      text: "Réessayez plus tard. Le prix estimé n'en dépend pas.",
    }
  }
  const { count: listings, median_price, nearby, coverage } = context
  if (coverage === 'faible' || median_price === undefined) {
    return {
      icon: Info,
      title: 'Estimation indicative',
      text:
        listings === 0
          ? "Aucun logement similaire n'est disponible dans nos données."
          : 'Peu de logements similaires sont disponibles dans nos données.',
    }
  }
  return {
    icon: ChartColumn,
    title: count(listings, 'annonce comparable', 'annonces comparables'),
    text: `Prix médian réel ${nearby ? 'à moins de 1,5 km' : 'dans cette destination'} : ${euros(median_price)}.`,
  }
}

function Landmark({ context }: { context: Context | undefined }) {
  const { icon: Icon, title, text } = landmark(context)
  return (
    <div className="landmark" role="note">
      <Icon aria-hidden size={20} strokeWidth={1.75} />
      <p>
        <strong>{title}</strong>
        {text}
      </p>
    </div>
  )
}

interface PriceResultProps {
  estimate: Estimate
  nights: number
  onRetry: () => void
}

/** Prix estimé par nuit, dans chacun de ses états. */
export function PriceResult({ estimate, nights, onRetry }: PriceResultProps) {
  return (
    <div className="price-result" aria-live="polite">
      <p className="price-label">Prix estimé par nuit</p>

      {(estimate.status === 'loading' || estimate.status === 'idle') && (
        <>
          <p className="price-loading">
            <span className="sr-only">Calcul en cours</span>
          </p>
          <p>Notre modèle calcule votre prix.</p>
        </>
      )}

      {estimate.status === 'success' && (
        <>
          <p className="price-value">{euros(estimate.price)}</p>
          <p>Prix indicatif pour un séjour de {count(nights, 'nuit', 'nuits')}.</p>
          {estimate.local === false && <p>Ce quartier est inconnu du modèle : l’estimation utilise la destination seule.</p>}
          <p className="price-model">
            Modèle <strong>{estimate.model}</strong>, <Link to="/performances">voir sa fiabilité</Link>
          </p>
          <Landmark context={estimate.context} />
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
