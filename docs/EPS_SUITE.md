# Préparation de l’intégration EPS Suite

**État : préparée, désactivée.** Aucun appel réseau de relais, import partenaire ou émission nominative n’est actif. La configuration statique est `integration/eps-suite.json`.

## Contrats de référence consultés

- [Tableau de bord : contrat commun](https://github.com/Damien-56/Tableau-de-bord-EPS/blob/main/docs/interop-galaxie-eps.md).
- [Tournois : enveloppe canonique](https://github.com/Damien-56/Tournois-EPS/blob/main/docs/integration/CONTRAT-INTEROPERABILITE-EPS.md).
- [Tableau de bord : protocole réel du relais](https://github.com/Damien-56/Tableau-de-bord-EPS/blob/main/src/services/interopRelay.ts).

Consultation le 30 novembre 2026, en lecture seule. Le protocole actuel utilise `/register` et `/events`, un curseur et les révisions. Il n’est pas activé dans cette PWA. La disponibilité d’un relais ne vaut pas consentement à la synchronisation.

## Identité proposée et ressources

`appId: tennis-de-table-eps`, `activityId: tennis-de-table`. Ces identités restent proposées tant qu’un registre et les consommateurs ne les ont pas adoptées explicitement. Les noms `tt-catalog`, `tt-session`, `tt-acquisition` et `tt-evaluation` ne sont pas ratifiés.

| Échange futur | Préparation à conserver |
|---|---|
| `student-class-roster` | IDs persistants, inscriptions historiques, désactivation sans effacement, aucun rapprochement par nom |
| `attendance` | Statut de présence distinct de la qualité du résultat ; conflits explicités |
| `individual-tournament` / `individual-result` | Producteur canonique `tournois-sport-individuel`, activité et provenance conservées, pas de republication du même tournoi |
| `tt-catalog` proposé | 60 acquisitions V4, version et critères, sans donnée nominative |
| `tt-acquisition` proposé | Élève, critère/version, date effective, validation/correction et provenance |
| `tt-evaluation` proposé | Cycle, note sur 20, état provisoire/final, contributions protégées et versions |

L’enveloppe v1 devra porter `schema: eps.interop-envelope`, `version:1`, `type:event`, `eventId`, `source:{app,version}`, `sourceApp` cohérent, `target:{app}`, `resource`, `action`, `entityId`, `revision` positive, `schemaVersion`, `createdAt`, `payload`. `upsert` sert à une publication synchronisable ; `export` à un export explicitement demandé. La sauvegarde métier JSON v2 de cette application n’est pas cette enveloppe.

## Conditions avant activation

Récupérer les schémas et fixtures réellement en vigueur, ratifier identité et ressources auprès des consommateurs, développer un adaptateur local indépendant et tester `applied`, `duplicate`, `stale`, `conflict`, `gap`, les versions majeures inconnues et la reprise persistante. Une panne de relais doit rester non bloquante. La révision manquante doit rester en attente ; aucune lecture du stockage d’une autre application n’est autorisée.

Ne pas promettre la compatibilité intégrale EPS Suite sur la seule présence de ce fichier. L’activation fera l’objet d’une mission distincte et ne justifie aucune modification des dépôts partenaires dans la mission actuelle.
