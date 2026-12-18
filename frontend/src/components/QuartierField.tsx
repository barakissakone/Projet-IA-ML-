import { useRemote } from '../api'
import { ESTIMATION_READY } from '../config'
import type { Zone } from '../listing'
import { Select } from './fields'

interface Props {
  zone: Zone
  value: string
  onChange: (value: string) => void
}

export function QuartierField({ zone, value, onChange }: Props) {
  const options = useRemote<string[]>(`/api/quartiers?zone=${zone}`, ESTIMATION_READY)
  const label = zone === 'pays-basque' ? 'Commune' : zone === 'lyon' ? 'Arrondissement' : 'Quartier'
  if (options.status === 'unavailable') return null
  return (
    <div className="district">
      <Select
        label={label + ' (facultatif)'}
        value={value}
        placeholder={options.status === 'loading' ? 'Chargement…' : 'Toute la destination'}
        options={options.status === 'ready'
          ? [...options.data].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))
            .map((name) => ({ value: name, label: name }))
          : []}
        onChange={onChange}
      />
      <p role="status">{options.status === 'error'
        ? 'Liste indisponible. Vous pouvez continuer avec la destination seule.'
        : 'Précisez le secteur pour affiner le prix. Aucune adresse nécessaire.'}</p>
    </div>
  )
}
