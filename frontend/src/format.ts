const euroFormat = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

export const euros = (value: number) => euroFormat.format(value)

export const number = (value: number, digits = 1) =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: digits })

const dayFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** « 2026-12-21 » devient « 21 déc. 2026 ». */
export const day = (date: string) => dayFormat.format(new Date(date))

/** En français, le pluriel commence à 2 : « 1,5 salle de bain ». */
export const count = (value: number, singular: string, plural: string) =>
  `${number(value)} ${value < 2 ? singular : plural}`
