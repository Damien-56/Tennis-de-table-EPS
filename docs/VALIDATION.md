# Validation informatique — v0.2.2, 30 novembre 2026

## Résultat local

La gestion des élèves v0.2.2 a passé **32 tests unitaires et 32 essais navigateur**, sans échec, test ignoré ou nouvelle tentative. Build : `d8f0142f1015c53d`. La publication sur [Tennis de table EPS](https://damien-56.github.io/Tennis-de-table-EPS/) est ensuite contrôlée par le workflow GitHub Actions, qui vérifie l’empreinte et rejoue les 30 essais applicatifs sur l’adresse HTTPS.

Le [rapport historique v0.2.1](validation/v0.2.1.md) conserve les preuves du premier déploiement. Le résumé structuré de cette recette est [v0.2.2.json](validation/v0.2.2.json).

## Contrôles de la gestion des élèves

| Domaine | Résultat local observé |
|---|---|
| Ajout d’une liste | Aperçu avant ajout, choix des lignes, UUID indépendants, enregistrement atomique |
| Noms | Accents, noms composés, normalisation Unicode, espaces et sauts de ligne contrôlés |
| Répétitions | 24 lignes fictives dont une répétition proposent 23 ajouts ; homonyme volontaire possible |
| Groupe existant | Noms actifs et retirés signalés ; aucune fusion d’identités ou d’acquisitions |
| Aperçu périmé | Saisie modifiée invalidée ; changement de groupe bloquant avant nouvel aperçu |
| Suppression | Confirmation, retrait du groupe actif, rechargement hors connexion conservé |
| Restauration d’un élève | Même identifiant, acquisitions et séances conservées |
| Évaluations | Résultats des anciens participants inchangés après retrait d’un adversaire |
| Brouillon | Retrait d’un participant bloqué ; nouveaux brouillons limités aux élèves actifs |
| Sauvegardes | Export/restauration avec élèves retirés, historiques et brouillon ; lecture v1/v2 |
| Mise à jour PWA | Contenu actualisé malgré un ancien cache HTTP encore frais ; élèves actifs et retirés, thème et cache étranger conservés après remplacement explicite du worker |
| Non-régression | Moteur V4, protection C, trois modalités, persistance, thème et installabilité Chromium |

Les essais applicatifs passent sur bureau 1 280 × 720, smartphone Pixel 7 émulé et tablette 820 × 1 180. Les deux essais de cycle de vie, fermeture complète du navigateur et mise à jour du service worker, passent sur bureau. L’import, le retrait et la restauration ont été exercés sans réseau. Les fixtures publiées sont fictives et aucun nom réel d’élève n’est présent dans les sources ou les rapports.

Environnement local : Node 24, Playwright 1.65.1, Chromium 158 avec exécutable local externe au dépôt. Le téléchargement Chromium CDN est inaccessible dans cet environnement ; GitHub Actions installe le navigateur officiel avec Playwright avant ses propres tests.

Le contrôle d’une installation existante a révélé qu’un précache standard pouvait réutiliser les anciens fichiers du cache HTTP après le téléchargement d’un nouveau worker. Le test reproduit d’abord cet échec avec un cache d’une heure, puis réussit avec le rechargement explicite des ressources. Ce scénario complète les tests sur un contexte neuf.

## Portée

Cette recette informatique couvre des navigateurs Chromium et des formats mobiles émulés. L’installation sur appareil physique et Safari/iOS restent à recetter. La suppression proposée est un retrait réversible : les données nominatives et les anciennes rencontres restent locales et sont incluses dans les sauvegardes. La mise à jour ne purge pas les données.

Le moteur pédagogique et le catalogue V4 sont inchangés. Les classes multiples, l’import de fichiers CSV, les clôtures définitives, les rôles, les corrections historiques et les exports PDF restent hors des fonctions actuelles. EPS Suite reste désactivée ; aucun autre dépôt n’est modifié.
