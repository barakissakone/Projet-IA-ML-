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

Dans le code, la méthode fit reçoit les quinze variables et le prix observé. La méthode predict reçoit uniquement les caractéristiques des logements à estimer. Le même traitement transforme les catégories en indicateurs pendant l’apprentissage et la prédiction. Nous comparons une régression linéaire et deux méthodes à arbres. Random Forest fait la moyenne de plusieurs arbres. Avec XGBoost, chaque nouvel arbre corrige les erreurs des précédents. Nous testons aussi le logarithme du prix pour limiter le poids des biens très chers.

## 02:33 · Choix du modèle

Notre critère de choix est l’erreur absolue moyenne en euros. Pour chaque logement, on mesure la distance entre le prix estimé et le prix affiché, puis on calcule la moyenne. Plus la barre est courte, meilleure est l’estimation. En juin, XGBoost arrive légèrement devant Random Forest. Nous le retenons avant de regarder septembre. Sur le test final, l’erreur moyenne baisse de treize pour cent par rapport à la régression linéaire directe.

## 03:00 · Lecture des erreurs

En septembre, XGBoost se trompe en moyenne d’environ quatre-vingt-onze euros. Pourtant, la moitié des écarts sont inférieurs à quarante-sept euros environ. Quelques erreurs très importantes expliquent cette différence. La racine de l’erreur quadratique moyenne, qui donne davantage de poids à ces grands écarts, favorise légèrement Random Forest. Les deux modèles expliquent moins de dix-huit pour cent de la variance des prix. Nous devons donc rester prudents sur la précision d’une estimation individuelle.

## 03:29 · De React à FastAPI

Voyons comment le modèle s’intègre à notre application. Le formulaire React envoie les caractéristiques à l’API. FastAPI valide les valeurs reçues. La première ligne de code reconstitue un tableau à une ligne avec les mêmes colonnes que pour l’entraînement. La deuxième utilise le modèle sauvegardé et renvoie le prix en euros. Le serveur garde le modèle en mémoire pour éviter de relire le fichier à chaque estimation.

## 03:53 · Démo de la Web App

Passons à la démonstration. Sélectionnons Bordeaux, puis un appartement. Nous gardons deux voyageurs, une chambre, un lit et une salle de bain. Pour ce logement entier, ajoutons le wifi et la cuisine. Demandons maintenant une estimation. Le serveur renvoie quatre-vingt-sept euros et quatre-vingt-dix centimes. L’application arrondit à quatre-vingt-huit euros par nuit.

## 04:18 · Limites et perspectives

Que vaut cette estimation ? À Bordeaux, l’écart absolu médian est proche de vingt-cinq euros. À Paris, il dépasse cinquante-sept euros. Sur l’ensemble du test, seulement trente-sept pour cent des estimations environ se situent à moins de vingt pour cent du prix affiché. Notre outil fournit donc un premier repère. Pour l’améliorer, nous ajouterions le quartier et les dates du séjour. Il faudrait ensuite mesurer le gain sur une nouvelle collecte et vérifier qu’il bénéficie à chacun des quatre territoires.
