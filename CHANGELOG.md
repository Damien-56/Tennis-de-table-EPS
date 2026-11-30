# Historique des versions

## 0.2.2 — gestion des élèves, 30 novembre 2026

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
