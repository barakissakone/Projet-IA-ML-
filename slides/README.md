# Soutenance du projet Airbnb

- [Diaporama PDF de onze pages](Soutenance.pdf)
- [Vidéo MP4 de 4 min 48 avec chapitres](Soutenance.mp4)
- [Transcription avec repères temporels](Oral.md)

La narration française utilise une voix de synthèse. À 03:53, une capture de l’application React locale montre le formulaire et le résultat réel de FastAPI. Les autres séquences reprennent le diaporama. Les flèches du clavier permettent de parcourir [la version HTML](presentation.html) après téléchargement du dépôt complet. Le PDF est autonome.

## Rejouer la démonstration

Dans un premier terminal à la racine du projet, activer un environnement Python 3.12. Sur macOS, installer libomp si nécessaire.

```sh
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --port 8001
```

Dans un second terminal depuis la racine, sur macOS ou Linux, lancer le site.

```sh
cd frontend
npm ci
VITE_ESTIMATION_READY=true API_URL=http://127.0.0.1:8001 npm run dev
```

Ouvrir la page /estimation sur l’adresse locale indiquée par Vite. Choisir Bordeaux puis Appartement. Garder le logement entier, deux voyageurs, une chambre, un lit et une salle de bain. Cocher uniquement Wifi et Cuisine. Avec le modèle livré, l’API renvoie 87,90 € et la page affiche 88 € par nuit. La démonstration couvre le parcours d’estimation. Les pages marché et performances restent désactivées.

## Sources

Les [données Inside Airbnb](https://insideairbnb.com/get-the-data/), [l’inventaire](../data/inventaire.csv), [le prétraitement](../documents/Pretraitement.md) et [le rapport IA](../documents/ia/README.md) documentent les chiffres. La couverture reprend la photographie de [deborah cortelazzi sur Unsplash](https://unsplash.com/photos/tidy-room-filled-with-furnitures-gREquCUXQLI). Les [crédits du site](../frontend/src/images.ts) recensent les images visibles pendant la démo.
