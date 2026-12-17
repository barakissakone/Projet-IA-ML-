import { Photo } from '../components/Photo'
import { usePageTitle } from '../components/usePageTitle'
import { IMAGES, type ImageName } from '../images'

export function CreditsPage() {
  usePageTitle('Crédits photos')

  return (
    <div className="wrap dashboard">
      <div className="page-head">
        <h1>Crédits photos</h1>
        <p>
          Ces photographies sont utilisées sous <a href="https://unsplash.com/license">licence Unsplash</a>. Elles
          illustrent des lieux et des types de logements, pas des annonces à louer.
        </p>
      </div>
      <ul className="credits">
        {(Object.keys(IMAGES) as ImageName[]).map((name) => (
          <li key={name}>
            <Photo name={name} sizes="(max-width: 700px) 50vw, 280px" />
            <a href={IMAGES[name].page}>{IMAGES[name].author}</a>
          </li>
        ))}
      </ul>
    </div>
  )
}
