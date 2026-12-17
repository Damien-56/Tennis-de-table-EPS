# Tennis de table EPS

PWA autonome issue de **TT-PWA-v02.zip**, destinée aux acquisitions, rencontres et notes provisoires en tennis de table EPS.

Version publiée : **0.2.5 — pilote**. Référentiel : **V4**, 60 acquisitions, 100 points. EPS Suite : **désactivée**.

## État de publication

**Application : [Tennis de table EPS](https://damien-56.github.io/Tennis-de-table-EPS/)**

[Dépôt GitHub](https://github.com/Damien-56/Tennis-de-table-EPS) · [versions](https://github.com/Damien-56/Tennis-de-table-EPS/releases) · [rapport de validation](docs/VALIDATION.md).

GitHub Pages est activé avec GitHub Actions et HTTPS. Chaque publication est précédée de tests unitaires et navigateur, puis contrôlée sur l’adresse publique. Les résultats et l’identité du build figurent dans le [rapport de validation](docs/VALIDATION.md).

## Fonctions disponibles

- Groupe local d’élèves avec identifiants stables ; choix du cycle 1, 2 ou 3.
- Ajout d’une liste par copier-coller, aperçu et choix des lignes ; accents, noms composés et homonymes conservés.
- Suppression réversible du groupe actif et restauration avec historique ; anciennes évaluations conservées.
- Validation des acquisitions V4, conservées entre les cycles.
- Montante-descendante, poules avec matchs détaillés et bilan ATP saisi explicitement.
- Notes provisoires avec protection C exacte sur les sous-ensembles réellement acquis ; détail des contributions.
- Base IndexedDB, brouillon de rencontre persistant, sauvegarde et restauration JSON versionnées.
- Mode hors connexion après le premier chargement complet ; installation PWA et thèmes clair/sombre Galaxie EPS.

## Installation et données

Ouvrir l’adresse de l’application en ligne et attendre **Hors connexion prêt**. Sur Chrome/Edge ordinateur ou Android, utiliser le menu ou bouton d’installation. Sur iPhone/iPad, ouvrir dans Safari puis **Partager → Sur l’écran d’accueil**. La version Web reste accessible sans installation.

Les données sont propres à l’appareil, au navigateur et à l’origine Web. Exporter un JSON pour les transférer ; un changement d’adresse ne déplace pas les données automatiquement. La restauration vérifie le fichier et demande confirmation avant remplacement. Le stockage local ne constitue pas une authentification enseignant.

## Gérer les élèves

Dans **Élèves → Ajouter une liste**, coller un nom complet par ligne, cliquer sur **Vérifier la liste**, puis **Ajouter les élèves sélectionnés**. Jusqu’à 1 000 lignes peuvent être ajoutées en une fois. Le groupe existant est conservé.

Les répétitions et les noms déjà présents, y compris parmi les élèves retirés, sont décochés dans l’aperçu. Cocher volontairement une ligne crée un homonyme avec un nouvel identifiant et un historique indépendant. Un nom présent parmi les élèves retirés peut aussi être réactivé avec **Restaurer**.

Le bouton **Supprimer** retire l’élève du groupe actif après confirmation. Ses acquisitions et ses anciennes rencontres restent dans la base locale et les sauvegardes. **Élèves retirés → Restaurer** réactive le même élève. La suppression d’un participant au brouillon est bloquée jusqu’à la fin ou l’abandon de cette rencontre. Les nouveaux élèves et les restaurations prennent part aux prochaines préparations de séance.

## Enregistrer une montante-descendante

Pour chaque élève présent, renseigner sa table de départ et sa table finale. Sa position finale est facultative : **1 = premier à cette table, 2 = second**. La table 1 est la plus haute du classement. Si une position manque à une table, ses élèves sont classés ex æquo. Les élèves absents ou dispensés ne nécessitent pas de résultat.

Le brouillon est enregistré pendant la saisie. **Enregistrer la séance** prend aussi en compte le champ encore sélectionné et attend les écritures en cours. Un résultat incomplet est indiqué près du bouton et le premier champ à corriger reçoit le focus. Le brouillon est conservé. Une confirmation apparaît après l’enregistrement effectif ; la séance est alors visible dans l’historique et les évaluations.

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

## 0.2.5 — Classements papier

Rencontres → Poules → Classement final uniquement. Choisir la date et le coefficient. Coller une ligne par poule de niveau, la plus forte en premier, joueurs séparés par des virgules dans l’ordre du classement. Un prénom unique ou le nom complet suffit. On peut aussi laisser le champ vide et renseigner poule et place. Vérifier les présences et les éventuels ex æquo avant enregistrement. Le rang général ajoute à la place le nombre de classés des poules précédentes. Aucun score ni bilan de victoires déduit. Le capital est limité aux validations disponibles à la date choisie. Corriger les places depuis l’historique conserve la séance et son capital. Pour des poules parallèles de même niveau, ne pas utiliser cet ordre hiérarchique.
