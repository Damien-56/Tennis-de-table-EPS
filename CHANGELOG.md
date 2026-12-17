# Historique des versions

## 0.2.4 — préparation EPS Suite, 1 décembre 2026

Identifiant de séance conservé depuis le brouillon, y compris après migration ou restauration. Audit des contrats et transmissions partenaires dans [EPS_SUITE.md](docs/EPS_SUITE.md).

## 0.2.3 — enregistrement des rencontres, 30 novembre 2026

[Version publiée](https://github.com/Damien-56/Tennis-de-table-EPS/releases/tag/v0.2.3), build `d408294e277fe73c`, source `324770e4a4c3797a1219aa640a5f05d8a954c0e3`. [Workflow réussi](https://github.com/Damien-56/Tennis-de-table-EPS/actions/runs/46465335482) : 34 tests unitaires, 41 essais avant publication et 39 essais sur HTTPS. Mise à jour et séance avec positions vides vérifiées dans Work.

- Correction des saisies de brouillon qui pouvaient être ignorées lors d’écritures rapprochées ou après le clic depuis le dernier champ.
- Enregistrement pendant la saisie, écritures de brouillon séquencées et lecture complète du formulaire avant finalisation, navigation ou mise à jour PWA.
- Validation d’une montante-descendante avant l’écriture définitive : champs manquants identifiés, focus de correction et message près du bouton ; le brouillon reste conservé.
- Position finale facultative, avec ex æquo pour les élèves d’une table lorsqu’une position manque ; explication des positions 1/2 et compteur des résultats prêts à enregistrer.
- Confirmation d’enregistrement après la transaction réussie. Une saisie incomplète conserve le statut du brouillon enregistré.
- Non-régression : 34 tests unitaires et 41 essais navigateur locaux, dont écriture ralentie, dernier champ encore actif et reprise hors connexion.

## 0.2.2 — gestion des élèves, 30 novembre 2026

Version publiée et vérifiée : build `d8f0142f1015c53d`, commit `8fb5bbd2bcd492fd42aaba67e6c90d2adce02da6`. [Workflow réussi](https://github.com/Damien-56/Tennis-de-table-EPS/actions/runs/46432871027) : 32 tests unitaires, 32 essais avant publication et 30 essais sur HTTPS.

- Ajout d’une liste par copier-coller avec aperçu, choix individuel des lignes et enregistrement atomique.
- Noms complets, accents et noms composés conservés ; répétitions et noms existants décochés par défaut, homonymes possibles sur choix explicite, identifiants indépendants.
- Suppression réversible du groupe actif et restauration avec le même identifiant et les acquisitions conservées.
- Conservation intégrale des anciennes séances et de leurs comparateurs pour préserver les évaluations ; nouveaux brouillons limités aux élèves actifs.
- Protection des participants aux rencontres en brouillon ; sauvegardes v1/v2 et mise à jour PWA compatibles.
- Précache de mise à jour rechargé depuis le réseau pour éviter de réinstaller des fichiers encore frais dans le cache HTTP ; test reproduisant ce cas avec un cache d’une heure.
- 32 tests unitaires et 32 essais navigateur locaux réussis sur ordinateur, smartphone et tablette émulés. Référentiel V4, moteur et protection C inchangés ; EPS Suite désactivée.

## 0.2.1 — pilote publié, 30 novembre 2026

Application HTTPS : https://damien-56.github.io/Tennis-de-table-EPS/. Build `d00831776c35d859` ; commit applicatif `e6441809f3d3679e2a12826580eaade898aff8f3`. Première chaîne de publication entièrement réussie : 27 tests unitaires, 23 essais navigateur locaux à la CI, puis 21 essais sur l’adresse publiée.

- Préparation de la publication GitHub Pages avec validation préalable et contrôle de l’empreinte publiée.
- Stockage IndexedDB transactionnel, protection contre les écrasements entre onglets et conservation des brouillons.
- Sauvegarde JSON v2, lecture v1 et validation avant remplacement.
- Moteur rendu lisible, validation des entrées et détail de la protection C ; barèmes V4 inchangés.
- Kit local `eps.theme 1.0.0`, contrôles accessibles et mise en page responsive.
- Icônes PNG 192/512, maskable et Apple issues du SVG original, installation PWA et mise à jour explicite.
- Configuration EPS Suite désactivée, documentation technique et tests de non-régression.
- Rangs finaux ATP et résultats de montante à renseigner explicitement, pour éviter de noter l’ordre de la liste.

## 0.2.0 — source originale, 30 novembre 2026

Import intégral des 9 fichiers de `TT-PWA-v02.zip`, sans modification, dans le commit GitHub `339b15633358e5a5708b397ed9f46e641e98a342` et le tag `v0.2.0-source`. Prototype : groupe local, acquisitions, trois modalités, moteur V4 et cache expérimental.

## 0.2.5 — Classements papier

Rencontres → Poules → Classement final uniquement. Choisir la date et le coefficient. Coller une ligne par poule de niveau, la plus forte en premier, joueurs séparés par des virgules dans l’ordre du classement. Un prénom unique ou le nom complet suffit. On peut aussi laisser le champ vide et renseigner poule et place. Vérifier les présences et les éventuels ex æquo avant enregistrement. Le rang général ajoute à la place le nombre de classés des poules précédentes. Aucun score ni bilan de victoires déduit. Le capital est limité aux validations disponibles à la date choisie. Corriger les places depuis l’historique conserve la séance et son capital. Pour des poules parallèles de même niveau, ne pas utiliser cet ordre hiérarchique.
