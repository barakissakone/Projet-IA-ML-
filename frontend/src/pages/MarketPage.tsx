import { ArrowRight, Building2, CalendarDays, House, Hotel, Layers, RotateCcw, Scale, Trees, Warehouse, Waypoints, type LucideIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useRemote, type MarketStats } from '../api'
import { BarList, ChartCard, ColumnChart, LineChart, Stat } from '../components/charts'
import { CompactBars } from '../components/evaluation'
import { Chips, Select } from '../components/fields'
import { Notice } from '../components/Notice'
import { Photo } from '../components/Photo'
import { usePageTitle } from '../components/usePageTitle'
import { MARKET_READY } from '../config'
import { euros, number } from '../format'
import type { ImageName } from '../images'
import { PROPERTY_TYPES, QUARTIERS, ROOM_TYPES, ZONES, findOption, type Option, type PropertyType } from '../listing'

const PROPERTY_ICONS: Record<PropertyType, LucideIcon> = {
  'rental unit': Building2,
  home: House,
  villa: Trees,
  loft: Warehouse,
  hotel: Hotel,
}

const PROPERTY_OPTIONS = PROPERTY_TYPES.map((type) => ({
  value: type.value,
  label: type.value === 'hotel' ? 'Hôtel' : type.label,
  icon: PROPERTY_ICONS[type.value],
}))

const ADVICE = [
  {
    title: 'Préférez la médiane à la moyenne',
    text: 'Quelques villas très chères suffisent à tirer une moyenne vers le haut. La médiane, elle, reste au milieu du marché.',
  },
  {
    title: 'Comparez à capacité égale',
    text: "Un logement pour six ne se mesure pas à un studio. Regardez d'abord les biens qui accueillent autant de voyageurs.",
  },
  {
    title: 'Situez-vous dans la fourchette',
    text: "Entre le bas et le haut de la fourchette, ce sont l'emplacement et les équipements qui font la différence.",
  },
]

function toItems(
  options: readonly (Option & { image: ImageName })[],
  rows: { key: string; median_price: number }[] | undefined,
  selected: string | undefined,
) {
  return options.map(({ value, label, image }) => ({
    key: value,
    label,
    image,
    value: rows?.find((row) => row.key === value)?.median_price ?? null,
    selected: value === selected,
  }))
}

