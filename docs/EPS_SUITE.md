# Intégration EPS Suite · lot 0.2.4

Le [cadrage V4](reference/TT_INTEGRATION_EPS_SUITE_V4.md) prévaut sur la V3 et le brief conservés dans le même dossier. Identité confirmée : Tennis de table EPS, `tennis-de-table-eps`. Les échanges restent désactivés.

## Audit du 1 décembre 2026

| Projet et source inspectée | Comportement observé | Conséquence |
|---|---|---|
| TT 0.2.3, model.js, meetings.js, storage.js, app.js | Un brouillon unique dans IndexedDB, identifiant de séance créé à la finalisation. Matchs détaillés ou bilans ATP, tables et position facultative. Notes calculées depuis les séances et instantanés d’acquisitions. | Le lot 0.2.4 donne un identifiant local durable dès la préparation. Les séances historiques gardent le leur. |
| Communication EPS, schemas/resources.v1.json et registry/{applications,routing}.json | Tournois est seul éditeur de individual-tournament et individual-result. Distribution au Tableau de bord. Le registre ne contient pas TT. | Étendre les droits et le routage uniquement pour le tennis de table. |
| Communication EPS, src/interop/journal.ts | État indexé par ressource et entityId, rejeu par source et eventId. baseRevision facultative. Un saut peut être marqué gap et appliqué. | Définir la politique obligatoire de base et de rattrapage pour les écritures partagées avant toute projection. |
| Tournois-EPS, src/integration/epsInterop.ts et relay.ts | Une compétition exige eventId, activityId, players et matches. Un résultat exige resultId, eventId, studentId et un score numérique. Le lecteur du relais applique les rosters. | Ajouter la consommation sportive et distinguer un score absent, un résumé et un détail. |

## Transmission à Communication EPS

1. Inscrire TT et conserver le propriétaire pédagogique TT. Réutiliser les ressources sportives avec un profil tennis de table versionné. Autoriser les deux éditeurs et les deux destinataires sous filtre d’activité. Maintenir les routes des autres activités.
2. Distinguer l’ID immuable de compétition et de match, l’ID de résultat, l’ID unique d’opération et la révision commune de base. Confirmer les IDs élèves/classe/groupe, le cycle et la séance. Ne jamais associer par nom. Conserver créateur, auteur, règles, couverture des détails et provenance.
3. Définir la transaction entre écriture métier et outbox, accusés, rejeu, branches concurrentes et résolution explicite, rattrapage par curseur, tombstones, fermeture et import JSON de secours. La réception seule ne produit aucun événement sortant. Garder les deux contenus en conflit.
4. Ratifier attendance par élève, table-tennis-session et table-tennis-assessment, identité du bilan de cycle, références des contributions, correction versionnée d’un bilan clos. Le Tableau de bord projette une compétition et une évaluation distinctes après confirmation d’identité.

## Transmission à Tournois EPS individuel

1. Publier et consommer par EPS Suite créations, brouillons, corrections, clôtures et suppressions. Conserver les IDs reçus et la correspondance avec les IDs historiques. Générer un eventId d’enveloppe par opération. Les constructeurs existants peuvent reprendre par défaut l’eventId sportif.
2. ATP : convenir d’une fixture V1.9 avec historique interséances, activité, bonus, arbitrages, paramètres E/B/q, compteurs, adversaires et rangs. Accepter le bilan seul. Poules : transporter composition, ordre, phases, matchs, scores et départages. Montante : tables initiales/finales, position facultative, rotations et scores effectivement saisis. Conserver les détails à travers une édition partielle.
3. Éditer une rencontre existante par son ID. Éviter la double contribution dans les statistiques et l’évaluation. Confirmer avec Communication EPS la distinction entre score, rang et nombre de matchs.

## Poursuite côté Tennis de table EPS

Après ratification, ajouter mapping confirmé des identités, séances/classes/groupes et instances de cycles, versions sportives et pédagogiques distinctes, correction explicite et projection unique par rencontre. Intégrer le client officiel, la file transactionnelle et les diagnostics. Un présent avec bilan insuffisant reste présent. Les acquisitions V4, H4 et C demeurent du ressort de TT.

## Recette commune avant activation

| Parcours sur les deux applications | Résultat requis |
|---|---|
| Créer ATP dans Tournois, compléter dans TT, corriger dans Tournois | Mêmes IDs, rangs et scores, une contribution. Aucun match inventé depuis un résumé. |
| Initier poules et montante dans TT, enrichir dans Tournois, rouvrir dans TT | Même composition, phases et rotations conservées, positions facultatives. |
| Modifier simultanément, rejouer, recevoir une ancienne révision, un saut puis une suppression | Conservation des branches, résolution explicite, rattrapage, absence de résurrection et de boucle. |
| Travailler hors ligne puis reprendre par relais ou JSON | Même état final et même provenance sur deux clients, même projection du Tableau de bord. |
| Corriger une rencontre contribuant à un cycle clos | Nouvelle révision traçable, bilan antérieur consultable. |

Exécuter avec le validateur et le relais centraux, deux clients, puis les appareils cibles. Le lot local ne constitue pas cette recette.
