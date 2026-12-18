import { ArrowRight, House, Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { ZONES, type Zone } from '../listing'

const LINKS = [
  { to: '/', label: 'Accueil' },
  { to: '/marche', label: 'Analyse du marché' },
  { to: '/performances', label: 'Performances IA' },
  { to: '/a-propos', label: 'Notre modèle' },
]

function Brand() {
  return (
    <Link className="brand" to="/">
      <House aria-hidden size={22} strokeWidth={2} />
      Airbnb Price Prediction
    </Link>
  )
}

export function Layout({ onZoneSelect }: { onZoneSelect: (zone: Zone) => void }) {
  const { pathname } = useLocation()
  // Pas d'appel à l'action en pied de page sur les écrans de travail.
  const focused = pathname.startsWith('/estimation') || pathname.startsWith('/performances')
  const [menuOpen, setMenuOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  // À chaque changement de page : menu fermé, retour en haut, focus sur le contenu.
  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <>
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>

      <header className="site-header">
        <div className="wrap">
          <Brand />
          <button
            type="button"
            className="menu-button"
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={menuOpen}
            aria-controls="navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
          <nav id="navigation" aria-label="Navigation principale" className={menuOpen ? 'open' : undefined}>
            {LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} end onClick={() => setMenuOpen(false)}>
                {link.label}
              </NavLink>
            ))}
            <Link className="button small" to="/estimation" onClick={() => setMenuOpen(false)}>
              Estimer mon logement
            </Link>
          </nav>
        </div>
      </header>

      <main id="contenu" ref={main} tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="wrap">
          {!focused && (
            <div className="footer-lead">
              <p>Votre logement a une valeur. Découvrez-la.</p>
              <Link className="button light" to="/estimation">
                Estimer mon logement
                <ArrowRight aria-hidden size={18} />
              </Link>
            </div>
          )}
          <div className="footer-links">
            <nav aria-label="Destinations">
              <h2>Destinations</h2>
              {ZONES.map((zone) => (
                <Link key={zone.value} to="/estimation?etape=2" onClick={() => onZoneSelect(zone.value)}>
                  {zone.label}
                </Link>
              ))}
            </nav>
            <nav aria-label="Explorer">
              <h2>Explorer</h2>
              {LINKS.slice(1).map((link) => (
                <Link key={link.to} to={link.to}>
                  {link.label}
                </Link>
              ))}
            </nav>
            <nav aria-label="Sources">
              <h2>Sources</h2>
              <a href="https://insideairbnb.com/get-the-data/">Inside Airbnb</a>
              <Link to="/credits">Crédits photos</Link>
            </nav>
          </div>
          <p className="footer-legal">Airbnb Price Prediction est un service indépendant, sans affiliation avec Airbnb.</p>
        </div>
      </footer>
    </>
  )
}
