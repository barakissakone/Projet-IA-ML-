import {
  AirVent, ArrowLeft, ArrowRight, ChartColumn, ArrowUpDown, Bath, BedDouble, BedSingle, Check, CookingPot, DoorClosed, KeyRound,
  Flame, Palmtree, Waves, Utensils, Pencil, SquareParking, Tv, Users, UsersRound, WashingMachine, WavesLadder, Wifi, type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Counter, PhotoChoice, Tile } from '../components/fields'
import { ListingSummary, listingTitle } from '../components/ListingSummary'
import { Notice } from '../components/Notice'
import { Photo } from '../components/Photo'
import { QuartierField } from '../components/QuartierField'
import { PriceResult } from '../components/PriceResult'
import { usePageTitle } from '../components/usePageTitle'
import { ESTIMATION_READY } from '../config'
import { count } from '../format'
import {
  AMENITIES, AMENITY_GROUPS, PROPERTY_TYPES, ROOM_TYPES, ZONES, findOption, stayError, withPropertyType,
  type Amenity, type Draft, type RoomType,
} from '../listing'
import type { Estimation } from '../useEstimation'

const STEPS = [
  { label: 'Destination', title: 'Où se situe votre logement ?', intro: 'Touchez une photo pour passer à la suite.' },
  { label: 'Logement', title: 'Quel bien proposez-vous ?', intro: 'Choisissez le plus proche du vôtre, la suite est déjà préremplie.' },
  { label: 'Capacité', title: 'Combien de personnes accueille-t-il ?', intro: 'Indiquez les voyageurs, nous préremplissons les pièces. Corrigez si besoin.' },
]
const RESULT = STEPS.length + 1

/** Laisse voir la photo cochée avant de passer à la suite. */
const ADVANCE_DELAY = 280

const ROOM_ICONS: Record<RoomType, LucideIcon> = {
  'Entire home/apt': KeyRound,
  'Private room': DoorClosed,
  'Shared room': UsersRound,
  'Hotel room': BedDouble,
}

const AMENITY_ICONS: Record<Amenity, LucideIcon> = {
  Wifi,
  Kitchen: CookingPot,
  Washer: WashingMachine,
  TV: Tv,
  'Air conditioning': AirVent,
  Elevator: ArrowUpDown,
  'Free parking': SquareParking,
  Pool: WavesLadder,
  Dishwasher: Utensils,
  'Hot tub': Waves,
  'Beach access': Palmtree,
  'Indoor fireplace': Flame,
}

/** Dernière étape accessible compte tenu de ce qui est déjà rempli. */
function furthestStep(draft: Draft): number {
  if (!draft.zone) return 1
  if (!draft.property_type) return 2
  return stayError(draft) ? STEPS.length : RESULT
}

