import { Link } from 'react-router'
import { Photo } from '../components/Photo'
import { usePageTitle } from '../components/usePageTitle'

export function NotFoundPage() {
  usePageTitle('Page introuvable')

  return (
    <div className="wrap not-found">
      <div>
        <h1>Il n'y a personne à cette adresse</h1>
        <p>La page a peut-être été déplacée, ou le lien est incomplet.</p>
        <Link className="button" to="/">
          Retour à l'accueil
        </Link>
      </div>
      <div className="not-found-photo">
        <Photo name="maison" sizes="(max-width: 900px) 100vw, 560px" priority />
      </div>
    </div>
  )
}
