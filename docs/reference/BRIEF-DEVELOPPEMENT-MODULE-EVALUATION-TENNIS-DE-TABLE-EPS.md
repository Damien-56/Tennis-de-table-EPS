# Brief de développement — module d’évaluation en tennis de table pour EPS Suite

> **Instructions prêtes à coller dans une conversation de développement.**
>
> Ce brief décrit le contexte déjà construit dans `Communication EPS`, les règles à respecter et le résultat attendu. Les éléments marqués **À confirmer** ne doivent pas être inventés pendant le développement.

## 1. Mission

Développer un module d’évaluation en tennis de table intégré à **EPS Suite**.

Le module doit permettre à un enseignant de :

- préparer une séance d’évaluation en tennis de table ;
- récupérer ou sélectionner une classe, un groupe et des élèves ;
- confirmer les identités élèves ;
- saisir des critères, niveaux, scores, observations ou résultats selon le modèle métier retenu ;
- travailler hors ligne dans le gymnase ;
- publier les données validées vers le Tableau de bord EPS par les mécanismes de communication d’EPS Suite ;
- retrouver et corriger les évaluations sans doublon ni perte de provenance.

Le module doit rester propriétaire de son modèle métier détaillé. Le Tableau de bord EPS reçoit les événements interopérables et construit les projections élève/classe.

## 2. Décision d’architecture à respecter

La communication ne doit pas être conçue comme une liaison directe entre l’application d’évaluation et chacune des autres applications.

La communication passe par **EPS Suite**, qui fournit ou embarque le cadre commun :

- catalogue et activation des modules ;
- relais local entre modules et appareils ;
- journal d’événements ;
- routage ;
- outbox et inbox ;
- curseurs de reprise ;
- déduplication ;
- synchronisation locale ;
- export/import JSON comme solution de secours.

Le module tennis de table utilise ces services. Il ne lit jamais directement la base de Gestion SNS, du Tableau de bord EPS, de Tournois EPS ou d’une autre application.

## 3. Contexte technique existant à réutiliser

Le projet local `Communication EPS` contient déjà :

- le contrat versionné `eps.interop-envelope` v1 ;
- les identifiants stables `studentId`, `classId`, `groupId`, `sessionId`, `activityId`, `eventId` et `resultId` ;
- le catalogue `schemas/resources.v1.json` ;
- le registre `registry/applications.json` ;
- la matrice de routage `registry/routing.json` ;
- la validation et la migration des enveloppes dans `src/interop` ;
- le journal d’événements et les règles de révision dans `src/interop/journal.ts` ;
- la synchronisation locale IndexedDB/BroadcastChannel dans `src/interop/local-sync.ts` ;
- le relais local et son client HTTP dans `src/interop/relay.ts`, `src/interop/relay-client.ts` et `tools/relay-server.mjs` ;
- les transports et échanges locaux dans `src/interop/transports.ts` ;
- les adaptateurs existants dans `src/adapters` ;
- des tests unitaires, contractuels et navigateur ;
- le support de distribution et de relais dans `EPS-Suite-Android` et `pwa-android-wrappers`.

Lire en priorité avant toute modification :

1. `README.md`
2. `docs/01-architecture-cible.md`
3. `docs/02-regles-de-contrat-v1.md`
4. `docs/05-schemas-ressources-v1.md`
5. `docs/07-synchronisation-locale.md`
6. `docs/27-phase3-ressources-metier-manquantes.md`
7. `docs/29-objectif-fonctionnel-et-transport-transparent.md`
8. `docs/30-processus-passage-fonctionnement-attendu.md`
9. `docs/32-deploiement-pwa-et-relais.md`

## 4. Position du nouveau module

Identifiant proposé, à confirmer avant inscription dans le registre :

```text
evaluation-tennis-table-eps
```

Le module est un producteur spécialisé d’évaluations en tennis de table et un consommateur de données communes.

