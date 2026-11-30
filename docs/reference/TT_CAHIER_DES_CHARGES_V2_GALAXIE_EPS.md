# Tennis de table EPS — cahier des charges V2 — adoption Galaxie EPS

Statut : base de développement, 24 novembre 2026. Sources locales relues : TT_referentiel_V4.json, TT_protocole_P1.md, simulation_TT_V31.py, simulation_TT_V33.py, test_moteur_TT_v20.py, TRANSFERT_TOURNOIS_EPS_ATP_V1.9.md. Les illustrations relèvent d'une autre branche.

## 1. Périmètre et architecture
Application autonome de TTEPS. Proposition technique : PWA responsive, hors ligne, IndexedDB, moteur de calcul pur TypeScript indépendant de l'interface, export/import JSON versionné. Pas de serveur ni de compte cloud imposé au MVP. Aucun dépôt créé ou modifié. Les données nominatives restent locales par défaut. Prévoir suppression/export par élève, sauvegardes protégées, accès enseignant et affichage élève limité à ses données. Ne pas présenter un simple verrou local comme une authentification forte.

## 2. Parcours enseignant
Accueil : classes, cycles actifs, alertes de complétude. Import CSV des élèves avec aperçu et rapprochement par identifiant stable, jamais par nom seul. Création de cycle 1/2/3 indépendante du niveau de classe. Préparation de séance : présents, dispensés, modalité, coefficient, tables et groupes. Validation technique : sélection élève, famille, acquisition, résultat, observateur, historique. Vue compétition : saisie locale ou import Tournois EPS, contrôle des résultats et clôture. Bilan : note provisoire/finale, capital par famille, détail des contributions, alertes et export CSV/PDF à terme. Corrections explicites et journalisées ; réouverture d'une clôture avec nouvelle révision. Navigation tablette et téléphone, boutons accessibles sans recouvrir les commandes système.

## 3. Données
- Student : id stable, nom, prénom ; Enrollment : studentId, classId, année scolaire.
- Cycle : id, classId, ordinal 1..3, dates, ruleVersion, referenceVersion, état, liste des séances.
- AcquisitionDefinition : identifiant TT-01..TT-60, famille, points, niveau, critère, version, filiation, passerelle, assetId facultatif. V4 importé sans réécriture ; 60 acquisitions, 100 points.
- ValidationEvent : id, studentId, acquisitionId, date effective, date de saisie, observateur, résultat, mode individuel/passerelle, version, correctionOf. Une acquisition validée ne rapporte ses points qu'une fois. Les échecs ultérieurs ne l'effacent pas. Une annulation explicite corrige une erreur, pas une régression pédagogique.
- Session : id, cycleId, date, ordre, coefficient figé à clôture, modalité, paramètres, état.
- Attendance : sessionId, studentId, présent/absent/dispensé ; qualité du résultat séparée (valide/insuffisant/non renseigné).
- Match : id, sessionId, joueurs, scores, arbitre, ordre, table/poule, sourceId, révision. ATP : rangs opérationnels avant match, bonus et gains.
- RankingSnapshot : sessionId, rang sportif partagé, rang opérationnel distinct, capital ATP initial/final, compteurs, version ; capital technique de chaque participant à la date de séance.
- GradeRevision : cycleId, studentId, versions, contributions non arrondies, dénominateur, alertes, date de clôture, révision précédente.
- Backup : schemaVersion, exportId, date, données et versions ; import transactionnel, aperçu, détection des doublons et conflits.

## 4. Référentiel et validation
Familles CT SE RE RG PL MO AD EF TA. Niveaux accessibles indépendamment du cycle ; pas de verrou numérique. Passerelles uniquement au début du premier cycle (deux premières séances), exception documentée pour nouvel élève sans historique ; uniquement les dix acquisitions marquées passerelle, démonstration de chaque critère. P1 : distribution non conforme rejouée, faute sur balle conforme comptée, série consécutive remise à zéro, zones matérialisées, adaptation gaucher. Conserver les critères historiques. Les seuils V4 sont expérimentaux. Les fiches graphiques seront liées par identifiant et version ; signaler les divergences de critères, ne pas remplacer silencieusement.

## 5. Moteur de notation
Familles dans l'ordre ci-dessus. Cibles : cycle 1 [4,7,4,10,6,4,3,0,2] ; cycle 2 [4,11,8,13,10,7,7,2,3] ; cycle 3 [4,14,10,15,12,9,10,6,5]. Sommes S=40,65,85. Barèmes W,A,L : (12,3,5), (10,4,6), (8,5,7). W partagé à moitié entre technique finale et continue.

Pour les points acquis f_i, T=sum(f_i), C=sum(min(f_i,g_i)), D=moyenne des min(1,f_i/g_i)^0.7 pour g_i>0. H(w)=min(w,w*min(1,T/S)+0.15*w*D*min(1,2*C/S)).

