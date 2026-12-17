import { ArrowRight, ArrowUpRight, BadgeEuro, ClipboardList, ScanSearch } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Select } from '../components/fields'
import { Photo } from '../components/Photo'
import { usePageTitle } from '../components/usePageTitle'
import { PROPERTY_TYPES, ZONES, withPropertyType, type Zone } from '../listing'
import type { Estimation } from '../useEstimation'

const GUESTS = Array.from({ length: 16 }, (_, index) => ({
  value: String(index + 1),
  label: index === 0 ? '1 voyageur' : `${index + 1} voyageurs`,
}))

const STEPS = [
  {
    icon: ClipboardList,
    title: 'Décrivez votre bien',
    text: 'Destination, type de bien, capacité : trois étapes courtes, sans inscription.',
  },
  {
    icon: ScanSearch,
    title: 'Nous le comparons',
    text: 'Le moteur rapproche ses caractéristiques de celles des annonces publiées dans la même destination.',
  },
  {
    icon: BadgeEuro,
    title: 'Fixez votre prix',
    text: 'Vous obtenez un prix par nuit, à ajuster librement en changeant un équipement ou une chambre.',
  },
]

export function HomePage({ draft, update }: Estimation) {
  usePageTitle('Estimez votre logement')
  const navigate = useNavigate()
  const [zone, setZone] = useState<string>(draft.zone ?? '')
  const [guests, setGuests] = useState(String(draft.accommodates))

  function start(event: FormEvent) {
    event.preventDefault()
    update({ zone: (zone || null) as Zone | null, accommodates: Number(guests) || draft.accommodates })
    navigate(zone ? '/estimation?etape=2' : '/estimation')
  }

  return (
    <>
      <section className="hero">
        <Photo name="hero" sizes="100vw" priority className="hero-photo" />
        <div className="wrap">
          <h1>Découvrez le potentiel locatif de votre logement.</h1>
          <p>Un prix par nuit, fondé sur les annonces de votre destination.</p>
          <form className="quick-start" onSubmit={start}>
            <Select label="Destination" placeholder="Où se situe-t-il ?" options={ZONES} value={zone} onChange={setZone} />
            <Select label="Capacité" placeholder="Voyageurs" options={GUESTS} value={guests} onChange={setGuests} />
            <button type="submit" className="button">
              Estimer mon logement
              <ArrowRight aria-hidden size={18} />
            </button>
          </form>
        </div>
      </section>

      <section className="wrap section">
        <div className="section-head">
          <h2>Quatre destinations, quatre marchés</h2>
          <p>Un même bien ne se loue pas au même prix à Lyon et à Biarritz. Choisissez la vôtre.</p>
        </div>
        <div className="destinations">
          {ZONES.map((item) => (
            <Link
              key={item.value}
              to="/estimation?etape=2"
              className={`destination ${item.value}`}
              onClick={() => update({ zone: item.value })}
            >
              <Photo name={item.image} sizes="(max-width: 700px) 100vw, 750px" />
              <span className="destination-text">
                <strong>{item.label}</strong>
                <span>{item.tagline}</span>
              </span>
              <ArrowUpRight aria-hidden className="destination-arrow" size={24} />
            </Link>
          ))}
        </div>
      </section>

      <section className="section collection">
        <div className="wrap">
          <div className="section-head">
            <h2>Du studio en ville à la villa avec piscine</h2>
            <p>Partez du bien qui ressemble le plus au vôtre.</p>
          </div>
          <ul className="properties">
            {PROPERTY_TYPES.map((item) => (
              <li key={item.value}>
                <Link
                  to={draft.zone ? '/estimation?etape=3' : '/estimation'}
                  onClick={() => update(withPropertyType(draft, item.value))}
                >
                  <span className="property-frame">
                    <Photo name={item.image} alt="" sizes="(max-width: 900px) 60vw, 270px" />
                  </span>
                  <strong>{item.label}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="wrap section how">
        <div className="how-photo">
          <Photo name="terrasse" sizes="(max-width: 900px) 100vw, 560px" />
        </div>
        <div>
          <h2>Votre estimation en trois étapes</h2>
          <ol>
            {STEPS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon aria-hidden size={28} strokeWidth={1.5} />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  )
}
