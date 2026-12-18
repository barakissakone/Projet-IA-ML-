import { Check, ChevronDown, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { Option } from '../listing'

interface ComboboxProps {
  label: string
  icon?: LucideIcon
  placeholder: string
  /** Texte affiché dans le champ. */
  text: string
  options: readonly Option[]
  selected?: string | null
  /** Remplace la liste quand elle est vide : recherche en cours, aucun résultat. */
  message?: string | null
  footer?: string
  /** Répète l'icône du champ devant chaque choix. */
  optionIcon?: boolean
  /** Sans cette fonction, le champ est une simple liste de choix. */
  onType?: (text: string) => void
  onPick: (value: string) => void
  onClear?: () => void
  onClose?: () => void
}

/** Champ et liste déroulante, utilisables au clavier. */
export function Combobox(props: ComboboxProps) {
  const { label, icon: Icon, placeholder, text, options, selected, message, footer, optionIcon, onType, onPick, onClear, onClose } = props
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const visible = open && (options.length > 0 || Boolean(message))

  // Compare le contenu : un filtre recrée la liste à chaque affichage.
  const choices = options.map((option) => option.value).join('|')
  useEffect(() => setActive(-1), [choices])

  useEffect(() => {
    if (visible) menu.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [visible])

  function close() {
    setOpen(false)
    setActive(-1)
    onClose?.()
  }

  function choose(option: Option) {
    onPick(option.value)
    close()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault()
      const option = visible ? options[active] : undefined
      if (option) choose(option)
      else if (!visible) setOpen(true)
    } else if (event.key === 'Escape') {
      close()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      if (!options.length) return
      const next = (active + (event.key === 'ArrowDown' ? 1 : active < 0 ? 0 : -1) + options.length) % options.length
      setActive(next)
      menu.current?.querySelectorAll('[role=option]')[next]?.scrollIntoView({ block: 'nearest' })
    }
  }

  return (
    <div
      className={visible ? 'cell combobox open' : 'cell combobox'}
      onMouseDown={(event) => {
        // Toute la cellule ouvre la liste, pas seulement la ligne de texte.
        if (event.target === input.current) return
        event.preventDefault()
        input.current?.focus()
        setOpen((current) => !current)
      }}
    >
      {Icon && <Icon aria-hidden size={20} strokeWidth={1.75} />}
      <div className="cell-body">
        <label className="cell-label" htmlFor={id} onClick={(event) => event.preventDefault()}>
          {label}
        </label>
        <input
          ref={input}
          id={id}
          className="cell-value"
          type="text"
          role="combobox"
          aria-expanded={visible}
          aria-controls={`${id}-menu`}
          aria-autocomplete={onType ? 'list' : 'none'}
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          readOnly={!onType}
          value={text}
          onClick={() => (open && !onType ? close() : setOpen(true))}
          onFocus={(event) => onType && event.target.select()}
          onBlur={close}
          onChange={(event) => {
            setOpen(true)
            onType?.(event.target.value)
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {onClear && text ? (
        <button
          type="button"
          className="cell-clear"
          aria-label={`Effacer : ${label}`}
          onMouseDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          onClick={() => {
            onClear()
            input.current?.focus()
          }}
        >
          <X aria-hidden size={18} />
        </button>
      ) : (
        !message && options.length > 0 && <ChevronDown aria-hidden className="cell-chevron" size={18} />
      )}

      {visible && (
        // Garder le focus dans le champ pendant le clic évite de fermer la liste trop tôt.
        <div
          className="menu"
          ref={menu}
          onMouseDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          {options.length > 0 ? (
            <ul id={`${id}-menu`} role="listbox" aria-label={label}>
              {options.map((option, index) => (
                <li
                  key={option.value}
                  id={`${id}-${index}`}
                  role="option"
                  aria-selected={option.value === selected}
                  className={index === active ? 'active' : undefined}
                  onClick={() => choose(option)}
                  onPointerMove={() => setActive(index)}
                >
                  {optionIcon && Icon && <Icon aria-hidden size={18} strokeWidth={1.75} />}
                  <span>{option.label}</span>
                  {option.value === selected && <Check aria-hidden size={18} strokeWidth={2.25} />}
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">{message}</p>
          )}
          {footer && <p className="menu-footer">{footer}</p>}
        </div>
      )}
    </div>
  )
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

interface ChoiceFieldProps {
  label: string
  icon?: LucideIcon
  placeholder: string
  options: readonly Option[]
  value: string | null
  onChange: (value: string) => void
  onClear?: () => void
  searchable?: boolean
}

/** Choix dans une liste fixe, avec filtre à la frappe si elle est longue. */
export function ChoiceField({ options, value, onChange, searchable, ...field }: ChoiceFieldProps) {
  const [query, setQuery] = useState<string | null>(null)
  const found = query ? options.filter((option) => plain(option.label).includes(plain(query.trim()))) : options

  return (
    <Combobox
      {...field}
      text={query ?? options.find((option) => option.value === value)?.label ?? ''}
      options={found}
      selected={value}
      message={found.length === 0 ? 'Aucun résultat.' : null}
      onType={searchable ? setQuery : undefined}
      onPick={onChange}
      onClose={() => setQuery(null)}
    />
  )
}
