# Validation informatique — v0.2.3, 30 novembre 2026

## Résultat local

Version 0.2.3 : **34 tests unitaires et 41 essais navigateur réussis**, sans échec, test ignoré ou nouvelle tentative. Build `d408294e277fe73c`. Le workflow GitHub Actions doit ensuite vérifier l’identité de la publication HTTPS et y rejouer les 39 essais applicatifs.

Les rapports [v0.2.1](validation/v0.2.1.md) et [v0.2.2](validation/v0.2.2.md) conservent les validations des versions précédentes. Le résumé structuré courant est [v0.2.3.json](validation/v0.2.3.json).

## Enregistrement des rencontres

Le parcours avec écritures ralenties reproduisait l’échec : saisies successives, dernier champ encore actif, puis clic direct sur Enregistrer la séance. La finalisation ne passait pas. Après correction, ce même parcours enregistre exactement une séance avec les bonnes tables, positions et rangs, puis la retrouve hors connexion.

Les contrôles vérifient aussi la persistance d’une valeur sans quitter son champ, la reprise après rechargement, le signalement local des champs manquants et la position finale limitée à 1 ou 2. Une saisie incomplète conserve le brouillon et son statut de sauvegarde ; elle ne déclenche plus un message de panne de stockage. La position finale est facultative : un parcours complet enregistre la séance avec toutes les positions vides et vérifie les ex æquo par table. Les cas partiellement renseignés et les anciennes données sans position sont aussi vérifiés. L’explication est affichée dans le formulaire.

## Non-régression

| Domaine | Résultat local |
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
