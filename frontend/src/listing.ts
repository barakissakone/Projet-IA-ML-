// Les valeurs envoyées à l'API reprennent le vocabulaire des fichiers
// listings.csv.gz d'Inside Airbnb ; les labels sont ceux affichés à l'écran.
import type { ImageName } from './images'

export const ZONES = [
  { value: 'paris', label: 'Paris', place: 'à Paris', tagline: 'Toits de zinc et grands boulevards', image: 'paris' },
  { value: 'lyon', label: 'Lyon', place: 'à Lyon', tagline: 'Quais de Saône et façades ocre', image: 'lyon' },
  { value: 'pays-basque', label: 'Pays Basque', place: 'au Pays Basque', tagline: "Maisons blanches face à l'océan", image: 'pays-basque' },
  { value: 'bordeaux', label: 'Bordeaux', place: 'à Bordeaux', tagline: 'Pierre blonde au bord de la Garonne', image: 'bordeaux' },
] as const satisfies readonly (Option & { place: string; tagline: string; image: ImageName })[]

// Combiné à room_type, property_type redonne la colonne d'origine :
// « Entire home/apt » + « villa » correspond à « Entire villa ».
export const PROPERTY_TYPES = [
  { value: 'rental unit', label: 'Appartement', image: 'appartement' },
  { value: 'home', label: 'Maison', image: 'maison' },
  { value: 'villa', label: 'Villa', image: 'villa' },
  { value: 'loft', label: 'Loft', image: 'loft' },
  { value: 'hotel', label: "Chambre d'hôtel", image: 'hotel' },
] as const satisfies readonly (Option & { image: ImageName })[]

export const ROOM_TYPES = [
  { value: 'Entire home/apt', label: 'Logement entier', hint: 'Les voyageurs disposent de tout le logement.' },
  { value: 'Private room', label: 'Chambre privée', hint: 'Une chambre à eux, des espaces communs partagés.' },
  { value: 'Shared room', label: 'Chambre partagée', hint: "Un couchage dans une pièce partagée avec d'autres." },
  { value: 'Hotel room', label: "Chambre d'hôtel", hint: '' },
] as const satisfies readonly (Option & { hint: string })[]

export const AMENITY_GROUPS = ['Essentiels', 'Confort', 'Extras'] as const

export const AMENITIES = [
  { value: 'Wifi', label: 'Wifi', group: 'Essentiels' },
  { value: 'Kitchen', label: 'Cuisine', group: 'Essentiels' },
  { value: 'Washer', label: 'Lave-linge', group: 'Essentiels' },
  { value: 'TV', label: 'Télévision', group: 'Essentiels' },
  { value: 'Air conditioning', label: 'Climatisation', group: 'Confort' },
  { value: 'Elevator', label: 'Ascenseur', group: 'Confort' },
  { value: 'Free parking', label: 'Parking gratuit', group: 'Confort' },
  { value: 'Pool', label: 'Piscine', group: 'Confort' },
  { value: 'Dishwasher', label: 'Lave-vaisselle', group: 'Extras' },
  { value: 'Hot tub', label: 'Jacuzzi', group: 'Extras' },
  { value: 'Beach access', label: 'Accès à la plage', group: 'Extras' },
  { value: 'Indoor fireplace', label: 'Cheminée', group: 'Extras' },
] as const satisfies readonly (Option & { group: (typeof AMENITY_GROUPS)[number] })[]

export interface Option {
  value: string
  label: string
}

export type Zone = (typeof ZONES)[number]['value']
export type PropertyType = (typeof PROPERTY_TYPES)[number]['value']
export type RoomType = (typeof ROOM_TYPES)[number]['value']
export type Amenity = (typeof AMENITIES)[number]['value']

export interface Listing {
  zone: Zone
  quartier: string
  checkin?: string
  checkout?: string
  surface?: number
  property_type: PropertyType
  room_type: RoomType
  accommodates: number
  bedrooms: number
  beds: number
  bathrooms: number
  amenities: Amenity[]
}

/** Logement en cours de saisie : la destination et le bien restent à choisir. */
export type Draft = Omit<Listing, 'zone' | 'property_type'> & {
  zone: Zone | null
  property_type: PropertyType | null
}

export const EMPTY_DRAFT: Draft = {
  zone: null,
  quartier: '',
  property_type: null,
  room_type: 'Entire home/apt',
  accommodates: 2,
  bedrooms: 1,
  beds: 1,
  bathrooms: 1,
  amenities: [],
}

export function stayError({ checkin, checkout, surface }: Draft): string | null {
  if (surface !== undefined && (surface < 9 || surface > 400)) return 'La surface doit être comprise entre 9 et 400 m².'
  if (!checkin && !checkout) return null
  if (!checkin || !checkout) return 'Choisissez les deux dates ou laissez les deux champs vides.'
  const nights = (Date.parse(checkout) - Date.parse(checkin)) / 86400000
  return nights >= 1 && nights <= 30 ? null : 'La durée du séjour doit être comprise entre 1 et 30 nuits.'
}

export function isComplete(draft: Draft): draft is Listing {
  return draft.zone !== null && draft.property_type !== null && !stayError(draft)
}

/** Le type d'espace dépend du bien : une chambre d'hôtel n'en a qu'un seul. */
export function withPropertyType(draft: Draft, property_type: PropertyType): Pick<Draft, 'property_type' | 'room_type'> {
  if (property_type === 'hotel') return { property_type, room_type: 'Hotel room' }
  const room_type = draft.room_type === 'Hotel room' ? 'Entire home/apt' : draft.room_type
  return { property_type, room_type }
}

/** Pièces habituelles pour cette capacité : un point de départ, à corriger par le visiteur. */
export function suggestRooms({ accommodates, property_type }: Draft): Pick<Draft, 'bedrooms' | 'beds' | 'bathrooms'> {
  const pairs = Math.ceil(accommodates / 2)
  if (property_type === 'hotel') return { bedrooms: 1, beds: pairs, bathrooms: 1 }
  return { bedrooms: pairs, beds: pairs, bathrooms: Math.ceil(accommodates / 4) }
}

export function findOption<T extends Option>(options: readonly T[], value: string | null): T | undefined {
  return options.find((option) => option.value === value)
}
