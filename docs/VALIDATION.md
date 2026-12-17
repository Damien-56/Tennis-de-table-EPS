# Validation 0.2.4 · identités de rencontre

Le build `dca376060c19e965` est issu du commit `b9cfc88d38f19a005237d61eca11b0a6517a05e2`. Les 36 tests unitaires et 41 essais navigateur avant publication ont réussi. Les tests navigateur couvrent ordinateur, smartphone et tablette en émulation Chromium, ainsi que l’ouverture hors ligne. [Workflow du build publié](https://github.com/Damien-56/Tennis-de-table-EPS/actions/runs/46703597808).

**Migration et intégrité.** Les tests v1/v2 conservent les séances historiques, les compteurs ATP et les matchs effectivement saisis. Une collision entre brouillon et séance est refusée à la restauration. Le parcours de saisie vérifie l’égalité des ID exportés avant et après finalisation. Le test complémentaire « 0.2.3 IndexedDB draft migrates once » injecte un enregistrement 0.2.3 synthétique, coupe le réseau, rouvre deux fois et finalise. Il contrôle la révision persistée, l’unicité de la séance et les ex æquo.

**Contrats partenaires.** 26 tests du projet Communication EPS ont réussi en lecture seule (contract-fixtures, routing-matrix et interop-library). Un essai en mémoire avec le validateur, le routeur, le journal et le format JSON centraux a donné les résultats suivants.

| Opération sur une compétition synthétique | Résultat observé |
|---|---|
| Enveloppe Tournois puis correction du même entityId par TT | Les deux passent la validation de forme. TT produit l’avertissement « unknown application id ». |
| Routage Tournois vers TT et TT vers Tournois | Refus dans les deux sens, même avec la capacité individual-tournament. |
| Rejeu, même révision avec contenu divergent, ancienne révision | duplicate, conflict et stale, sans écrasement. |
| Révision 4 après 2 avec base 2 | gap signalé **et appliqué**. Le rattrapage doit être convenu avant projection. |
| Suppression puis rejeu d’une ancienne révision | La suppression reste courante. |
| Paquet JSON avec création et correction, sérialisation puis lecture | Paquet accepté par le lecteur central. |

L’essai exerce les composants centraux en mémoire avec des données fictives. La recette entre les deux applications en conditions réelles et les essais sur appareils physiques restent ouverts. [Transmissions aux partenaires](EPS_SUITE.md).

# Validation informatique — v0.2.3, 30 novembre 2026

## Résultat publié et vérifié

Version 0.2.3 : **34 tests unitaires et 41 essais navigateur réussis**, sans échec, test ignoré ou nouvelle tentative. Build `d408294e277fe73c`. Le [workflow 46465335482](https://github.com/Damien-56/Tennis-de-table-EPS/actions/runs/46465335482) a réussi la validation, le déploiement et la vérification de publication. Les **39 essais applicatifs sur HTTPS** ont réussi avec le build attendu.

Application : [Tennis de table EPS](https://damien-56.github.io/Tennis-de-table-EPS/). [Version GitHub v0.2.3](https://github.com/Damien-56/Tennis-de-table-EPS/releases/tag/v0.2.3), commit source `324770e4a4c3797a1219aa640a5f05d8a954c0e3`, arbre `40f551742562dd5e4a52df265128f33666eb6de7`.

Les rapports [v0.2.1](validation/v0.2.1.md) et [v0.2.2](validation/v0.2.2.md) conservent les validations des versions précédentes. Le résumé structuré courant est [v0.2.3.json](validation/v0.2.3.json).

## Enregistrement des rencontres

Le parcours avec écritures ralenties reproduisait l’échec : saisies successives, dernier champ encore actif, puis clic direct sur Enregistrer la séance. La finalisation ne passait pas. Après correction, ce même parcours enregistre exactement une séance avec les bonnes tables, positions et rangs, puis la retrouve hors connexion.

Les contrôles vérifient aussi la persistance d’une valeur sans quitter son champ, la reprise après rechargement, le signalement local des champs manquants et la position finale limitée à 1 ou 2. Une saisie incomplète conserve le brouillon et son statut de sauvegarde ; elle ne déclenche plus un message de panne de stockage. La position finale est facultative : un parcours complet enregistre la séance avec toutes les positions vides et vérifie les ex æquo par table. Les cas partiellement renseignés et les anciennes données sans position sont aussi vérifiés. L’explication est affichée dans le formulaire.

La mise à jour 0.2.2 → 0.2.3 a aussi été appliquée dans le navigateur Work. Le groupe fictif et son brouillon ont été conservés. Une montante-descendante a ensuite été enregistrée avec les quatre positions laissées vides ; l’historique affiche les rangs 1, 1, 3, 3 attendus.

## Non-régression

| Domaine | Résultat local et CI |
|---|---|
| Listes d’élèves | Aperçu, accents et noms composés, répétitions signalées, choix des homonymes, identifiants indépendants |
| Suppression/restauration | Retrait réversible, acquisitions et comparateurs historiques conservés, brouillons protégés |
| Moteur V4 | Catalogue et moteur inchangés ; parité Python, protection C, bornes et coefficients |
| Trois modalités | Montante, matchs de poules et bilan ATP exercés par l’interface |
| Sauvegardes | Export/restauration v2, lecture v1, relations et fichiers invalides refusés |
| Persistance | Écriture pendant la saisie, rechargement, fermeture complète et conflit entre onglets |
| Hors connexion | Saisie, finalisation, historique, listes et export opérationnels |
| Mise à jour PWA | Contenu actualisé malgré le cache HTTP ; données, thème et caches étrangers conservés |
| Galaxie EPS | Kit local, thème persistant, aucun appel EPS Suite ; intégration désactivée |

Les 39 parcours applicatifs sont exécutés sur bureau 1 280 × 720, smartphone Pixel 7 émulé et tablette 820 × 1 180 sous Chromium. Deux essais supplémentaires de cycle de vie sont exécutés sur bureau. Environnement local : Node 24, Playwright 1.65.1, Chromium 158 externe au dépôt. La CI installe Chromium avec Playwright. Les fixtures utilisent uniquement des noms fictifs.

## Limites

La recette mobile est émulée ; aucune installation physique Android/iOS ni recette Safari n’est revendiquée. La suppression d’un élève reste réversible et conserve ses données dans les sauvegardes locales. Les classes multiples, imports de fichiers CSV, clôtures, rôles, corrections historiques, exports PDF et classement ATP cumulé restent hors des fonctions du pilote. Les règles pédagogiques V4 et la protection C sont conservées. Aucun autre dépôt de la Galaxie EPS n’est modifié.

## 0.2.5 — Classements papier

Rencontres → Poules → Classement final uniquement. Choisir la date et le coefficient. Coller une ligne par poule de niveau, la plus forte en premier, joueurs séparés par des virgules dans l’ordre du classement. Un prénom unique ou le nom complet suffit. On peut aussi laisser le champ vide et renseigner poule et place. Vérifier les présences et les éventuels ex æquo avant enregistrement. Le rang général ajoute à la place le nombre de classés des poules précédentes. Aucun score ni bilan de victoires déduit. Le capital est limité aux validations disponibles à la date choisie. Corriger les places depuis l’historique conserve la séance et son capital. Pour des poules parallèles de même niveau, ne pas utiliser cet ordre hiérarchique.
Scénario automatisé avec quatre élèves fictifs, deux poules, reprise du brouillon hors connexion, inversion des deux premières places et contrôle du nombre de séances. Recette sur téléphone réel à effectuer.
