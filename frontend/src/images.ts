// Photographies enregistrées dans public/images, sous licence Unsplash
// (https://unsplash.com/license) : usage libre, y compris commercial.

export interface Picture {
  alt: string
  width: number
  height: number
  author: string
  page: string
}

export const IMAGES = {
  hero: {
    alt: 'Domaine en pierre aux volets blancs, derrière un rang de vignes',
    width: 2400,
    height: 1600,
    author: 'Jonathan Farber',
    page: 'https://unsplash.com/photos/selective-focus-photography-of-house-3kJAGpZWR7E',
  },
  paris: {
    alt: 'Avenues et toits de Paris au coucher du soleil, avec la tour Eiffel',
    width: 1800,
    height: 1350,
    author: 'Bethan James',
    page: 'https://unsplash.com/photos/aerial-view-of-city-buildings-during-sunset-pjRxijdMGuE',
  },
  bordeaux: {
    alt: 'Place de la Bourse et miroir d\'eau à Bordeaux',
    width: 1800,
    height: 1200,
    author: 'Wojciech Rzepka',
    page: 'https://unsplash.com/photos/a-large-building-with-a-large-body-of-water-in-front-of-it-ZtrpZX8ZGx8',
  },
  lyon: {
    alt: 'Église Saint-Georges et passerelle sur la Saône à Lyon',
    width: 1800,
    height: 1013,
    author: 'Nguyen Dang Hoang Nhu',
    page: 'https://unsplash.com/photos/brown-concrete-building-near-river-during-daytime-6tcJQYz--jU',
  },
  'pays-basque': {
    alt: 'Grande Plage de Biarritz et son phare',
    width: 1800,
    height: 1200,
    author: 'DAT VO',
    page: 'https://unsplash.com/photos/people-on-beach-during-daytime-8RWIk4ZJ5nY',
  },
  appartement: {
    alt: 'Séjour lumineux ouvert sur la cuisine dans un appartement',
    width: 1600,
    height: 1067,
    author: 'deborah cortelazzi',
    page: 'https://unsplash.com/photos/tidy-room-filled-with-furnitures-gREquCUXQLI',
  },
  maison: {
    alt: 'Maison de pierre couverte de bougainvilliers',
    width: 1600,
    height: 1067,
    author: 'Satvik',
    page: 'https://unsplash.com/photos/a-building-with-purple-flowers-growing-on-the-side-of-it-Ap8nEBy9Y6o',
  },
  villa: {
    alt: 'Villa contemporaine ouverte sur sa piscine',
    width: 1600,
    height: 1067,
    author: 'Avi Werde',
    page: 'https://unsplash.com/photos/white-and-brown-concrete-building-hHz4yrvxwlA',
  },
  loft: {
    alt: 'Loft aux murs de brique et grande table en bois',
    width: 1600,
    height: 1002,
    author: 'Keren Fedida',
    page: 'https://unsplash.com/photos/brown-wooden-table-with-chairs-ZXZ7t7TneQs',
  },
  hotel: {
    alt: 'Chambre d\'hôtel avec un grand lit et une lampe de chevet',
    width: 1600,
    height: 1067,
    author: 'Point3D Commercial Imaging Ltd.',
    page: 'https://unsplash.com/photos/white-bed-linen-on-bed-oxeCZrodz78',
  },
  terrasse: {
    alt: 'Terrasse sous pergola avec vue sur la campagne',
    width: 1600,
    height: 1067,
    author: 'Alen Rojnić',
    page: 'https://unsplash.com/photos/brown-wicker-chairs-and-table-jDlTJSrjlgI',
  },
  salon: {
    alt: 'Salon baigné de lumière, entouré de plantes',
    width: 1600,
    height: 1190,
    author: 'Patrick Perkins',
    page: 'https://unsplash.com/photos/gray-fabric-loveseat-near-brown-wooden-table-3wylDrjxH-E',
  },
  chambre: {
    alt: 'Chambre claire au lit capitonné, avec banc et lampes de chevet',
    width: 1600,
    height: 1067,
    author: 'Quilia',
    page: 'https://unsplash.com/photos/tufted-bed-in-modern-bedroom-iAftdIcgpFc',
  },
  jardin: {
    alt: 'Terrasse couverte ouverte sur un jardin au soleil couchant',
    width: 1600,
    height: 1067,
    author: 'Florian Schmidinger',
    page: 'https://unsplash.com/photos/black-metal-table-and-chairs-on-green-grass-field-during-daytime-Kwg6xKwBNGA',
  },
  canape: {
    alt: 'Canapé gris et table basse en bois dans un séjour clair',
    width: 1600,
    height: 1200,
    author: 'Katja Rooke',
    page: 'https://unsplash.com/photos/gray-2-seat-sofa-near-brown-wooden-coffee-table-77JACslA8G0',
  },
} satisfies Record<string, Picture>

export type ImageName = keyof typeof IMAGES