Pour chaque séance valide : comparer aux participants présents ayant un rang sportif différent. R=proportion de ces adversaires classés derrière l'élève. P(t)=moyenne de 1/(1+10^((T_j-t)/50)). I=(R-P)/(1-P) si R>=P, sinon (R-P)/P. Rel(t)=L*(1+I)/2. Q=clip((moyenne(T_j)-S)/S,-1,1). Abs=A*(R+0.5*Q*R*(1-R)). Si aucun adversaire comparable, résultat non calculable, jamais zéro automatique.

Protection C : max sur tous les sous-ensembles des acquisitions réellement validées à la séance de H(W/2)+Rel(t). Calcul exact par programmation dynamique : pour chaque famille énumérer les sommes de sous-ensembles ; état (t,c), conserver le plus grand d ; combiner les familles. Ne pas simuler une acquisition fictive. La composante de séance vaut ce maximum + Abs. La note finale vaut H(W/2) sur les acquisitions à la clôture + moyenne pondérée des composantes de séance valides. Coefficients par défaut 1 à 2 linéairement sur les séances évaluées prévues (1 si une seule). Les trois modalités se cumulent. Arrondir seulement à l'affichage. Les contributions protégées ne doivent pas être présentées comme une décomposition brute indépendante ; afficher le gain de protection et les résultats bruts.

## 6. Compétitions et complétude
Montante : rang final par table, ex aequo sportifs conservés. Poules hiérarchiques : rang global par ordre des poules puis résultats internes ; règles de départage et promotion à paramétrer et figer avant séance. ATP : classement cumulé, paramètres V1.9 (3/1/1, bonus max 2, écart 5, conservation 50 %, réglables), rang sportif distinct du rang opérationnel. Ne pas appliquer deux fois la conservation. Initialisation du capital et gestion des séries par sport à arbitrer avant migration ; pas de classement alphabétique pour la note. Importer les résultats réels plutôt que les hypothèses de simulation.

Proposition provisoire : au moins 4 séances valides sur 8 et au moins une de chaque modalité ; ATP 4 matchs et 3 adversaires distincts. Pour d'autres nombres de séances, seuil à décider. Absent/dispensé neutralisé ; présent insuffisant déclenche alerte et rattrapage, pas de zéro automatique ni clôture silencieuse. Dérogation enseignant motivée et tracée. Les comparateurs présents non valides ATP sont inclus dans V3.3 : politique à confirmer, tester l'alternative. Les notes provisoires restent affichables si dénominateur non nul ; sinon non calculable. Aucune note définitive si complétude insuffisante sans décision explicite.

## 7. Interopérabilité Galaxie EPS (exigence impérative)
Sources GitHub main consultées le 24 novembre 2026 :
- https://github.com/Damien-56/Tableau-de-bord-EPS/blob/main/docs/interop-galaxie-eps.md
- https://github.com/Damien-56/Tournois-EPS/blob/main/docs/integration/CONTRAT-INTEROPERABILITE-EPS.md
- https://github.com/Damien-56/Tournois-EPS/blob/main/docs/integration/PROMPT-ADOPTION-GALAXIE-EPS.md
- https://github.com/Damien-56/AcroEPS-EPS/blob/main/docs/interop/ACRO-CATALOG.md
- Rapports GESTION_*_RAPPORT_GALAXIE_EPS.md des dépôts Tableau-de-bord-EPS et Tournois-EPS.

### Contrat et autonomie
Adopter `eps.interop-envelope`, version 1, type event, eventId, source {app,version}, sourceApp identique à source.app, target {app}, resource, action, entityId, revision positive, schemaVersion, createdAt, payload. Utiliser upsert pour publication synchronisable, export pour export explicite. Identité proposée `tennis-de-table-eps`, activityId proposé `tennis-de-table` : vérifier le registre avant de figer. Aucun accès au stockage interne des autres applications, aucun compte/cloud commercial/publicité/abonnement obligatoire. Adaptateur local indépendant. Fichiers JSON et URL HTTPS explicites avec validation et CORS. Aucun envoi nominatif automatique vers Internet.

