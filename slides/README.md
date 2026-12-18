# Soutenance du projet Airbnb

- [Diaporama autonome de 11 pages](Soutenance.pdf)
- [Vidéo de 4 min 51 en français](Soutenance.mp4)
- [Transcription par chapitre](Oral.md)
- [Source HTML du diaporama](presentation.html)

La vidéo utilise une voix de synthèse française. À 03:55, une capture de l’application locale montre la sélection du quartier et l’estimation réelle de FastAPI. Les dix autres séquences reprennent le diaporama. Les flèches du clavier permettent de parcourir la version HTML dans un navigateur après téléchargement du projet. Le PDF ne requiert aucun fichier annexe.

## Rejouer la démonstration

Suivre le [démarrage rapide](../README.md#essayer-la-web-app). Choisir Bordeaux, Appartement, Bordeaux Sud, logement entier, deux voyageurs, une chambre, un lit, une salle de bain, Wifi et Cuisine. Laisser les dates et la surface vides.

Avec le modèle V3 fourni, la réponse vaut **91,14 € par nuit**, soit **91 €** après arrondi. Le serveur trouve 509 annonces comparables autour du centre du quartier. Leur prix médian de 109,26 € sert de repère indépendant. Sans quartier, le modèle donne 84,21 €.

Cette édition reprend le diaporama, l’explication de la collecte et la démarche de la [première soutenance](https://github.com/barakissakone/Projet-IA-ML-/tree/acdd88e2c9f3b5f0af53e05dd4cbac596f518b43/slides). Les modèles, les chiffres et la capture correspondent à la version V3. Les sources sont les rapports de [modélisation](../documents/modelisation/README.md) et les données agrégées de la [comparaison géographique](../documents/modelisation/quartiers_v3.csv).
