# Tennis de table EPS — cadre technique

- Dépôt autorisé : `Damien-56/Tennis-de-table-EPS` uniquement. Les dépôts partenaires servent de références en lecture seule.
- Partir de l’import original `v0.2.0-source`. Conserver les règles V4 et la protection C ; toute évolution pédagogique nécessite une décision distincte.
- Le catalogue `catalog.json` est la copie exacte du référentiel V4, 60 acquisitions / 100 points.
- Toutes les données nominatives restent locales. Ne jamais les committer, les joindre aux issues ou les publier sur Pages.
- EPS Suite reste désactivée tant qu’une activation explicite et des contrats ratifiés ne sont pas disponibles. Ne pas démarrer de relais ni accéder au stockage d’autres applications.
- Garder les assets du thème EPS locaux, les clés applicatives et les caches isolés par application et scope.
- `npm ci`, `npm test`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e` avant publication. Les échecs de test sont bloquants.
- Conserver les migrations et vérifier export/restauration, fermeture, reprise hors ligne et mise à jour sans perte.
- Mettre à jour `CHANGELOG.md`, la documentation et le rapport de validation à chaque version. Distinguer tests locaux, émulation et vérifications de production.
- Ne pas affirmer qu’un déploiement ou une installation sur appareil réel est validé sans preuve directe.
