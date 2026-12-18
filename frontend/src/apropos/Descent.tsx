import type { CSSProperties } from 'react'
import { number } from '../format'
import { MODELS } from './story'

const HIGHEST = MODELS[0]!.mae

/** Les modèles testés, du moins bon au meilleur. Les hauteurs partent de zéro. */
export function Descent() {
  return (
    <ol className="ab-descent">
      {MODELS.map(({ name, note, mae }) => (
        <li key={name} style={{ '--size': `${(mae / HIGHEST) * 100}%` } as CSSProperties}>
          <div className="ab-step">
            <strong>{number(mae)} €</strong>
          </div>
          <p>
            <b>{name}</b>
            {note}
          </p>
        </li>
      ))}
    </ol>
  )
}
