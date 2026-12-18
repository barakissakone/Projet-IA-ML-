import { Check, ChevronDown, Minus, Plus, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import type { ImageName } from '../images'
import type { Option } from '../listing'
import { number } from '../format'
import { Photo } from './Photo'

interface PhotoChoiceProps<T extends Option & { image: ImageName }> {
  legend: string
  name: string
  options: readonly T[]
  value: string | null
  onChange: (option: T) => void
  layout: 'duo' | 'trio' | 'quartet'
  describe?: (option: T) => string
  /** Clic ou toucher sur une photo, même déjà choisie. Les flèches du clavier n'en déclenchent pas. */
  onPick?: () => void
}

/** Choix unique illustré par des photographies. */
export function PhotoChoice<T extends Option & { image: ImageName }>(props: PhotoChoiceProps<T>) {
  const { legend, name, options, value, onChange, layout, describe, onPick } = props

  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className={`photo-choices ${layout}`}>
        {options.map((option) => (
          <label key={option.value} className="photo-choice">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option)}
              onClick={(event) => event.detail > 0 && onPick?.()}
            />
            <span className="photo-choice-frame">
              <Photo name={option.image} alt="" sizes="(max-width: 700px) 50vw, 400px" />
              <span className="photo-choice-check">
                <Check aria-hidden size={18} strokeWidth={2.5} />
              </span>
            </span>
            <span className="photo-choice-text">
              <strong>{option.label}</strong>
              {describe && <span>{describe(option)}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface TileProps {
  type: 'radio' | 'checkbox'
  name: string
  label: string
  hint?: string
  icon: LucideIcon
  checked: boolean
  onChange: () => void
}

/** Choix illustré par une icône, unique ou multiple. */
export function Tile({ type, name, label, hint, icon: Icon, checked, onChange }: TileProps) {
  return (
    <label className="tile">
      <input type={type} name={name} checked={checked} onChange={onChange} />
      <span className="tile-body">
        <Icon aria-hidden size={20} strokeWidth={1.75} />
        <span>
          <strong>{label}</strong>
          {hint && <span className="tile-hint">{hint}</span>}
        </span>
      </span>
    </label>
  )
}

interface CounterProps {
  label: string
  hint?: string
  icon: LucideIcon
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
}

export function Counter({ label, hint, icon: Icon, value, min, max, step = 1, onChange }: CounterProps) {
  return (
    <div className="cell counter" role="group" aria-label={label}>
      <Icon aria-hidden size={20} strokeWidth={1.75} />
      <p className="cell-body">
        <strong>{label}</strong>
        {hint && <span className="cell-label">{hint}</span>}
      </p>
      <div className="counter-controls">
        <button
          type="button"
          aria-label={`Diminuer : ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
        >
          <Minus aria-hidden size={18} />
        </button>
        <output aria-live="polite">{number(value)}</output>
        <button
          type="button"
          aria-label={`Augmenter : ${label}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
        >
          <Plus aria-hidden size={18} />
        </button>
      </div>
    </div>
  )
}

interface NumberFieldProps {
  id: string
  label: string
  unit: string
  icon: LucideIcon
  placeholder: string
  value: number | null
  /** Appelé en quittant le champ : c'est là que les erreurs s'affichent. */
  onBlur: () => void
  onFocus: () => void
  invalid: boolean
  describedBy?: string
  onChange: (value: number | null) => void
}

/** Nombre entier facultatif, sans les flèches des champs du navigateur. */
export function NumberField({ id, label, unit, icon: Icon, invalid, describedBy, value, onChange, ...input }: NumberFieldProps) {
  return (
    <label className={invalid ? 'cell invalid' : 'cell'} htmlFor={id}>
      <Icon aria-hidden size={20} strokeWidth={1.75} />
      <span className="cell-body">
        <span className="cell-label">{label}</span>
        <input
          {...input}
          id={id}
          className="cell-value"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          value={value ?? ''}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '')
            onChange(digits ? Number(digits) : null)
          }}
        />
      </span>
      <span className="cell-unit">{unit}</span>
    </label>
  )
}

interface ChipsProps {
  label: string
  all: string
  options: readonly (Option & { icon?: LucideIcon })[]
  value: string
  onChange: (value: string) => void
}

/** Filtre à choix unique dont toutes les options restent visibles. */
export function Chips({ label, all, options, value, onChange }: ChipsProps) {
  const choices: ChipsProps['options'] = [{ value: '', label: all }, ...options]

  return (
    <div className="chips" role="group" aria-label={label}>
      {choices.map(({ value: choice, label: text, icon: Icon }) => (
        <button key={choice} type="button" aria-pressed={choice === value} onClick={() => onChange(choice)}>
          {Icon && <Icon aria-hidden size={18} strokeWidth={1.75} />}
          {text}
        </button>
      ))}
    </div>
  )
}

interface SelectProps {
  label: string
  placeholder: string
  options: readonly Option[]
  value: string
  onChange: (value: string) => void
}

export function Select({ label, placeholder, options, value, onChange }: SelectProps) {
  const id = useId()

  return (
    <div className="select">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden size={18} />
    </div>
  )
}
