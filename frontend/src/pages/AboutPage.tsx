import { ArrowDown } from 'lucide-react'
import { Link } from 'react-router'
import { Descent } from '../apropos/Descent'
import { Duel } from '../apropos/Duel'
import { MarketMap } from '../apropos/MarketMap'
import { FINAL, SAMPLES } from '../apropos/story'
import { usePageTitle } from '../components/usePageTitle'
import { number } from '../format'
import '../styles/about.css'

const RESULTS = [
  { value: `${number(FINAL.median, 0)} €`, label: "d'écart ou moins pour une estimation sur deux" },
  { value: `${number(FINAL.mae)} €`, label: "d'écart moyen, tiré vers le haut par les logements de luxe" },
  { value: number(FINAL.r2, 2), label: `de R², et ${number(FINAL.r2Usual, 2)} sans les ${FINAL.extremes} prix extrêmes` },
]

const TEAM = [
  { name: 'Clément Machado', text: 'Collecte, fusion des données et modélisation' },
  { name: 'Ayemene Marcel Yao', text: 'Analyse exploratoire, prétraitement et nettoyage' },
  { name: 'Barakissa Kone', text: 'Modélisation, optimisation, site, API et intégration' },
]

export function AboutPage() {
  usePageTitle('Notre modèle')

  return (
    <div className="about">
      <section className="ab-hero">
        <div className="wrap">
          <div className="ab-hero-text">
            <h1>Apprendre le prix d'une nuit</h1>
            <p>Combien vaut un logement qui n'a encore aucun avis ? Quatre marchés et de vraies annonces pour y répondre.</p>
            <a className="button light" href="#demarche">
              Suivre notre démarche
              <ArrowDown aria-hidden size={18} />
            </a>
          </div>
          <MarketMap />
        </div>
      </section>

      <section className="wrap ab-section" id="demarche">
        <div className="ab-split-head">
          <h2>Notre modèle final&nbsp;: XGBoost</h2>
          <p>
            Mille petits arbres de décision, chacun corrigeant les précédents. Testé sur {number(FINAL.test)} annonces
            qu'il n'avait jamais vues.
          </p>
        </div>
        <dl className="ab-results">
          {RESULTS.map(({ value, label }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap ab-section ab-flush">
        <div className="ab-descent-head">
          <h2>Nos expérimentations</h2>
          <p>Écart moyen de chaque modèle, sur les mêmes {number(SAMPLES.june)} annonces.</p>
        </div>
        <Descent />
      </section>

      <section className="ab-section ab-final">
        <div className="wrap">
          <h2>Pourquoi XGBoost&nbsp;?</h2>
          <Duel />
        </div>
      </section>

      <section className="wrap ab-section ab-team">
        <h2>Notre équipe</h2>
        <ul>
          {TEAM.map(({ name, text }) => (
            <li key={name}>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <p className="ab-sources">
          Données <a href="https://insideairbnb.com/get-the-data/">Inside Airbnb</a>. Le détail des scores est sur la
          page <Link to="/performances">Performances IA</Link>.
        </p>
      </section>
    </div>
  )
}