### Il peut consommer

- `student-class-roster`, avec lecture legacy de `sns-roster` ;
- `eps-context` ;
- `attendance` ;
- les événements utiles déjà reçus par EPS Suite, uniquement si le besoin métier est confirmé.

### Il peut publier

- `attendance`, une enveloppe par élève ;
- une ressource de séance spécialisée ;
- une ressource d’évaluation spécialisée ;
- éventuellement une ressource de match, uniquement si le modèle métier le justifie.

### Il ne doit pas publier par défaut

- `individual-result` simplement parce que le tennis de table est un sport individuel ;
- une note calculée automatiquement à partir d’un match si cette règle n’est pas définie ;
- une participation déduite du lancement d’une séance ;
- une identité élève rapprochée par nom seul.

Le module d’évaluation ne doit pas être confondu avec l’application `tournois-sport-individuel`, qui reste propriétaire de ses tournois, matchs et classements.

## 5. Ressources métier à concevoir

Les noms ci-dessous sont des propositions. Ne les ajouter au registre qu’après avoir défini et persisté leur payload réel.

### 5.1 Séance

Proposition : `table-tennis-session`

Identité minimale :

- `sessionId` ;
- `activityId` ;
- éventuellement `classId`, `groupId` et `establishmentId`.

La séance doit pouvoir conserver :

- titre, date et statut ;
- groupe ou classe ;
- participants confirmés ;
- situations, ateliers ou matchs si ces éléments existent réellement dans le modèle ;
- version du référentiel de critères utilisé ;
- état brouillon, validé, publié ou archivé.

### 5.2 Évaluation élève

Proposition : `table-tennis-assessment`

Identité minimale recommandée :

```text
assessment:<sessionId>:<studentId>:<assessmentId>
```

Le payload doit pouvoir conserver, selon le modèle métier final :

- `assessmentId` ou `resultId` ;
- `sessionId` ;
- `studentId` ;
- éventuellement `classId` et `groupId` ;
- critères évalués ;
- niveaux, scores ou appréciations ;
- observations et preuves saisies ;
- statut provisoire ou validé ;
- référence du barème ou de la grille ;
- `changedAt` ;
- informations nécessaires à la correction et à la projection.

### 5.3 Match

Une ressource `table-tennis-match` est optionnelle.

Elle ne doit être créée que si l’application doit réellement gérer des matchs, des adversaires, des sets ou des scores. Si le match ne sert que de support à l’observation pédagogique, il peut rester un objet interne ou être inclus dans la séance/évaluation sans devenir une ressource interopérable autonome.

## 6. Enveloppe obligatoire

Toute publication doit utiliser l’enveloppe commune et être acceptée par le validateur de `Communication EPS`.

Exemple indicatif :

```json
{
  "schema": "eps.interop-envelope",
  "version": 1,
  "eventId": "evt-...",
  "type": "event",
  "source": {
    "app": "evaluation-tennis-table-eps",
    "version": "0.1.0"
  },
  "sourceApp": "evaluation-tennis-table-eps",
  "resource": "table-tennis-assessment",
  "action": "upsert",
  "entityId": "assessment:<sessionId>:<studentId>:<assessmentId>",
  "revision": 1,
  "schemaVersion": "1.0",
  "createdAt": "2026-12-01T10:00:00Z",
  "payload": {
    "sessionId": "...",
    "studentId": "...",
    "criteria": []
  }
}
```

Règles :

- `eventId` est unique pour chaque événement ;
- `entityId` identifie la donnée métier, pas seulement l’événement ;
- `revision` est monotone pour l’entité ;
- `schemaVersion` versionne la ressource, pas le protocole majeur ;
- les champs inconnus doivent rester tolérés lorsqu’ils sont sans rupture ;
- une correction publie une nouvelle révision ;
- une suppression ou désactivation utilise une tombstone versionnée ;
- le payload détaillé reste conservé dans le module producteur.

