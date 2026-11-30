# Rapport de validation informatique — 30 novembre 2026

## Résultat et état distant

**Candidate 0.2.1 : 50 contrôles réussis, 0 échec, 0 test ignoré. Publication GitHub Pages non effectuée.**

Build local validé : `d00831776c35d859`. Résumé vérifiable : `docs/validation/v0.2.1.json`. Contrôle visuel complémentaire de l’écran bureau clair et de la vue mobile sombre, avec données fictives.

L’archive TT-PWA-v02 a été récupérée et son import original conservé dans Git. Le compte connecté au connecteur GitHub est `Damien-56`. Le dépôt cible `Damien-56/Tennis-de-table-EPS` renvoie HTTP 404 avec les accès actuellement disponibles.

Le connecteur expose l’écriture de fichiers, blobs, arbres et commits, mais aucune création de dépôt ni configuration administrative de Pages. Le navigateur Work a été ouvert sur la création du dépôt, puis redirigé sur la connexion GitHub. La connexion Google choisie dans le formulaire sécurisé a été déclinée. Aucune tentative de connexion supplémentaire n’a été lancée.

**Blocage précis : une session GitHub autorisée dans le navigateur Work est nécessaire pour créer le dépôt et régler Pages, ou ces deux réglages doivent être réalisés par le propriétaire.** L’intégralité des sources, des corrections, des tests et de la chaîne de publication est préparée. Aucune URL publique n’est annoncée comme fonctionnelle tant que le déploiement et sa recette distante n’ont pas abouti.

## Contrôles exécutés

| Domaine | Résultat observé |
|---|---|
| Archive et catalogue | 9 fichiers d’origine conservés ; V4 identique octet pour octet, 60 acquisitions / 100 points |
| Moteur JS / Python historique | 18 cas croisés sur les trois cycles, écart inférieur à 1e-9 |
| Protection C | Concordance avec énumération exhaustive de vrais sous-ensembles ; amélioration d’acquisition et de rang sans baisse dans les cas testés |
| Bornes | Maximum 20, plancher 0, aucun zéro automatique sans séance calculable |
| Séances | Coefficients, snapshots d’acquisitions, ex æquo, absences, dispenses et insuffisances |
| Trois modalités | Montante, poules complètes et bilan ATP explicitement saisi ; saisie UI vérifiée |
| Sauvegardes | Export JSON v2, restauration contrôlée, fichiers corrompus et relations invalides refusés, lecture v1 |
| Persistance | Rechargement, fermeture complète et relance d’un navigateur avec profil persistant, brouillon conservé |
| Concurrence | Écriture périmée d’un second onglet refusée, sans écrasement silencieux |
| Hors connexion | Réouverture sans réseau, ajout d’élève, évaluation et export local opérationnels |
| Mise à jour PWA | Worker en attente jusqu’à l’action explicite ; données, thème et cache étranger conservés |
| Installation | Manifeste standalone sans erreur et diagnostic d’installabilité Chromium sans erreur sur trois formats |
| Thème | Kit EPS local 1.0.0, sélection persistante, clé applicative isolée, fallback mémoire |
| Responsive | 1 280 × 720 bureau, Pixel 7 émulé, tablette 820 × 1 180 ; pas de débordement horizontal dans les vues testées |
| EPS Suite | Configuration désactivée, aucun appel externe ou au relais lors des parcours testés |
| Dépendances | `npm audit` : aucune vulnérabilité signalée le 30 novembre 2026 ; aucune dépendance npm à l’exécution |

`npm test` : **27 réussites**. `npm run test:e2e` : **23 réussites**, réparties entre trois projets Chromium, avec cycle de vie avancé sur bureau. La recette a été exécutée avec Node 24.22.3, Playwright 1.65.1 et Chromium 158 fourni pour ce contexte de test par `@sparticuz/chromium`. Ce moteur reste externe au dépôt et n’est pas une dépendance de l’application ou de sa CI.

L’exécutable système Chromium était incomplet et le téléchargement CDN Playwright inaccessible dans cet environnement. Le moteur alternatif local a permis d’exécuter effectivement les tests ; la CI standard télécharge son navigateur avec la commande officielle Playwright.

## Portée et limites de la validation

Les formats smartphone et tablette sont émulés sous Chromium. Aucune installation sur un appareil physique Android, Windows, iPhone ou iPad n’a été réalisée ici. Safari/WebKit n’a pas été exécuté ; l’installation iOS reste à recetter sur appareil. Les tests locaux ne constituent ni une preuve de calibration pédagogique ni une validation complète du cahier des charges V2.

Les classes multiples, imports CSV, rôles, corrections historiques, clôtures définitives, exports PDF et classement ATP cumulé restent hors des fonctions du prototype. Les décisions pédagogiques ouvertes, dont les comparateurs ATP insuffisants et les seuils de complétude, ne sont pas arbitrées par ce travail informatique.

## Publication prête à exécuter après déblocage

Le workflow `pages.yml` valide, construit et publie le seul artefact `dist/`, puis compare l’empreinte HTTPS et relance la recette sur l’adresse retournée par GitHub. Ce workflow n’a pas encore été exécuté sur GitHub : il est préparé et vérifié localement, pas déclaré vert en production.

L’intégration EPS Suite demeure explicitement désactivée. Aucun autre dépôt de la Galaxie EPS n’a été modifié ; les deux dépôts partenaires ont uniquement été consultés en lecture.