### Ressources et responsabilités
- Consommer et éventuellement publier `student-class-roster` selon le contrat commun : studentId, classId, groupId et correspondances persistantes, active:false désactive sans effacer. Aucun rapprochement automatique par nom. Conserver l'historique des inscriptions.
- Consommer `attendance` du Tableau de bord et publier les présences saisies localement selon contrat et autorisation. Préserver absent, dispensed, non-pratiquant (sourceStatus inapte) ; qualité du résultat distincte. Ne pas écraser une présence conflictuelle silencieusement.
- Consommer `individual-tournament` et `individual-result` de `tournois-sport-individuel` (tournois-eps alias legacy en lecture). Vérifier activité, identité, séance, révision et présence ; conserver payload et provenance. Ne pas republier les mêmes résultats comme nouveaux tournois. Les champs ATP V1.9 supplémentaires ne sont pas garantis par le contrat actuel : établir extension optionnelle et fixtures producteur/consommateur. Pas de double décote.
- Proposer des ressources spécifiques `tt-catalog`, `tt-session`, `tt-acquisition`, `tt-evaluation` (noms non ratifiés). Catalogue sans données nominatives, identifiants TT-01..60 et version ; acquisition datée, correction, version ; évaluation avec cycle, note sur 20, état provisoire/final, versions et provenance. Le Tableau de bord doit adopter explicitement ces ressources avant de les projeter. Étudier l'adaptateur historique eps-context pour export de synthèse, sans doublon ni rapprochement ambigu ; ne pas détourner individual-result. Aucun changement des dépôts partenaires dans cette mission.

### Relais et révisions
Relais local optionnel http://127.0.0.1:8766 selon protocole réel src/services/interopRelay.ts du Tableau de bord, à inspecter avant implémentation. Activation explicite, file hors ligne persistante, curseur et révisions persistants, reprise sans doublon ; panne non bloquante. Statuts applied, duplicate, stale, conflict, gap ; révision manquante mise en attente, jamais appliquée avant la précédente. Conserver provenance et payload. Champs inconnus ignorés, version majeure inconnue refusée. V1 évolue par champs optionnels/nouvelles ressources ; rupture = v2, lecture v1, migration explicite, fixtures. Sauvegarde métier distincte des enveloppes.

### Thème et PWA
Adopter kit local eps.theme 1.0.0 (vérifier version actuelle), data-eps-app cohérent avec identité retenue, clé eps.theme.v1.<appId> indépendante, bootstrap synchrone avant CSS, clair/sombre accessible, fallback mémoire, synchronisation storage, tokens et assets locaux. Aucune dépendance runtime à CrossScan ou autre dépôt. Icônes harmonisées Galaxy EPS à partir du kit officiel, identité manifeste propre, chemins relatifs, scope isolé, standalone, caches préfixés propres, mise à jour explicite, version visible, état offline, installation et lien Web de secours. Ne jamais supprimer stockage métier ni caches étrangers. Tests contraste/focus, mobile/bureau clair/sombre, offline, installation et mise à jour avec données conservées. Pas de données personnelles dans Git ou Pages.

### Recette bloquante
Avant développement, récupérer les schémas/fixtures et validateurs actuels des producteurs et consommateurs, le kit graphique et protocole relais. Tests croisés avec fixtures réelles roster, attendance, tournoi et résultat ; validation des ressources TT par le Tableau de bord après adoption explicite. Tester doublons, stale, conflict, gap et reprise, inconnus, version majeure, import incomplet, identités inconnues, changement de classe, absence, inaptitude, relais indisponible, isolation des applications sur même origine, restauration, migration, mise à jour, non-régression H4/C. Rapport par exigence : conforme/testé, partiel ou bloqué. Ne pas déclarer compatibilité intégrale avant tests réels. Aucun changement de barème ni des règles pédagogiques.

## 8. Tests et ordre de réalisation
Lot 0 : adoption des contrats Galaxie EPS, kit thème et fixtures ; vérifier les identités et le relais. Lot 1 : schéma, import V4, moteur pur, fixtures comparées au Python, bornes 0..20, maximum 20, monotonie à adversaires/résultats fixes, ex aequo, aucune séance, capital conservé, absence, coefficient, arrondi. Vérifier les points par famille à partir du JSON, pas d'une seconde liste codée en dur.
Lot 2 : classes, cycles, validations, historique, sauvegarde/restauration, migration et correction. Tests doublons, reprise après fermeture, sauvegarde corrompue, restauration sans perte.
Lot 3 : séances mixtes, saisie/import, classement, calcul et explication, complétude, clôture/réouverture. Tester effectifs impairs, poules petites, absence et retour, ATP reprise sans double décote, import répété, correction historique. Ne pas recopier l'algorithme de rotation simulé comme règle définitive pour effectifs impairs.
Lot 4 : intégration des fiches de l'autre branche, exports, accessibilité, essais tablette/téléphone et hors ligne, pilote terrain. Aucune publication avant validation.

## 9. Limites et décisions ouvertes
V3.3 est synthétique ; pas de preuve d'équité terrain ni de calibration définitive. Les comparaisons de classement ATP utilisent les mêmes matchs mais pas un comportement alternatif des joueurs. La simulation décote aussi les victoires de départage, contrairement aux compteurs réels entiers demandés dans le transfert V1.9 : distinguer ces champs. Le seuil de complétude, la politique des comparateurs non valides, les règles de départage/promotion, le capital ATP initial, les corrections historiques et le format d'échange restent à préciser. PWA locale et TypeScript sont des propositions techniques, pas des exigences utilisateur déjà validées. Aucune illustration créée.
