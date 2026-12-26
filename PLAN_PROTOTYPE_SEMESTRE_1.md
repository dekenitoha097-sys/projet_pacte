# Feuille de route — Prototype Sillon (Semestre 1)

Ce document sert à suivre les étapes nécessaires pour terminer le prototype fonctionnel du Semestre 1. Cochez les cases au fur et à mesure avec `[x]`.

> **Périmètre :** le Semestre 1 vise une première plateforme opérationnelle avec collecte de données, parcelles, tableau de bord, recommandations simples fondées sur des règles et alertes de base. Les modèles d’IA avancés (prédiction de rendement et détection du stress hydrique) sont prévus pour la suite du projet, notamment le Semestre 2.

## 1. Cadrage du prototype

- [ ] Définir les scénarios à démontrer pour un agriculteur : créer un compte, gérer son exploitation, suivre ses parcelles et consulter les recommandations.
- [ ] Fixer les données minimales à suivre par parcelle : humidité du sol, température, humidité de l’air, pluviométrie et date de mesure.
- [ ] Définir les règles d’irrigation et d’alerte du prototype avec des seuils compréhensibles et liés aux cultures/stades.
- [ ] Préparer un jeu de données de démonstration cohérent pour tester le tableau de bord et les règles.

## 2. Authentification et accès

- [x] Inscription avec nom, e-mail et mot de passe.
- [x] Vérification de l’adresse e-mail avec code à usage limité.
- [x] Connexion et émission d’un jeton d’accès.
- [ ] Vérifier le parcours complet avec une base de données et une configuration SMTP fonctionnelles.
- [ ] Protéger les routes privées du backend avec le jeton d’accès.
- [ ] Ajouter une déconnexion côté interface (suppression du jeton) et gérer les sessions expirées.
- [ ] Remplacer les informations utilisateur fictives de l’interface par les informations du compte connecté.

## 3. Base de données et modèle métier

- [x] Créer les tables principales dans `toha_sillon.sql` : utilisateur, exploitation, membre, parcelle, mesures, arrosages, alertes et règles de culture.
- [ ] Vérifier que le schéma SQL s’importe proprement dans l’environnement de développement.
- [ ] Documenter les relations et les champs utilisés par l’API.
- [ ] Définir les contraintes de validation pour coordonnées, surfaces, unités, dates et valeurs des capteurs.
- [ ] Prévoir les cas de données absentes ou aberrantes (valeur hors plage, doublon, capteur indisponible).
- [ ] Ajouter des données de démonstration reproductibles pour au moins une exploitation et plusieurs parcelles.

## 4. Backend — exploitation et parcelles

- [ ] Ajouter les routes protégées pour consulter et modifier le profil utilisateur.
- [ ] Ajouter la création et la consultation des exploitations et l’association d’un utilisateur à une exploitation.
- [ ] Ajouter les routes CRUD des parcelles : créer, lister, modifier et supprimer.
- [ ] Associer chaque parcelle à une exploitation et à une règle culture/stade valide.
- [ ] Retourner des réponses et erreurs cohérentes (identifiants invalides, accès interdit, données invalides).

## 5. Backend — mesures et collecte

- [ ] Ajouter une route pour enregistrer les mesures d’une parcelle.
- [ ] Ajouter une route pour consulter l’historique des mesures, avec filtre par parcelle et période.
- [ ] Décider de la source du prototype : saisie manuelle, données simulées, API météo ou combinaison de ces sources.
- [ ] Si des données sont simulées, les générer avec horodatage et unités clairement définies.
- [ ] Intégrer une source météo si elle est retenue et enregistrer les données utiles dans la base.
- [ ] Valider les mesures avant stockage et signaler les données manquantes ou hors plage.

## 6. Recommandations d’irrigation et alertes de base

