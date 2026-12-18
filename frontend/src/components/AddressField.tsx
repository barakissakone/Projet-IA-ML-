import { MapPin } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { searchAddresses, type Address } from '../api'
import type { Zone } from '../listing'
import { Combobox } from './Combobox'

interface AddressFieldProps {
  zone: Zone
  address: string | null
  onChange: (address: Address | null) => void
  /** Message à afficher sous le bloc : service indisponible, ou saisie sans adresse choisie. */
  onNote: (note: string | null) => void
}

const MIN_LENGTH = 3
const MAX_LENGTH = 150
/** Attend une pause dans la frappe avant d'interroger le service. */
const DELAY = 350

type Search = { status: 'idle' | 'loading' | 'failed' } | { status: 'ready'; results: Address[] }

/** Recherche d'adresse facultative : elle remplace le quartier par une position précise. */
export function AddressField({ zone, address, onChange, onNote }: AddressFieldProps) {
  const [text, setText] = useState('')
  const [search, setSearch] = useState<Search>({ status: 'idle' })
  const query = text.trim().slice(0, MAX_LENGTH)

  useEffect(() => {
    if (query.length < MIN_LENGTH) return setSearch({ status: 'idle' })
    setSearch({ status: 'loading' })
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      searchAddresses(query, zone, controller.signal)
        .then((results) => {
          if (controller.signal.aborted) return
          setSearch({ status: 'ready', results })
        })
        .catch(() => {
          if (controller.signal.aborted) return
          setSearch({ status: 'failed' })
          onNote("La recherche d'adresse est indisponible. Le quartier suffit pour estimer.")
        })
    }, DELAY)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, zone])

  const results = search.status === 'ready' ? search.results : []
  const options = useMemo(() => results.map(({ label }) => ({ value: label, label })), [search])
  const message =
    search.status === 'loading' ? 'Recherche…' : search.status === 'ready' ? 'Aucune adresse trouvée ici.' : null

  return (
    <Combobox
      label="Adresse"
      icon={MapPin}
      placeholder="Facultatif, pour plus de précision"
      text={address ?? text}
      options={options}
      message={message}
      optionIcon
      footer={options.length > 0 ? 'Service public IGN. Recherche non enregistrée.' : undefined}
      onType={(value) => {
        if (address) onChange(null)
        setText(value)
        onNote(null)
      }}
      onPick={(label) => {
        const found = results.find((item) => item.label === label)
        if (!found) return
        setText('')
        onNote(null)
        onChange(found)
      }}
      onClear={() => {
        setText('')
        onNote(null)
        if (address) onChange(null)
      }}
      onClose={() => {
        if (options.length > 0) onNote('Choisissez une adresse dans la liste pour en tenir compte.')
      }}
    />
  )
}