export function EstimationPage({ draft, estimate, update, submit }: Estimation) {
  const [params, setParams] = useSearchParams()
  const heading = useRef<HTMLHeadingElement>(null)
  const requested = Math.trunc(Number(params.get('etape') ?? 1)) || 1
  const furthest = furthestStep(draft)
  const step = Math.min(Math.max(requested, 1), furthest)
  const previousStep = useRef(step)
  const current = STEPS[step - 1]
  usePageTitle(current?.label ?? 'Votre estimation')

  // Changer d'étape ramène en haut et annonce la nouvelle question.
  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    window.scrollTo({ top: 0, behavior: 'instant' })
    heading.current?.focus({ preventScroll: true })
  }, [step])

  const advance = useRef(0)
  useEffect(() => () => window.clearTimeout(advance.current), [step])

  // Arriver sur le résultat lance le calcul, y compris par le bouton « suivant » du navigateur.
  useEffect(() => {
    if (step === RESULT && estimate.status === 'idle') void submit()
  })

  if (requested !== step) return <Navigate to={`?etape=${step}`} replace />

  const goTo = (next: number) => setParams({ etape: String(next) })

  function goToNextSoon() {
    window.clearTimeout(advance.current)
    advance.current = window.setTimeout(() => goTo(step + 1), ADVANCE_DELAY)
  }

  if (!current) {
    const property = findOption(PROPERTY_TYPES, draft.property_type)
    return (
      <div className="wrap result">
        <h1 ref={heading} tabIndex={-1}>
          {listingTitle(draft)}
        </h1>
        <div className="result-card">
          <div className="result-photo">
            <Photo name={property?.image ?? 'salon'} alt="" sizes="(max-width: 900px) 100vw, 680px" priority />
          </div>
          <div className="result-body">
            <PriceResult estimate={estimate} onRetry={() => void submit()} />
            <ListingSummary draft={draft} />
            <div className="result-actions">
              <button type="button" className="button outline" onClick={() => goTo(3)}>
                <Pencil aria-hidden size={18} />
                Modifier mon logement
              </button>
              <Link className="ghost" to={`/marche?zone=${draft.zone}&property_type=${draft.property_type}`}>
                <ChartColumn aria-hidden size={18} />
                Voir le marché
              </Link>
            </div>
          </div>
        </div>

        <section className="elsewhere">
          <h2>Et si ce bien était ailleurs ?</h2>
          <p>Changer de destination conserve les caractéristiques du bien et réinitialise le quartier.</p>
          <PhotoChoice
            legend="Changer de destination"
            name="elsewhere"
            layout="quartet"
            options={ZONES}
            value={draft.zone}
            onChange={(zone) => {
              update({ zone: zone.value })
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        </section>
      </div>
    )
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (canContinue) goTo(step + 1)
  }

  const error = stayError(draft)
  const canContinue = furthest > step
  const photo = findOption(PROPERTY_TYPES, draft.property_type)?.image ?? findOption(ZONES, draft.zone)?.image ?? 'salon'

  return (
    <form className="wizard" onSubmit={handleSubmit}>
      <div className="wrap wizard-grid">
        <div>
          <ol className="progress" aria-label="Étapes de l'estimation">
            {STEPS.map((item, index) => {
              const position = index + 1
              return (
                <li key={item.label} className={position <= step ? 'reached' : undefined}>
                  <button
                    type="button"
                    aria-current={position === step ? 'step' : undefined}
                    disabled={position > furthest}
                    onClick={() => goTo(position)}
                  >
                    {position < step && <Check aria-hidden size={16} strokeWidth={2.5} />}
                    {item.label}
                  </button>
                </li>
              )
            })}
          </ol>

          <div className="step" key={step}>
            <h1 ref={heading} tabIndex={-1}>
              {current.title}
            </h1>
            <p className="step-intro">{current.intro}</p>

            {step === 1 && (
              <PhotoChoice
                legend={current.title}
                name="zone"
                layout="duo"
                options={ZONES}
                value={draft.zone}
                onChange={(zone) => update({ zone: zone.value })}
                onPick={goToNextSoon}
                describe={(zone) => zone.tagline}
              />
            )}

            {step === 2 && (
              <PhotoChoice
                legend={current.title}
                name="property_type"
                layout="trio"
                options={PROPERTY_TYPES}
                value={draft.property_type}
                onChange={({ value }) => {
                  const { property_type, room_type } = withPropertyType(draft, value)
                  update({ property_type, room_type })
                }}
                onPick={goToNextSoon}
              />
            )}

            {step === 3 && (
              <>
                {draft.zone && (
                  <QuartierField key={draft.zone} zone={draft.zone} value={draft.quartier}
                    onChange={(quartier) => update({ quartier })} />
                )}
                <fieldset className="stay">
                  <legend>Séjour et surface <span>(facultatifs)</span></legend>
                  <div className="stay-fields">
                    <label>Arrivée
                      <input type="date" value={draft.checkin ?? ''}
                        onChange={(e) => update({ checkin: e.target.value || undefined })} />
                    </label>
                    <label>Départ
                      <input type="date" value={draft.checkout ?? ''}
                        onChange={(e) => update({ checkout: e.target.value || undefined })} />
                    </label>
                    <label>Surface (m²)
                      <input type="number" min="9" max="400" step="any" placeholder="Ex. 45"
                        value={draft.surface ?? ''}
                        onChange={(e) => update({ surface: e.target.value ? e.target.valueAsNumber : undefined })} />
                    </label>
                  </div>
                  <p role="status" className={error ? 'stay-error' : ''}>
                    {error || 'Séjour de 1 à 30 nuits. Sans dates, le calcul porte sur deux nuits.'}
                  </p>
                </fieldset>
                <div className="counters">
                  <Counter
                    label="Voyageurs" hint="Nombre maximum accepté" icon={Users}
                    value={draft.accommodates} min={1} max={16}
                    onChange={(accommodates) => update({ accommodates })}
                  />
                  <Counter
                    label="Chambres" hint="0 pour un studio" icon={BedDouble}
                    value={draft.bedrooms} min={0} max={10}
                    onChange={(bedrooms) => update({ bedrooms })}
                  />
                  <Counter
                    label="Lits" hint="Canapés-lits compris" icon={BedSingle}
                    value={draft.beds} min={1} max={16}
                    onChange={(beds) => update({ beds })}
                  />
                  <Counter
                    label="Salles de bain" hint="0,5 pour des toilettes séparées" icon={Bath}
                    value={draft.bathrooms} min={0} max={8} step={0.5}
                    onChange={(bathrooms) => update({ bathrooms })}
                  />
                </div>
                {draft.property_type !== 'hotel' && (
                  <fieldset className="rooms">
                    <legend>Quel espace louez-vous ?</legend>
                    <div className="tiles trio">
                      {ROOM_TYPES.filter((room) => room.value !== 'Hotel room').map((room) => (
                        <Tile
                          key={room.value}
                          type="radio"
                          name="room_type"
                          label={room.label}
                          hint={room.hint}
                          icon={ROOM_ICONS[room.value]}
                          checked={draft.room_type === room.value}
                          onChange={() => update({ room_type: room.value })}
                        />
                      ))}
                    </div>
                  </fieldset>
                )}
                <div className="amenities">
                  {AMENITY_GROUPS.map((group) => (
                    <fieldset key={group}>
                      <legend>{group}</legend>
                      <div className="tiles quad">
                        {AMENITIES.filter((amenity) => amenity.group === group).map(({ value, label }) => {
                          const checked = draft.amenities.includes(value)
                          return (
                            <Tile
                              key={value}
                              type="checkbox"
                              name={value}
                              label={label}
                              icon={AMENITY_ICONS[value]}
                              checked={checked}
                              onChange={() =>
                                update({
                                  amenities: checked
                                    ? draft.amenities.filter((item) => item !== value)
                                    : [...draft.amenities, value],
                                })
                              }
                            />
                          )
                        })}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <aside className="recap" aria-label="Récapitulatif">
          <div className="recap-photo">
            <Photo key={photo} name={photo} alt="" sizes="360px" />
          </div>
          <ListingSummary draft={draft} />
          {!ESTIMATION_READY && (
            <Notice>Le calcul du prix ouvrira prochainement. Vous pouvez déjà décrire votre logement.</Notice>
          )}
        </aside>
      </div>

      <div className="wizard-bar">
        <div className="wrap">
          {step > 1 ? (
            <button type="button" className="ghost" onClick={() => goTo(step - 1)}>
              <ArrowLeft aria-hidden size={18} />
              Retour
            </button>
          ) : (
            <span />
          )}
          <p className="wizard-hint">
            {canContinue
              ? `${listingTitle(draft)}, ${count(draft.accommodates, 'voyageur', 'voyageurs')}`
              : step === 3 && error
                ? error
                : step === 1
                ? 'Choisissez une destination pour continuer.'
                : 'Choisissez un type de bien pour continuer.'}
          </p>
          <button type="submit" className="button" disabled={!canContinue}>
            {step === STEPS.length ? "Voir l'estimation" : 'Continuer'}
            <ArrowRight aria-hidden size={18} />
          </button>
        </div>
      </div>
    </form>
  )
}
