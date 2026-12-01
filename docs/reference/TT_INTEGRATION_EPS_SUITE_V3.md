# Tennis de table EPS — Addendum V3 : intégration EPS Suite

Date : 1 décembre 2026. Base inspectée : Damien-56/Tennis-de-table-EPS, main, version déclarée 0.2.3. Ce document complète le cahier V2, sans remplacer le référentiel V4 ni le moteur H4/C.

## Sources et limites
- Brief BRIEF-DEVELOPPEMENT-MODULE-EVALUATION-TENNIS-DE-TABLE-EPS.md, sections 1–14, référence centrale fournie.
- Dépôt cible : docs/EPS_SUITE.md, integration/eps-suite.json, model.js, storage.js, AGENTS.md, arborescence main.
- Communication EPS : dépôt non retrouvé via le connecteur. Les fichiers centraux listés au §3 du brief restent à lire avant activation. Aucun contrat central ni test de bout en bout n'est déclaré validé.

## Invariants
Conserver la PWA publiée, les sauvegardes, les 60 acquisitions / 100 points, les trois cycles, H4 et C, les trois modalités cumulées. Aucun accès aux bases partenaires, aucun second relais. Données nominatives locales, jamais dans GitHub. Transport EPS Suite facultatif pour le fonctionnement local.

## Écarts et décisions
Identité actuelle de stockage et PWA : tennis-de-table-eps. Identité interop proposée par le brief : evaluation-tennis-table-eps. Ne pas renommer IndexedDB, manifest, scope, clé de thème ou identifiant des sauvegardes. Introduire une identité interop distincte uniquement après ratification du registre. Anciennes propositions tt-* non ratifiées ; préférer table-tennis-session et table-tennis-assessment après validation centrale. Matchs internes par défaut, pas de publication individual-result. Import de résultats Tournois uniquement si besoin confirmé et contrat réel vérifié. Roster bidirectionnel proposé, sous réserve d'adoption centrale. PWA prioritaire, Android/desktop ensuite. Conflits : garder les deux versions, choix explicite et nouvelle révision, proposition à confirmer.

## Modèle métier à compléter
Classes, groupes, inscriptions historiques, cycles identifiés et datés (ne pas confondre numéro de cycle et instance), identités locales et correspondances canoniques confirmées. Séparer présence de validité sportive : un présent insuffisant reste présent. Inaptitude selon mapping central vérifié. Historiser validations et corrections plutôt que supprimer silencieusement. Conserver instantanés d'acquisitions et résultats utilisés pour chaque calcul, versions du référentiel et barème, coefficients, statut provisoire/final. Préserver tous les anciens IDs et données ; migration additive testée sur sauvegardes v1/v2. Ne pas attribuer automatiquement les anciens élèves à une classe fictive canonique.

## Ressources proposées (non enregistrées)
- student-class-roster : réception, contribution à confirmer, désactivation versionnée, aucun rapprochement par nom seul.
- eps-context : réception selon contrat central.
- attendance : une enveloppe par élève, studentId, classId, sessionId, status, changedAt ; mapping exact à vérifier.
- table-tennis-session : sessionId, activityId, classId/groupId si connus, date, participants confirmés, statut, version du référentiel, modalité et résultats nécessaires.
- table-tennis-assessment : assessmentId stable, sessionId, studentId, classId/groupId, critères, capital, note si calculable, composantes, statut, version des règles, changedAt, provenance. Pour bilan de cycle, définir explicitement une identité et une référence de cycle avec le registre ; ne pas inventer une séance fictive. Granularité et schéma exact à ratifier.
- table-tennis-match : non nécessaire en première intégration ; détails des scores, ATP et montante restent dans la PWA.

## Transport et recette
Utiliser le client et validateur de Communication EPS, registre et routage officiels, journal, outbox/inbox, curseurs, déduplication et export/import JSON interop distinct de la sauvegarde métier. Écriture métier et mise en outbox atomiques. Enveloppe eps.interop-envelope v1, eventId unique, entityId stable, revision monotone, source cohérente, schemaVersion de ressource, tombstones. Vérifier target et schemaVersion exacts auprès du validateur central (exemple du brief indicatif). Conserver les gaps en attente selon contrat central, ne pas perdre les événements invalides sans diagnostic. État hors ligne non bloquant. Aucun envoi automatique avant activation explicite et validation des contrats.

## Ordre d'exécution dans la conversation Work
A. Inspecter le projet Communication EPS et les fichiers prioritaires du brief, confirmer identité, ressources, routage et distribution. B. Migrer le modèle local sans perte, ajouter classes/groupes/cycles et révisions, tests de restauration et non-régression. C. Brancher l'adaptateur central, tester roster, contexte, présence et ressources ratifiées. D. Coordonner avec les mainteneurs du Tableau de bord et EPS Suite pour projections et catalogue, sans modifier leurs dépôts sans autorisation. E. Tester doublon, stale, gap, conflit, tombstone, hors ligne, reprise, export/import, identités ambiguës, calcul H4/C inchangé, parcours réel de bout en bout. Exécuter npm ci, npm test, npm run build, tests Playwright selon AGENTS.md ; publier uniquement après réussite. Documenter les résultats et limites.

## État
Cadrage uniquement. Aucun dépôt modifié, aucun relais activé. Compatibilité intégrale non démontrée. Les schémas centraux et les décisions proposées doivent être vérifiés avant publication interopérable.
