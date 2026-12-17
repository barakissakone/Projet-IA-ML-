import { CircleAlert, Clock } from 'lucide-react'
import type { ReactNode } from 'react'

/** Signale une fonctionnalité pas encore ouverte, ou une erreur de chargement. */
export function Notice({ tone = 'soon', children }: { tone?: 'soon' | 'error'; children: ReactNode }) {
  const Icon = tone === 'error' ? CircleAlert : Clock

  return (
    <p className={`notice ${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon aria-hidden size={20} strokeWidth={1.75} />
      <span>{children}</span>
    </p>
  )
}
