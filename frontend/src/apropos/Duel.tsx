import type { CSSProperties } from 'react'
import { number } from '../format'
import { DUEL, LEAD, SAMPLES, SEPTEMBER } from './story'

const METHOD = [
  { month: 'Mars', role: 'pour apprendre', text: `${number(SAMPLES.march)} annonces.` },
  { month: 'Juin', role: 'pour choisir', text: `${number(SAMPLES.june)} nouvelles annonces, les mêmes pour tous les modèles.` },
  {
    month: 'Septembre',
    role: 'pour vérifier',
    text: `${number(SAMPLES.september)} autres annonces : ${number(SEPTEMBER.xgboost)} € pour XGBoost, ${number(SEPTEMBER.catboost)} € pour CatBoost.`,
  },
]

/** Les deux meilleurs modèles côte à côte, puis la méthode qui a permis de choisir. */
export function Duel() {
  return (
    <>
      <div className="ab-duel">
        <div className="ab-ring">
          <p className="ab-fighters" aria-hidden>
            <strong>XGBoost</strong>
            <span>CatBoost</span>
          </p>
          <dl>
            {DUEL.map(({ label, unit, xgboost, catboost }) => {
              const longest = Math.max(xgboost, catboost)
              return (
                <div key={label}>
                  <dt>{label}</dt>
                  {[xgboost, catboost].map((value, side) => (
                    <dd
                      key={side}
                      className={[value < longest && 'won', value < longest * 0.3 && 'short'].filter(Boolean).join(' ')}
                      style={{ '--size': `${(value / longest) * 100}%` } as CSSProperties}
                    >
                      <i />
                      <span>
                        <span className="sr-only">{side === 0 ? 'XGBoost : ' : 'CatBoost : '}</span>
                        {number(value)} {unit}
                      </span>
                    </dd>
                  ))}
                </div>
              )
            })}
          </dl>
          <p className="ab-ring-note">Résultats de juin. Plus la barre est courte, mieux c'est.</p>
        </div>

        <div className="ab-verdict">
          <p className="ab-lead">
            <strong>{number(LEAD.mean)} €</strong>
            d'erreur en moins par nuit
          </p>
          <p>
            L'avance est petite mais régulière : entre {number(LEAD.low)} et {number(LEAD.high)}&nbsp;€, avec 95&nbsp;%
            de confiance. Et XGBoost s'entraîne cinq fois plus vite.
          </p>
        </div>
      </div>

      <ol className="ab-method" aria-label="Notre méthode de validation">
        {METHOD.map(({ month, role, text }) => (
          <li key={month}>
            <h3>
              {month} <span>{role}</span>
            </h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </>
  )
}