## 7. Cycle utilisateur attendu

Implémenter ce parcours sans dépendance obligatoire au réseau ou au Tableau de bord :

1. EPS Suite ouvre ou active le module tennis de table.
2. Le module vérifie l’état du relais, sans bloquer l’ouverture s’il est indisponible.
3. Le module récupère une classe, un groupe ou une séance depuis `student-class-roster` et `eps-context`, ou permet une création locale.
4. L’enseignant confirme les correspondances élèves ; les cas ambigus restent à traiter explicitement.
5. L’enseignant crée ou reprend une séance.
6. L’enseignant saisit les présences, absences, dispenses ou inaptitudes.
7. L’enseignant saisit les évaluations hors ligne.
8. La validation locale place les événements dans l’outbox.
9. EPS Suite et son relais distribuent les événements selon la matrice de routage.
10. Le Tableau de bord conserve l’événement complet et produit les projections élève/classe.
11. Une correction augmente la révision et recalcule la projection sans double comptage.
12. Une fermeture/réouverture rejoue uniquement les événements manquants.
13. Si le relais est absent, l’export/import JSON reste possible.

## 8. Règles d’identité, révision et conflit

Ne jamais utiliser le nom de l’élève comme identifiant transversal.

Pour une même entité :

- événement déjà reçu avec le même `(sourceApp, eventId)` : doublon idempotent ;
- révision inférieure : `stale`, sans écrasement ;
- révision supérieure : application et historisation ;
- saut de révision : `gap`, sans blocage définitif ;
- même révision avec contenu différent : `conflict`, résolution explicite ;
- désactivation : tombstone `active: false`, `deletedAt` si nécessaire ;
- absence, dispense ou inaptitude : présence versionnée, jamais suppression de l’élève.

La date `changedAt` sert à l’affichage et à l’audit. Elle ne suffit pas à arbitrer deux modifications concurrentes.

## 9. Intégration dans EPS Suite

Le module doit être livré comme un module de la suite EPS, en réutilisant les mécanismes existants de distribution et de relais.

À vérifier dans le dépôt cible :

- catalogue des modules ;
- activation et lancement du module ;
- origine web ou chemin d’assets ;
- partage du journal local lorsque les modules sont sur la même origine ;
- connexion au relais local pour les origines ou appareils différents ;
- état de connexion visible dans l’interface ;
- outbox locale lorsque le relais est indisponible ;
- export/import de paquet interopérable ;
- parité PWA, Android et desktop si ces cibles sont prévues.

Ne pas créer un second relais ou un second protocole spécifique au tennis de table.

## 10. Interface minimum à prévoir

Prévoir au minimum :

- accueil et liste des séances ;
- création/reprise d’une séance ;
- participants et correspondances d’identité ;
- présence et statuts ;
- saisie d’évaluation rapide sur appareil mobile ;
- validation/publication ;
- historique des corrections et révisions ;
- état de synchronisation EPS Suite ;
- outbox/inbox ou équivalent de diagnostic ;
- export/import JSON de secours.

L’interface doit rendre visibles les états utiles : brouillon, validé, en attente, publié, erreur, conflit et hors ligne.

## 11. Ordre de développement recommandé

### Lot A — inspection et cadrage

- inspecter le dépôt de la suite EPS et les conventions de module existantes ;
- inspecter `Communication EPS` et ses tests ;
- identifier les points d’intégration réels ;
- confirmer l’identifiant du module et le périmètre de l’évaluation ;
- ne pas commencer par modifier le registre ou le protocole sans modèle métier validé.

### Lot B — modèle métier local

- créer les modèles séance, participant, grille, évaluation, observation, révision et outbox ;
- prévoir stockage hors ligne et migrations locales ;
- écrire des fixtures fidèles à un parcours réel ;
- séparer clairement match, observation et évaluation si les trois notions existent.

### Lot C — interopérabilité

