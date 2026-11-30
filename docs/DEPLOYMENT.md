# Déploiement GitHub Pages

## Destination exclusive

`Damien-56/Tennis-de-table-EPS`, branche `main`, publication du seul dossier généré `dist/`. Les autres dépôts de la Galaxie EPS ne doivent jamais être modifiés.

La création du dépôt et le choix **Settings → Pages → Source : GitHub Actions** sont des réglages d’administration distincts de l’écriture des sources. L’autorisation de l’application GitHub doit couvrir le nouveau dépôt pour que le connecteur puisse ensuite le modifier. Aucun jeton personnel ne doit être enregistré dans les fichiers, le navigateur ou Git.

## Chaîne automatisée

`.github/workflows/pages.yml` exécute :

1. Installation verrouillée des dépendances de développement.
2. Tests du moteur, du modèle, du thème et du manifeste.
3. Build déterministe dans `dist/` et tests navigateur bureau, smartphone et tablette.
4. Envoi de l’artefact Pages seulement hors pull request.
5. Déploiement après validation, avec `pages:write` et `id-token:write` limités au job de déploiement.
6. Vérification HTTPS de l’empreinte effectivement déployée et nouvelle recette navigateur sur l’adresse retournée par GitHub.

Un push sur `main` ou une exécution manuelle déclenche la chaîne. Une pull request valide le code sans publication. L’adresse de référence est la sortie `page_url` du job `deploy`, vérifiée dans `verify-publication` ; ne pas annoncer une adresse reconstituée comme opérationnelle avant ces contrôles.

Le workflow suit la [documentation officielle GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), consultée le 30 novembre 2026 (`configure-pages@v5`, `upload-pages-artifact@v4`, `deploy-pages@v4`).

## Reprise et retour arrière

Les sources originales sont conservées dans le tag `v0.2.0-source`. Après validation effective d’une version, créer un tag de version et noter son commit, son empreinte et l’adresse contrôlée dans le rapport. Pour revenir en arrière, utiliser un commit de revert et laisser la CI republier ; ne pas forcer l’historique partagé. Une migration de données devra conserver la lecture des sauvegardes antérieures : revenir au code v02 n’est pas un mécanisme de migration inverse d’IndexedDB.

Une mise à jour de Pages ne déplace pas et ne supprime pas les données utilisateur. Chaque navigateur confirme sa mise à jour ; un changement d’origine ou de chemin peut nécessiter export puis restauration.
