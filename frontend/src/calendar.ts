// Règles du sélecteur de période. Les dates sont au format AAAA-MM-JJ.
import { MAX_NIGHTS, addDays } from './listing'

export interface Period {
  start: string | null
  end: string | null
}

/** Arrivée possible jusqu'à un an à l'avance. */
export const MAX_AHEAD = 365

const isChoosingEnd = ({ start, end }: Period) => start !== null && end === null

/** Refuse le passé, les arrivées trop lointaines et les séjours trop longs. */
export function canPick(day: string, period: Period, today: string): boolean {
  if (period.start && isChoosingEnd(period) && day > period.start) return day <= addDays(period.start, MAX_NIGHTS)
  return day >= today && day <= addDays(today, MAX_AHEAD)
}

/** Premier choix : l'arrivée. Second choix, plus tard : le départ. Avant l'arrivée, on recommence. */
export function pick(day: string, period: Period): Period {
  return period.start && isChoosingEnd(period) && day > period.start
    ? { start: period.start, end: day }
    : { start: day, end: null }
}

export const monthOf = (day: string) => day.slice(0, 7)

export function addMonths(month: string, count: number): string {
  const date = new Date(`${month}-01`)
  date.setUTCMonth(date.getUTCMonth() + count)
  return date.toISOString().slice(0, 7)
}

/** Jours du mois, et colonne du premier : 1 pour lundi, 7 pour dimanche. */
export function monthDays(month: string): { days: string[]; firstColumn: number } {
  const first = `${month}-01`
  const length = Math.round((Date.parse(`${addMonths(month, 1)}-01`) - Date.parse(first)) / 86_400_000)
  return {
    days: Array.from({ length }, (_, index) => addDays(first, index)),
    firstColumn: ((new Date(first).getUTCDay() + 6) % 7) + 1,
  }
}