- [ ] Implémenter un moteur de règles métier séparé des routes API.
- [ ] Calculer le besoin d’irrigation à partir des mesures disponibles et des règles de culture/stade.
- [ ] Utiliser les seuils de la table `culture_regle` pour produire une recommandation simple et explicable.
- [ ] Déclencher une alerte de stress hydrique quand le seuil configuré est dépassé.
- [ ] Déclencher une alerte de forte chaleur à partir de la température et du seuil configuré.
- [ ] Enregistrer les alertes et leur état en base, éviter les alertes dupliquées pour un même épisode.
- [ ] Enregistrer un arrosage manuel et conserver la quantité recommandée pour comparaison.
- [ ] Afficher clairement la mesure, la règle appliquée et la raison de chaque recommandation/alerte.

## 7. Frontend — connexion aux vraies données

- [ ] Centraliser l’URL de l’API et les appels HTTP (gestion du jeton, erreurs et chargement).
- [ ] Remplacer les données statiques des pages Parcelles et Dashboard par les réponses de l’API.
- [ ] Relier les formulaires de création, modification et suppression de parcelle au backend.
- [ ] Afficher les états de chargement, les erreurs et les vues vides.
- [ ] Afficher les dernières mesures, l’état de chaque parcelle et les recommandations calculées.
- [ ] Ajouter un graphique simple d’évolution des mesures dans le temps.
- [ ] Relier l’enregistrement d’un arrosage à l’API et actualiser l’affichage après l’action.
- [ ] Afficher les alertes actives et permettre de consulter leur détail.
- [ ] Vérifier l’interface sur ordinateur, tablette et mobile.

## 8. Parcours de démonstration du prototype

- [ ] Un utilisateur peut créer un compte, vérifier son e-mail et se connecter.
- [ ] Un utilisateur connecté peut accéder uniquement aux données de son exploitation.
- [ ] L’utilisateur peut consulter plusieurs parcelles et leurs caractéristiques.
- [ ] Une nouvelle mesure est stockée puis visible sur le tableau de bord.
- [ ] Une mesure sous le seuil produit une recommandation d’irrigation explicable.
- [ ] Une température au-dessus du seuil produit une alerte de chaleur.
- [ ] Un arrosage saisi apparaît dans l’historique de la parcelle.
- [ ] Les erreurs (API indisponible, mesure invalide, parcelle absente) sont présentées clairement.

## 9. Stabilisation et livrables Semestre 1

- [ ] Vérifier la cohérence des données affichées entre base, API et interface.
- [ ] Vérifier les principaux parcours de bout en bout et corriger les anomalies bloquantes.
- [ ] Écrire un README avec les prérequis, la configuration locale et les commandes de lancement.
- [ ] Documenter les routes API, le modèle de données et les règles de recommandation.
- [ ] Préparer une démonstration stable du prototype et un jeu de données reproductible.
- [ ] Rédiger le rapport d’avancement et le rapport final du Semestre 1.
- [ ] Préparer la présentation du projet et expliquer les choix techniques, limites et prochaines étapes.
- [ ] Maintenir le code et les tâches dans le dépôt Git avec des commits réguliers et compréhensibles.

## 10. Suite du projet — IA et Semestre 2

À commencer après validation du prototype de base et constitution d’un jeu de données exploitable.

- [ ] Constituer et documenter un jeu de données agricole suffisamment représentatif.
- [ ] Définir les variables d’entrée et les résultats attendus pour la prédiction de rendement.
- [ ] Définir les variables d’entrée et les étiquettes nécessaires à la détection du stress hydrique.
- [ ] Séparer les données d’entraînement et de test.
- [ ] Entraîner et évaluer les modèles avec des métriques adaptées (MAE/RMSE pour le rendement, précision/rappel/F1 pour le stress).
- [ ] Intégrer les prédictions dans le tableau de bord et les recommandations.
- [ ] Ajouter ensuite la planification, la simulation multi-parcelles et l’irrigation adaptative prévues au descriptif.

## Notes et décisions

- Date de mise à jour : ____________________
- Prochaine étape prioritaire : ______________________________________________
- Décisions / difficultés : __________________________________________________
