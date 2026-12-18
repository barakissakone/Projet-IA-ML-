import { Bath, BedDouble, BedSingle, Users } from 'lucide-react'
import { count } from '../format'
import { AMENITIES, PROPERTY_TYPES, ROOM_TYPES, ZONES, findOption, type Draft } from '../listing'

export function listingTitle(draft: Draft): string {
  const property = findOption(PROPERTY_TYPES, draft.property_type)?.label
  const place = findOption(ZONES, draft.zone)?.place
  if (!property && !place) return 'Votre logement'
  return [property ?? 'Votre logement', place].filter(Boolean).join(' ')
}

/** Caractéristiques du logement, mises à jour à chaque choix. */
export function ListingSummary({ draft }: { draft: Draft }) {
  const facts = [
    { icon: Users, text: count(draft.accommodates, 'voyageur', 'voyageurs') },
    {
      icon: BedDouble,
      text: draft.bedrooms === 0 ? 'Sans chambre séparée' : count(draft.bedrooms, 'chambre', 'chambres'),
    },
    { icon: BedSingle, text: count(draft.beds, 'lit', 'lits') },
    { icon: Bath, text: count(draft.bathrooms, 'salle de bain', 'salles de bain') },
  ]

  return (
    <div className="summary">
      <h2>{listingTitle(draft)}</h2>
      {draft.quartier && <p className="summary-place">{draft.quartier}</p>}
      {draft.property_type && draft.property_type !== 'hotel' && (
        <p className="summary-room">{findOption(ROOM_TYPES, draft.room_type)?.label}</p>
      )}
      {(draft.surface !== undefined || (draft.checkin && draft.checkout)) && (
        <p className="summary-room">
          {[
            draft.surface ? draft.surface + ' m²' : null,
            draft.checkin && draft.checkout
              ? [draft.checkin, draft.checkout].map((day) => day.split('-').reverse().join('/')).join(' – ')
              : null,
          ].filter(Boolean).join(' · ')}
        </p>
      )}
      <ul className="facts">
        {facts.map(({ icon: Icon, text }) => (
          <li key={text}>
            <Icon aria-hidden size={18} strokeWidth={1.75} />
            {text}
          </li>
        ))}
      </ul>
      {draft.amenities.length > 0 && (
        <p className="summary-amenities">
          {draft.amenities.map((amenity) => findOption(AMENITIES, amenity)?.label).join(', ')}
        </p>
      )}
    </div>
  )
}