- créer l’adaptateur EPS ;
- consommer le roster fédéré ;
- publier `attendance` par élève ;
- publier les ressources spécifiques validées ;
- brancher le client EPS Suite/relais ;
- gérer reprise, déduplication, conflits, gaps et export/import.

### Lot D — Tableau de bord

- enregistrer l’événement complet ;
- demander ou conserver les correspondances explicites ;
- projeter l’évaluation dans la fiche élève et la fiche classe ;
- afficher source, date, version et statut ;
- ne pas calculer une information absente du payload ou du référentiel.

### Lot E — validation

- tests unitaires métier ;
- tests contractuels avec le validateur central ;
- test navigateur ou multi-client avec relais ;
- test hors ligne et reprise par curseur ;
- test de doublon, ancienneté, conflit, gap et tombstone ;
- test réel depuis l’interface productrice vers le Tableau de bord ;
- build et validation des cibles EPS Suite prévues.

## 12. Critères d’acceptation

Le développement est considéré comme prêt lorsque :

- le module s’ouvre et fonctionne sans le Tableau de bord ;
- la communication passe par EPS Suite et ses services communs ;
- aucun accès direct à une base d’une autre application n’est utilisé ;
- une classe ou un groupe peut être reçu avec des identifiants stables ;
- aucune correspondance automatique par nom seul n’est effectuée ;
- une séance et une évaluation peuvent être saisies hors ligne ;
- une présence est publiée avec `studentId`, `classId`, `sessionId`, `status` et `changedAt` ;
- les évaluations détaillées restent dans le module et sont routées vers le Tableau de bord ;
- les événements sont dédupliqués et rejouables ;
- une correction n’écrase pas silencieusement une modification concurrente ;
- une désactivation ne recrée pas l’élève lors d’un rejeu ;
- le Tableau de bord affiche une projection seulement après confirmation d’identité ;
- le mode relais et le mode export/import produisent des résultats cohérents ;
- les tests utilisent des données issues du modèle réel du module ;
- les ressources ajoutées au registre correspondent à des données effectivement persistées.

## 13. Décisions à obtenir avant de figer le contrat

Ne pas inventer ces réponses. Les signaler clairement si elles ne sont pas fournies :

1. L’évaluation est-elle formative, certificative, basée sur les compétences, basée sur les matchs, ou multi-mode ?
2. Quels sont les critères et les niveaux attendus ?
3. La granularité est-elle une évaluation globale par élève, une évaluation par critère, par situation, par match ou par tentative ?
4. Le résultat de match doit-il être interopérable séparément ou rester un support interne de l’évaluation ?
5. Le module doit-il seulement consommer le roster ou peut-il également contribuer au référentiel élèves/classes ?
6. Quelles projections sont attendues dans la fiche élève et la fiche classe ?
7. Quelles cibles EPS Suite sont prioritaires : PWA, Android, desktop ?
8. Quelle résolution explicite appliquer à deux corrections concurrentes ?

## 14. Consigne de démarrage pour l’agent de développement

Commencer par :

1. inspecter le dépôt cible et identifier la structure de la suite EPS ;
2. vérifier les services de communication déjà disponibles ;
3. comparer les conventions du module avec les adaptateurs de `Communication EPS` ;
4. produire un état des lieux court : réutilisable, manquant, incompatible ;
5. proposer le modèle métier et les ressources sans les enregistrer définitivement ;
6. demander ou isoler les décisions métier manquantes ;
7. seulement ensuite implémenter par lots testables.

Ne pas :

- fusionner les bases des applications ;
- créer une communication directe application-à-application ;
- choisir un barème non fourni ;
- fabriquer des élèves, classes, présences ou évaluations à partir de noms ou d’indices ;
- déclarer une ressource opérationnelle sans fixture et test issus du modèle réel ;
- remplacer le relais ou le contrat de communication d’EPS Suite par une solution locale au module.