export function MarketPage() {
  const [params, setParams] = useSearchParams()

  // Seules les valeurs connues sont retenues : l'adresse peut être saisie à la main.
  const zone = findOption(ZONES, params.get('zone'))
  const property = findOption(PROPERTY_TYPES, params.get('property_type'))
  const room = findOption(ROOM_TYPES, params.get('room_type'))
  const filters = { zone: zone?.value, property_type: property?.value, room_type: room?.value }
  const active = Object.entries(filters).filter((entry): entry is [string, NonNullable<(typeof entry)[1]>] => Boolean(entry[1]))

  const query = new URLSearchParams(active).toString()
  const market = useRemote<MarketStats | null>(`/api/market${query && `?${query}`}`, MARKET_READY)
  const stats = market.status === 'ready' ? market.data : null
  const loading = market.status === 'loading'
  usePageTitle(zone ? `Le marché ${zone.place}` : 'Analyse du marché')

  function setFilter(key: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  /** Un second clic sur la même ligne retire le filtre. */
  const toggleFilter = (key: keyof typeof filters) => (value: string) =>
    setFilter(key, filters[key] === value ? '' : value)

  const distribution = stats?.distribution.map((bin) => ({ label: bin.to === null ? `${bin.from} € et +` : `${bin.from}–${bin.to} €`, value: bin.count })) ?? null
  const capacity =
    stats?.by_accommodates.map((row) => ({ label: String(row.accommodates), value: row.median_price })) ?? null

  return (
    <>
      <section className="market-banner">
        <div className="market-photos" key={zone?.value ?? 'all'}>
          {(zone ? [zone] : ZONES).map((item) => (
            <Photo
              key={item.value}
              name={item.image}
              alt=""
              sizes={zone ? '100vw' : '(max-width: 700px) 50vw, 25vw'}
              priority
            />
          ))}
        </div>
        <div className="wrap">
          <h1>{zone ? `Le marché ${zone.place}` : 'Le marché, destination par destination'}</h1>
          <p>{zone ? zone.tagline : "Les prix par nuit pratiqués selon le lieu, le bien et l'espace loué."}</p>
          <Chips
            label="Destination"
            all="Toutes"
            options={ZONES}
            value={zone?.value ?? ''}
            onChange={(value) => setFilter('zone', value)}
          />
        </div>
      </section>

      <div className="wrap dashboard market">
        <div className="filters">
          <Chips
            label="Type de bien"
            all="Tous les biens"
            options={PROPERTY_OPTIONS}
            value={property?.value ?? ''}
            onChange={(value) => setFilter('property_type', value)}
          />
          <Select
            label="Espace loué"
            placeholder="Tous les espaces"
            options={ROOM_TYPES}
            value={room?.value ?? ''}
            onChange={(value) => setFilter('room_type', value)}
          />
          <button type="button" className="ghost" disabled={!active.length} onClick={() => setParams({}, { replace: true })}>
            <RotateCcw aria-hidden size={18} />
            Réinitialiser
          </button>
        </div>

        {market.status === 'unavailable' && (
          <Notice>
            Les statistiques ouvriront prochainement. Explorez déjà les destinations et les biens : votre sélection
            s'appliquera aux données dès leur arrivée.
          </Notice>
        )}
        {market.status === 'error' && <Notice tone="error">{market.message}</Notice>}

        {market.status === 'ready' && !stats && (
          <Notice>Moins de dix annonces correspondent à ces critères. Élargissez vos filtres pour afficher des prix.</Notice>
        )}
        {stats && <p className="market-source">Prix affichés par nuit pour des séjours de sept nuits au plus, relevés en septembre 2026. Les groupes de moins de dix annonces sont masqués.</p>}
        {!(market.status === 'ready' && !stats) && <>
        <section className="stats" aria-label="Indicateurs clés" aria-busy={loading}>
          <dl>
            <Stat
              icon={Scale}
              label="Prix médian"
              value={stats && euros(stats.median_price)}
              hint="La moitié est moins chère"
            />
            <Stat
              icon={Waypoints}
              label="Fourchette courante"
              value={stats && `${number(stats.price_q1, 0)} – ${euros(stats.price_q3)}`}
              hint="Les prix de la moitié centrale"
            />
            <Stat
              icon={Layers}
              label="Annonces analysées"
              value={stats && number(stats.listings, 0)}
              hint="Séjours de 7 nuits ou moins"
            />
            <Stat
              icon={CalendarDays}
              label="Dernier relevé"
              value={stats && new Date(stats.updated_at).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' })}
              hint="Source Inside Airbnb"
            />
          </dl>
        </section>

        <div className="charts" aria-busy={loading}>
          <ChartCard title="Par destination" description="Prix médian par nuit">
            <BarList
              items={toItems(ZONES, stats?.by_zone, zone?.value)}
              format={euros}
              onSelect={toggleFilter('zone')}
            />
          </ChartCard>
          <ChartCard
            className="large"
            title="Répartition des prix"
            description="Nombre d'annonces par tranche, la dernière regroupe 500 € et plus"
            table={{ points: distribution, headers: ['Prix par nuit', 'Annonces'], format: (value) => number(value, 0) }}
          >
            <ColumnChart
              points={distribution}
              xTitle="Prix par nuit"
              question="Où se concentrent les prix ?"
              format={(value) => `${number(value, 0)} annonces`}
            />
          </ChartCard>
          <ChartCard
            className="large"
            title="Selon la capacité"
            description="Prix médian par nuit, en euros"
            table={{ points: capacity, headers: ['Voyageurs', 'Prix médian'], format: euros }}
          >
            <LineChart
              points={capacity}
              xTitle="Nombre de voyageurs"
              question="Combien vaut un couchage de plus ?"
              format={euros}
            />
          </ChartCard>
          <ChartCard title="Par type de bien" description="Prix médian par nuit">
            <BarList
              items={toItems(PROPERTY_TYPES, stats?.by_property_type, property?.value)}
              format={euros}
              onSelect={toggleFilter('property_type')}
            />
          </ChartCard>
          {zone && stats && stats.by_neighbourhood.length > 1 && (
            <ChartCard
              className="full"
              title={zone.value === 'pays-basque' ? 'Les communes les plus chères' : 'Les quartiers les plus chers'}
              description="Prix médian par nuit, à partir de 30 annonces"
            >
              <CompactBars
                format={euros}
                bars={stats.by_neighbourhood.map(({ key, median_price }) => ({
                  key,
                  label: findOption(QUARTIERS[zone.value], key)?.label ?? key,
                  value: median_price,
                  highlighted: true,
                }))}
              />
            </ChartCard>
          )}
        </div>
        </>}
      </div>

      <section className="wrap section advice">
        <div>
          <h2>Bien lire un prix de marché</h2>
          <ul>
            {ADVICE.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </li>
            ))}
          </ul>
          <Link className="button" to="/estimation">
            Situer mon logement
            <ArrowRight aria-hidden size={18} />
          </Link>
        </div>
        <div className="advice-photo">
          <Photo name="jardin" sizes="(max-width: 900px) 100vw, 560px" />
        </div>
      </section>
    </>
  )
}
