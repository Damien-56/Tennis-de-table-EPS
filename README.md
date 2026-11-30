# Tennis de table EPS

PWA autonome issue de **TT-PWA-v02.zip**, destinée aux acquisitions, rencontres et notes provisoires en tennis de table EPS.

Version publiée : **0.2.1 — pilote**. Référentiel : **V4**, 60 acquisitions, 100 points. EPS Suite : **désactivée**.

## État de publication

**Application : [Tennis de table EPS](https://damien-56.github.io/Tennis-de-table-EPS/)**

[Dépôt GitHub](https://github.com/Damien-56/Tennis-de-table-EPS) · [versions](https://github.com/Damien-56/Tennis-de-table-EPS/releases) · [rapport de validation](docs/VALIDATION.md).

GitHub Pages est activé avec GitHub Actions et HTTPS. Le premier déploiement a passé 27 tests unitaires, 23 essais navigateur avant publication et 21 essais sur l’adresse publiée. Le build vérifié est `d00831776c35d859`.

## Fonctions disponibles

- Groupe local d’élèves avec identifiants stables ; choix du cycle 1, 2 ou 3.
- Validation des acquisitions V4, conservées entre les cycles.
- Montante-descendante, poules avec matchs détaillés et bilan ATP saisi explicitement.
- Notes provisoires avec protection C exacte sur les sous-ensembles réellement acquis ; détail des contributions.
- Base IndexedDB, brouillon de rencontre persistant, sauvegarde et restauration JSON versionnées.
- Mode hors connexion après le premier chargement complet ; installation PWA et thèmes clair/sombre Galaxie EPS.

## Installation et données

Ouvrir l’adresse de l’application en ligne et attendre **Hors connexion prêt**. Sur Chrome/Edge ordinateur ou Android, utiliser le menu ou bouton d’installation. Sur iPhone/iPad, ouvrir dans Safari puis **Partager → Sur l’écran d’accueil**. La version Web reste accessible sans installation.

Les données sont propres à l’appareil, au navigateur et à l’origine Web. Exporter un JSON pour les transférer ; un changement d’adresse ne déplace pas les données automatiquement. La restauration vérifie le fichier et demande confirmation avant remplacement. Le stockage local ne constitue pas une authentification enseignant.

## Développement

Node.js 22 minimum, Node.js 24 utilisé par la CI.

```sh
npm ci --ignore-scripts
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run serve
```

Le serveur de développement expose `http://localhost:4173/Tennis-de-table-EPS/`, le même sous-chemin que Pages. `TT_CHROMIUM_PATH` permet de tester avec un exécutable Chromium local. `TT_BASE_URL` sélectionne une publication distante dans un contexte de test isolé.

La compilation copie uniquement les fichiers applicatifs autorisés dans `dist/` et calcule une empreinte de contenu. Aucune dépendance npm n’est chargée à l’exécution. Les icônes PNG sont suivies dans Git ; leur régénération facultative utilise `node scripts/generate-icons.cjs`. Les fixtures Python se régénèrent avec NumPy via `python3 scripts/generate-engine-fixtures.py` ; Python n’est pas requis pour lancer les tests Node ni pour l’application.

## Limites héritées du prototype

La version pilote gère un groupe local et des notes provisoires. Elle ne fournit pas encore les classes multiples, l’import CSV, la clôture/réouverture, les corrections de validations, les rôles utilisateur ou les exports PDF. Le classement ATP cumulé est externe : l’enseignant saisit le rang sportif et les compteurs réels. Aucun classement n’est dérivé de l’ordre des noms. Le seuil indicatif de complétude et les règles de comparaison reprennent v02 et restent à valider pédagogiquement.

Documentation : [architecture](docs/ARCHITECTURE.md), [déploiement](docs/DEPLOYMENT.md), [préparation EPS Suite](docs/EPS_SUITE.md), [provenance](docs/PROVENANCE.md), [historique](CHANGELOG.md).
