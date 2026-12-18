import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { MAX_AHEAD, addMonths, canPick, monthDays, monthOf, pick, type Period } from '../calendar'
import { count, day as formatDay } from '../format'
import { DEFAULT_NIGHTS, MAX_NIGHTS, addDays, countNights } from '../listing'

const WEEKDAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di']
const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

const monthTitle = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const fullDay = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' })

interface DateRangeFieldProps {
  checkin: string | null
  checkout: string | null
  /** Les deux dates ensemble, ou aucune : une période incomplète n'est jamais transmise. */
  onChange: (dates: { checkin: string | null; checkout: string | null }) => void
}

/** Période du séjour, choisie dans un seul calendrier. */
export function DateRangeField({ checkin, checkout, onChange }: DateRangeFieldProps) {
  const today = new Date().toLocaleDateString('sv-SE')
  const root = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const [period, setPeriod] = useState<Period>({ start: checkin, end: checkout })
  const [cursor, setCursor] = useState(checkin ?? today)
  const [month, setMonth] = useState(monthOf(checkin ?? today))
  const [hovered, setHovered] = useState<string | null>(null)

  const choosingEnd = period.start !== null && period.end === null
  // Pendant le choix du départ, la période suit le pointeur.
  const preview = choosingEnd && hovered && hovered > period.start! && canPick(hovered, period, today) ? hovered : null
  const end = period.end ?? preview
  const nights = countNights({ checkin: period.start, checkout: end })
  const shown = open ? period : { start: checkin, end: checkout }
  const shownNights = countNights({ checkin: shown.start, checkout: shown.end })

  function show(button: HTMLButtonElement, next: Period) {
    const small = window.matchMedia('(max-width: 44rem)').matches
    opener.current = button
    setPeriod(next)
    setCursor(next.start ?? today)
    setMonth(monthOf(next.start ?? today))
    setHovered(null)
    setCompact(small)
    setOpen(true)
  }

  function close() {
    setOpen(false)
    opener.current?.focus()
  }

  // Volet en bas d'écran sur mobile, panneau sous le champ ailleurs.
  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (!open) return element.close()
    if (!element.open) compact ? element.showModal() : element.show()
    if (!compact) element.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    element.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true })
  }, [open, compact])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function choose(day: string) {
    const next = pick(day, period)
    setPeriod(next)
    setCursor(day)
    if (next.end) onChange({ checkin: next.start, checkout: next.end })
  }

  function moveCursor(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault()
      return close()
    }
    const step = ARROWS[event.key]
    if (!step || !(event.target as HTMLElement).dataset.day) return
    event.preventDefault()
    const next = addDays(cursor, step)
    if (!canPick(next, period, today)) return
    setCursor(next)
    setHovered(next)
    if (monthOf(next) < month) setMonth(monthOf(next))
    if (monthOf(next) > addMonths(month, compact ? 0 : 1)) setMonth(addMonths(month, 1))
    window.requestAnimationFrame(() => dialog.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus())
  }

  const months = compact ? [month] : [month, addMonths(month, 1)]
  const firstMonth = monthOf(today)
  const lastMonth = monthOf(addDays(today, MAX_AHEAD + MAX_NIGHTS))
  // Un seul jour est atteint par la touche Tab : le curseur s'il est visible, sinon le premier jour possible.
  const days = months.flatMap((item) => monthDays(item).days)
  const tabStop = days.includes(cursor) ? cursor : days.find((item) => canPick(item, period, today))

  return (
    <div className="date-range" ref={root}>
      <div className="cells dates-cells">
        <button
          type="button"
          className={open && !choosingEnd ? 'cell active' : 'cell'}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(event) => show(event.currentTarget, { start: checkin, end: checkout })}
        >
          <CalendarDays aria-hidden size={20} strokeWidth={1.75} />
          <span className="cell-body">
            <span className="cell-label">Arrivée</span>
            <span className={shown.start ? 'cell-value' : 'cell-value empty'}>
              {shown.start ? formatDay(shown.start) : 'Choisir'}
            </span>
          </span>
        </button>
        <button
          type="button"
          className={open && choosingEnd ? 'cell active' : 'cell'}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(event) => show(event.currentTarget, { start: checkin, end: null })}
        >
          <span className="cell-body">
            <span className="cell-label">Départ</span>
            <span className={shown.end ? 'cell-value' : 'cell-value empty'}>
              {shown.end ? formatDay(shown.end) : 'Choisir'}
            </span>
          </span>
        </button>
        <p className="cell" aria-live="polite">
          <span className="cell-body">
            <span className="cell-label">Durée</span>
            <span className={shownNights ? 'cell-value' : 'cell-value empty'}>
              {shownNights ? count(shownNights, 'nuit', 'nuits') : `${DEFAULT_NIGHTS} nuits par défaut`}
            </span>
          </span>
        </p>
      </div>

      <dialog
        ref={dialog}
        className="calendar"
        aria-label="Dates du séjour"
        onKeyDown={moveCursor}
        onClose={() => setOpen(false)}
        onClick={(event) => event.target === dialog.current && compact && close()}
      >
        {open && (
          <div className="calendar-content">
            <div className="calendar-months" onPointerLeave={() => setHovered(null)}>
              <button
                type="button"
                className="calendar-nav previous"
                aria-label="Mois précédent"
                disabled={month <= firstMonth}
                onClick={() => setMonth(addMonths(month, -1))}
              >
                <ChevronLeft aria-hidden size={20} />
              </button>
              <button
                type="button"
                className="calendar-nav next"
                aria-label="Mois suivant"
                disabled={months[months.length - 1]! >= lastMonth}
                onClick={() => setMonth(addMonths(month, 1))}
              >
                <ChevronRight aria-hidden size={20} />
              </button>
              {months.map((item) => {
                const { days: inMonth, firstColumn } = monthDays(item)
                return (
                  <div key={item} role="group" aria-label={monthTitle.format(new Date(`${item}-01`))}>
                    <p className="calendar-title">{monthTitle.format(new Date(`${item}-01`))}</p>
                    <div className="calendar-grid">
                      {WEEKDAYS.map((weekday) => (
                        <span key={weekday} aria-hidden className="calendar-weekday">
                          {weekday}
                        </span>
                      ))}
                      {inMonth.map((value, index) => {
                        const isStart = value === period.start
                        const isEnd = value === end
                        const between = period.start && end && value > period.start && value < end
                        return (
                          <button
                            key={value}
                            type="button"
                            data-day={value}
                            tabIndex={value === tabStop ? 0 : -1}
                            aria-label={fullDay.format(new Date(value))}
                            aria-pressed={isStart || value === period.end}
                            aria-current={value === today ? 'date' : undefined}
                            disabled={!canPick(value, period, today)}
                            className={[isStart && 'start', isEnd && 'end', between && 'between', end && 'ranged']
                              .filter(Boolean)
                              .join(' ')}
                            style={index === 0 ? { gridColumnStart: firstColumn } : undefined}
                            onClick={() => choose(value)}
                            onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(value)}
                          >
                            <span>{Number(value.slice(8))}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="calendar-footer">
              <p aria-live="polite">
                {period.start === null
                  ? "Choisissez l'arrivée"
                  : nights
                    ? count(nights, 'nuit', 'nuits')
                    : `Choisissez le départ, ${MAX_NIGHTS} nuits au plus`}
              </p>
              <button
                type="button"
                className="ghost"
                disabled={!period.start}
                onClick={() => {
                  setPeriod({ start: null, end: null })
                  setHovered(null)
                  onChange({ checkin: null, checkout: null })
                }}
              >
                Effacer
              </button>
              <button type="button" className="button small" onClick={close}>
                Terminé
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  )
}
