// Les valeurs envoyées à l'API reprennent le vocabulaire des fichiers
// listings.csv.gz d'Inside Airbnb ; les labels sont ceux affichés à l'écran.
import type { ImageName } from './images'
import quartiers from './quartiers.json'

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
  { value: 'Entire home/apt', label: 'Logement entier', hint: 'Rien que pour les voyageurs.' },
  { value: 'Private room', label: 'Chambre privée', hint: 'Espaces communs partagés.' },
  { value: 'Shared room', label: 'Chambre partagée', hint: "Un lit dans une pièce commune." },
  { value: 'Hotel room', label: "Chambre d'hôtel", hint: '' },
] as const satisfies readonly (Option & { hint: string })[]

export const AMENITIES = [
  { value: 'Wifi', label: 'Wifi' },
  { value: 'Kitchen', label: 'Cuisine' },
  { value: 'Washer', label: 'Lave-linge' },
  { value: 'TV', label: 'Télévision' },
  { value: 'Dishwasher', label: 'Lave-vaisselle' },
  { value: 'Air conditioning', label: 'Climatisation' },
  { value: 'Elevator', label: 'Ascenseur' },
  { value: 'Free parking', label: 'Parking gratuit' },
  { value: 'Pool', label: 'Piscine' },
  { value: 'Hot tub', label: 'Jacuzzi' },
  { value: 'Beach access', label: 'Accès à la mer' },
  { value: 'Indoor fireplace', label: 'Cheminée' },
] as const satisfies readonly Option[]

/** Quartiers ou communes par destination, produits par scripts/quartiers.py. */
export const QUARTIERS: Record<Zone, Option[]> = quartiers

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
  /** Orthographe des données source, ou null : l'estimation vaut alors pour toute la destination. */
  quartier: string | null
  property_type: PropertyType
  room_type: RoomType
  accommodates: number
  bedrooms: number
  beds: number
  bathrooms: number
  amenities: Amenity[]
  /** Dates du séjour au format AAAA-MM-JJ, ou null toutes les deux. */
  checkin: string | null
  checkout: string | null
  /** En m², ou null si elle n'est pas connue. */
  surface: number | null
  /** Position de l'adresse choisie. Sans elle, l'API utilise le centre du quartier. */
  latitude: number | null
  longitude: number | null
}

/** Logement en cours de saisie : la destination et le bien restent à choisir. */
export type Draft = Omit<Listing, 'zone' | 'property_type'> & {
  zone: Zone | null
  property_type: PropertyType | null
  /** Affichée à l'écran seulement : l'estimation n'envoie que la position. */
  address: string | null
}

export const EMPTY_DRAFT: Draft = {
  zone: null,
  quartier: null,
  property_type: null,
  room_type: 'Entire home/apt',
  accommodates: 2,
  bedrooms: 1,
  beds: 1,
  bathrooms: 1,
  amenities: [],
  checkin: null,
  checkout: null,
  surface: null,
  latitude: null,
  longitude: null,
  address: null,
}

export function isComplete(draft: Draft): draft is Draft & Listing {
  return draft.zone !== null && draft.property_type !== null
}

/** Durée utilisée par l'API quand aucune date n'est choisie. */
export const DEFAULT_NIGHTS = 2
/** Durée maximale acceptée par l'API. */
export const MAX_NIGHTS = 30

const DAY = 24 * 60 * 60 * 1000

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10)
}

/** Durée du séjour, ou null sans dates. */
export function countNights({ checkin, checkout }: Pick<Draft, 'checkin' | 'checkout'>): number | null {
  return checkin && checkout ? Math.round((Date.parse(checkout) - Date.parse(checkin)) / DAY) : null
}

/** Les dates sont facultatives, mais vont par deux et dans l'ordre. */
export function hasValidDates(draft: Draft): boolean {
  if (!draft.checkin && !draft.checkout) return true
  const nights = countNights(draft)
  return nights !== null && nights >= 1 && nights <= MAX_NIGHTS
}

/** Surfaces acceptées par l'API, en m². */
export const SURFACE = { min: 9, max: 400 }

export function hasValidSurface({ surface }: Pick<Draft, 'surface'>): boolean {
  return surface === null || (surface >= SURFACE.min && surface <= SURFACE.max)
}

/** Inside Airbnb classe la plupart des chambres d'hôtel en « Private room ». */
export function withPropertyType(draft: Draft, property_type: PropertyType): Pick<Draft, 'property_type' | 'room_type'> {
  if (property_type === 'hotel') return { property_type, room_type: 'Private room' }
  const room_type = draft.property_type === 'hotel' ? 'Entire home/apt' : draft.room_type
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
