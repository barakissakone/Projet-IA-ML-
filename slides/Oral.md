# Soutenance du projet Airbnb

La vidéo utilise une voix de synthèse française. Les repères correspondent au début de chaque séquence.

## 00:00 · Le prix d’une nuit

Quel prix proposer pour un appartement à Bordeaux, pour deux personnes ? Pour répondre à cette question, nous avons construit une application qui estime le prix affiché par nuit. Nous allons présenter les données, comparer les modèles, puis saisir ce logement dans l’application.

## 00:17 · Collecte et fusion

Nous partons des fichiers détaillés d’Inside Airbnb, pour Bordeaux, Lyon, Paris et le Pays basque français. Notre script de collecte vérifie l’empreinte de chaque fichier. Le script de fusion aligne ensuite les colonnes par nom et ajoute le territoire et la date. Sur près de quatre cent mille observations, moins de la moitié indiquent un prix. En décembre, ce champ est vide pour les quatre territoires. Nous conservons ces annonces pour repérer les logements déjà connus.

## 00:44 · Nettoyage

Voici deux extraits du code de nettoyage. La première ligne recherche les doublons en combinant le territoire, la date et l’identifiant. Cela permet de suivre le même bien sur plusieurs périodes. La seconde ligne complète le nombre de salles de bains en utilisant le texte de l’annonce. Nous retrouvons ainsi plus de soixante-dix mille valeurs. Quand le prix manque, nous retirons l’observation de la modélisation. Inventer une valeur reviendrait à apprendre sur un prix fictif.

## 01:12 · Analyse descriptive

À gauche, le point indique la médiane et le trait couvre la moitié centrale des prix. À Paris, la médiane dépasse deux cents euros, contre cent cinq à Lyon. À droite, les courbes montent avec la capacité du logement. L’écart entre les territoires change aussi selon le nombre de voyageurs. Ces observations nous ont conduits à tester des modèles capables de combiner plusieurs caractéristiques.

## 01:36 · Validation temporelle

Pour simuler la mise en ligne d’un nouveau logement, nous avons séparé les annonces dans le temps. Nous entraînons les candidats sur mars et les comparons sur les nouveaux identifiants de juin. Une fois le modèle choisi, nous réentraînons chaque candidat sur mars et juin. Septembre sert alors de test final. Aucun des cinq mille cinq cent quarante-cinq logements du test ne figurait dans les collectes antérieures. Les seuils sur les prix et les médianes de remplacement proviennent uniquement de l’entraînement.

## 02:03 · Entraînement en Python

Le modèle reçoit vingt-cinq variables, dont le quartier, la durée du séjour, la surface et les équipements. La première ligne prépare ces variables. Pour apprendre le niveau de prix du quartier, nous séparons les annonces en cinq groupes. Chaque groupe est décrit à partir des quatre autres. Une annonce ne peut donc pas révéler son propre prix. La deuxième ligne entraîne notamment XGBoost sur le logarithme des prix, pour limiter le poids des biens les plus chers.

## 02:30 · Choix du modèle

Notre critère principal est l’erreur absolue moyenne, en euros par nuit. Pour qu’une méthode soit utilisable, elle doit aussi produire des prix positifs. La régression linéaire donne un premier repère. Random Forest combine les prédictions de plusieurs arbres. XGBoost et Cat Boost entraînent leurs arbres successivement pour corriger les erreurs précédentes. En juin, XGBoost optimisé obtient la plus faible erreur, environ soixante-sept euros. En septembre, elle passe à près de soixante-treize euros avec les coordonnées du logement.

## 03:03 · L’apport du quartier

Faut-il demander une adresse ? Nous avons testé exactement les mêmes annonces de septembre, avec trois niveaux de précision. La destination seule donne une erreur moyenne de près de quatre-vingt-deux euros. Préciser le quartier la ramène à un peu plus de soixante-quatorze euros, soit environ neuf pour cent de réduction. Les coordonnées précises améliorent encore le résultat de moins de deux euros. Le quartier est donc un compromis intéressant pour notre formulaire.

## 03:30 · De React à FastAPI

Le site récupère les quartiers proposés par le modèle pour la destination choisie. Le serveur vérifie les valeurs, puis utilise le centre du secteur quand il est renseigné. La première ligne reconstitue les variables du logement. La seconde applique les transformations de l’entraînement puis interroge le modèle. Le serveur reconvertit le résultat en euros. Il fournit aussi des annonces comparables pour situer le prix.

## 03:55 · Démo de la Web App

Passons à la démonstration. Sélectionnons Bordeaux, puis un appartement entier. Pour préciser la localisation, choisissons Bordeaux Sud. Sans dates, le calcul porte sur deux nuits. Laissons deux voyageurs et ajoutons le wifi et la cuisine. Voici le résultat. Le serveur propose quatre-vingt-onze euros et quatorze centimes par nuit. L’application affiche quatre-vingt-onze euros, avec cinq cent neuf annonces comparables à proximité.

## 04:21 · Limites et perspectives

Le modèle donne un point de départ. Avec les coordonnées disponibles, la moitié des erreurs sont inférieures à trente-deux euros et trente et un centimes. Avec le quartier, l’erreur moyenne varie de quarante euros à Lyon à quatre-vingt-cinq euros au Pays basque. Paris représente près des trois quarts du test. Ces chiffres concernent les prix affichés, qui peuvent différer des montants effectivement payés. Pour confirmer les gains observés, il faudra tester la méthode sur une collecte encore jamais utilisée.
