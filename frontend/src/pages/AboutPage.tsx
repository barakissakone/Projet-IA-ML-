import { ArrowUpRight, BrainCircuit, Database, Home, ListChecks, MapPin, Sofa, Users } from 'lucide-react'
import { Link } from 'react-router'
import { Photo } from '../components/Photo'
import { usePageTitle } from '../components/usePageTitle'

const INPUTS = [
  { icon: MapPin, title: 'La destination', text: "Paris, Lyon, Bordeaux ou le Pays basque, avec le quartier ou la commune si vous le souhaitez." },
  { icon: Home, title: 'Le bien', text: "Appartement, maison, villa, loft ou chambre d'hôtel, entier ou partagé. La surface et les dates du séjour sont facultatives." },
  { icon: Users, title: 'La capacité', text: 'Voyageurs, chambres, lits et salles de bain.' },
  { icon: Sofa, title: 'Les équipements', text: 'Du wifi à la piscine, ce qui rend un séjour plus confortable.' },
]

const TEAM = [
  {
    icon: Database,
    name: 'Clément MACHADO',
    role: 'Collecte des données',
    text: 'Réunit et vérifie les annonces des quatre destinations, puis les fusionne en une base unique.',
  },
  {
    icon: ListChecks,
    name: 'Ayemene Marcel YAO',
    role: 'Qualité des données',
    text: 'Écarte les doublons, complète les valeurs manquantes et traite les prix aberrants.',
  },
  {
    icon: BrainCircuit,
    name: 'Barakissa Kone',
    role: 'Intelligence artificielle et application',
    text: "Analyse les prix, entraîne et compare les modèles, puis conçoit l'application.",
  },
]

export function AboutPage() {
  usePageTitle('À propos')

  return (
    <>
      <section className="wrap about-intro">
        <h1>Donner à chaque logement son juste prix</h1>
        <div className="about-lead">
          <p>
            Un nouveau logement n'a ni avis, ni historique de réservation. Trop cher, il reste vide. Trop bas, il rapporte
            moins qu'il ne devrait.
          </p>
          <p>
            Airbnb Price Prediction part de ce que vous connaissez déjà pour situer votre bien parmi les annonces de son
            marché.
          </p>
        </div>
        <div className="about-photos">
          <Photo name="salon" sizes="(max-width: 700px) 100vw, 780px" priority />
          <Photo name="chambre" sizes="(max-width: 700px) 50vw, 420px" priority />
          <Photo name="canape" sizes="(max-width: 700px) 50vw, 420px" priority />
        </div>
      </section>

      <section className="wrap section">
        <div className="section-head">
          <h2>Quatre informations suffisent</h2>
          <p>Nous ne demandons ni avis, ni note : un logement qui débute n'en a pas encore.</p>
        </div>
        <ul className="inputs">
          {INPUTS.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon aria-hidden size={28} strokeWidth={1.5} />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="section team-section">
        <div className="wrap">
          <div className="section-head">
            <h2>Trois métiers, une même estimation</h2>
            <p>De l'annonce brute au prix affiché, chacun tient un maillon.</p>
          </div>
          <ol className="team">
            {TEAM.map(({ icon: Icon, name, role, text }) => (
              <li key={name}>
                <Icon aria-hidden size={28} strokeWidth={1.5} />
                <h3>{name}</h3>
                <p className="role">{role}</p>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="wrap section sources">
        <h2>Des annonces réelles, une source ouverte</h2>
        <div>
          <p>
            Nos analyses s'appuient sur les relevés d'Inside Airbnb, un projet indépendant qui publie des données issues
            des annonces publiques d'Airbnb.
          </p>
          <div className="sources-links">
            <a className="button outline" href="https://insideairbnb.com/get-the-data/">
              Consulter la source
              <ArrowUpRight aria-hidden size={18} />
            </a>
            <Link className="ghost" to="/performances">
              Comment nous notons les modèles
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
