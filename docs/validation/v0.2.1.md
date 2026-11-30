# Rapport de validation informatique — 30 novembre 2026

## Résultat

**Version 0.2.1 pilote publiée et vérifiée : [ouvrir Tennis de table EPS](https://damien-56.github.io/Tennis-de-table-EPS/).**

Le dépôt public [Damien-56/Tennis-de-table-EPS](https://github.com/Damien-56/Tennis-de-table-EPS) contient toutes les sources, les tests, la documentation et la chaîne de publication. GitHub Pages utilise GitHub Actions et HTTPS. L’import original intact est conservé dans le tag `v0.2.0-source`, commit `339b15633358e5a5708b397ed9f46e641e98a342`.

Commit applicatif publié : `e6441809f3d3679e2a12826580eaade898aff8f3`. Build effectif : `d00831776c35d859`. L’arbre source publié `f955e70de8b46e3357db5df88b19156de64f3c9e` est identique à l’arbre validé localement.

[Première exécution GitHub Actions](https://github.com/Damien-56/Tennis-de-table-EPS/actions/runs/46410485760) : **validate, deploy et verify-publication tous réussis**. Avant publication : **27 tests unitaires + 23 essais navigateur** ; après publication : **21 essais sur l’adresse HTTPS**, sans échec ni test ignoré. L’empreinte du build distant est contrôlée par la CI avant les essais de production.

## Contrôles exécutés

| Domaine | Résultat observé |
|---|---|
| Archive et catalogue | 9 fichiers d’origine conservés ; V4 identique octet pour octet, 60 acquisitions / 100 points |
| Moteur JS / Python historique | 18 cas croisés sur les trois cycles, écart inférieur à 1e-9 |
| Protection C | Concordance avec énumération exhaustive de vrais sous-ensembles ; amélioration d’acquisition et de rang sans baisse dans les cas testés |
| Bornes | Maximum 20, plancher 0 ; aucun zéro automatique sans séance calculable |
| Séances | Coefficients, snapshots d’acquisitions, ex æquo, absences, dispenses et insuffisances |
| Trois modalités | Montante, poules complètes et bilan ATP explicitement saisi ; parcours UI vérifiés avant et après publication |
| Sauvegardes | Export JSON v2, restauration contrôlée, fichiers corrompus et relations invalides refusés, lecture v1 |
| Persistance | Rechargement, fermeture complète et relance d’un navigateur avec profil persistant, brouillon conservé |
| Concurrence | Écriture périmée d’un second onglet refusée, sans écrasement silencieux |
| Hors connexion | Réouverture sans réseau, ajout d’élève, évaluation et export local opérationnels, y compris depuis l’adresse publiée |
| Mise à jour PWA | Worker en attente jusqu’à l’action explicite ; données, thème et cache étranger conservés |
| Installation | Manifeste standalone sans erreur et diagnostic d’installabilité Chromium sans erreur sur trois formats |
| Thème | Kit EPS local 1.0.0, sélection persistante, clé applicative isolée, fallback mémoire |
| Responsive | Bureau 1 280 × 720, Pixel 7 émulé, tablette 820 × 1 180 ; pas de débordement horizontal dans les vues testées |
| EPS Suite | Configuration désactivée ; aucun appel externe ou au relais lors des parcours testés |
| Dépendances | `npm audit` : aucune vulnérabilité signalée le 30 novembre 2026 ; aucune dépendance npm à l’exécution |
| Vérification visuelle en ligne | Accueil, acquisitions, rencontres, évaluations et sauvegarde ouverts dans le navigateur Work ; état « Hors connexion prêt » visible |

Les contrôles locaux ont utilisé Node 24.22.3, Playwright 1.65.1 et Chromium 158. L’exécutable Chromium système était incomplet et son téléchargement CDN inaccessible dans cet environnement : le moteur de test local `@sparticuz/chromium` a permis la recette effective. Il reste externe au dépôt. La CI GitHub utilise Node 24 et télécharge le navigateur avec la commande officielle Playwright ; cette installation et l’ensemble des tests ont réussi.

Le résumé structuré est conservé dans `docs/validation/v0.2.1.json`. Les rapports de CI et leurs traces en cas d’échec sont conservés 7 jours ; les tests reproductibles et le présent rapport restent dans Git.

## Portée et limites

Les formats smartphone et tablette sont émulés sous Chromium. Aucune installation sur appareil physique Android, Windows, iPhone ou iPad n’a été réalisée ici. Safari/WebKit n’a pas été exécuté ; l’installation iOS reste à recetter sur appareil. L’installation standard est proposée sur les navigateurs compatibles ; Safari iOS utilise **Partager → Sur l’écran d’accueil**. La version Web reste utilisable sans installation.

Les tests informatiques ne constituent pas une preuve de calibration pédagogique ni une validation complète du cahier des charges V2. Les classes multiples, imports CSV, rôles, corrections historiques, clôtures définitives, exports PDF et classement ATP cumulé restent hors des fonctions du prototype. Les décisions pédagogiques ouvertes, dont les comparateurs ATP insuffisants et les seuils de complétude, ne sont pas arbitrées dans cette mission.

## Maintenance et autonomie

Les sources, le build et la publication ne dépendent d’aucun dossier du poste de l’enseignant. Un clone GitHub, Node.js et les commandes documentées suffisent. Les données de chaque utilisateur restent locales ; leur transfert entre appareils passe par une sauvegarde JSON explicite.

Le workflow valide avant de publier le seul artefact `dist/`, puis vérifie HTTPS, l’empreinte et les parcours de la version en ligne. Les prochaines modifications applicatives sur `main` relanceront cette chaîne. Les caches sont isolés par application et scope ; la mise à jour ne supprime pas les données métier.

L’intégration EPS Suite reste explicitement désactivée. Aucun autre dépôt de la Galaxie EPS n’a été modifié ; les dépôts partenaires ont uniquement été consultés en lecture. Les identités et ressources proposées ne sont pas présentées comme ratifiées par les consommateurs.
