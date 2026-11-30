# Architecture technique

## Composants

| Fichier | Responsabilité |
|---|---|
| `engine.js` | Calcul pur, cibles des trois cycles, protection C exacte et agrégation pondérée |
| `catalog.json` | Référentiel V4 intact |
| `model.js` | Validation du snapshot et des sauvegardes, migrations v1/v2 |
| `storage.js` | Transactions IndexedDB, révision optimiste pour éviter les écrasements entre onglets |
| `meetings.js` | Saisie et finalisation des trois modalités ; snapshots des acquisitions |
| `app.js` | Navigation, interface et opérations métier persistées avant confirmation |
| `pwa.js`, `sw.js` | Installation, précache et mise à jour explicite |
| `theme/` | Copie locale du kit `eps.theme 1.0.0` |
| `integration/eps-suite.json` | Identité proposée et indicateurs d’intégration tous désactivés |

## Données et migrations

Base IndexedDB : `tennis-de-table-eps`, version physique 1, magasin `app`, clé `state`. Enregistrement : `{schemaVersion:2, revision, savedAt, data}`. Le snapshot contient `students`, `events`, `sessions`, `cycle` et `draft`.

Chaque mutation valide une copie, compare la révision dans la transaction, écrit, puis actualise l’interface. Une erreur de stockage ou un onglet périmé est signalé ; aucun succès fictif n’est affiché. Un snapshot illisible ne provoque pas le remplacement par un groupe vide.

La clé historique `tt-eps.test.v1` est importée seulement si la nouvelle base est vide. Ses octets restent intacts. Les sauvegardes JSON v1 sont acceptées, la v2 porte l’identité applicative, les versions, la date et l’identifiant d’export. Les relations, types, doublons, acquisitions, rangs et coefficients sont contrôlés avant la transaction de remplacement. La restauration est un remplacement confirmé, sans fusion implicite.

Le nom n’est jamais une clé de rapprochement. Une acquisition ne compte qu’une fois. Les acquisitions de séance sont figées à la préparation du brouillon ; les acquisitions finales sont prises dans l’historique courant. Une séance absente, dispensée, insuffisante ou sans adversaire de rang différent ne reçoit pas de zéro automatique.

Depuis la v0.2.2, `students[].active` est un booléen facultatif : absent ou `true` signifie actif, `false` signifie retiré. Cette extension conserve le schéma de sauvegarde v2 et accepte les données historiques sans ce champ. Retirer un élève modifie uniquement ce booléen : son identifiant, ses acquisitions et les lignes des anciennes séances restent intacts. Les comparateurs historiques incluent tous les participants valides enregistrés, même retirés ensuite. La restauration réactive le même identifiant. Les listes de choix, les évaluations affichées et les nouveaux brouillons utilisent uniquement les élèves actifs. Un participant d’un brouillon ne peut pas être retiré avant sa finalisation ou son abandon.

L’aperçu d’une liste reste en mémoire avant confirmation. Les noms sont normalisés en NFC, les espaces consécutifs réduits et les lignes vides ignorées. La comparaison sans distinction de casse sert uniquement à décocher les noms répétés ou déjà connus ; chaque ligne cochée reçoit un UUID neuf. Aucun rapprochement d’acquisitions par nom n’est effectué. Les limites sont 200 000 caractères, 1 000 noms par ajout et 200 caractères par nom. Une saisie modifiée invalide l’aperçu. La révision de départ est contrôlée avant l’ajout atomique ; le verrou optimiste IndexedDB protège aussi contre les autres onglets.

Depuis la v0.2.3, les champs du brouillon déclenchent leur sauvegarde dès l’événement `input`. Les snapshots du formulaire sont séquencés ; les modifications reçues pendant une écriture sont regroupées dans le snapshot suivant. Le clic de finalisation relit l’ensemble des contrôles et attend cette file. La navigation et la mise à jour PWA attendent aussi les écritures de brouillon. Chaque écriture conserve le contrôle de révision IndexedDB, y compris face à un autre onglet.

La finalisation verrouille temporairement les contrôles et empêche les doubles clics. Les résultats de montante sont contrôlés avant la transaction définitive ; les erreurs identifient le champ et l’élève dans l’interface locale. Les anciennes données restent intactes et un résultat incomplet ne remplace pas le statut de sauvegarde par une fausse panne de stockage. La position finale est facultative : dès qu’une position manque à une table, tous ses participants valides reçoivent le même rang. Lorsque les positions sont complètes, le classement antérieur est conservé. Le moteur V4 reçoit ces rangs et applique sa politique habituelle d’exclusion des comparateurs ex æquo, sans modifier les anciennes séances.

## Moteur

Les cibles, poids W/A/L, fonctions H, relative et absolue, coefficients et protection C reprennent les sources historiques. La programmation dynamique énumère les sommes atteignables par famille et conserve la diversité maximale par état `(t,c)`. Aucun point fictif n’est ajouté. Le moteur retourne des nombres non arrondis ; l’interface arrondit à deux décimales.

Les comparateurs sont les participants `valid`, de rang sportif différent, comme dans v02. L’alternative incluant les présents ATP insuffisants reste une décision pédagogique ouverte. La complétude affichée est un indicateur provisoire (4 séances / trois modalités), pas une clôture définitive.

## Cache et mises à jour

Le service worker a le scope relatif de l’application. Ses caches sont préfixés par `tennis-de-table-eps:<scope encodé>:` ; seuls ces caches sont nettoyés. Une empreinte du contenu, injectée par le build, renouvelle le cache même à version commerciale inchangée. Le précache est atomique : une ressource manquante fait échouer l’installation de ce worker.

Un worker actualisé attend l’action **Mettre à jour**. IndexedDB et les caches étrangers ne sont jamais supprimés par la mise à jour. Aucun asset distant, police externe, relais ou compte cloud n’est requis. La CSP autorise les ressources de l’application et interdit les scripts inline et les connexions externes.

Le précache utilise des requêtes `cache: 'reload'` : un nouveau worker reçoit les fichiers actuels depuis le réseau même si ceux de la version précédente sont encore frais dans le cache HTTP du navigateur. Le test de cycle de vie sert les fichiers avec `max-age=3600`, modifie le contenu HTML, puis contrôle que le contenu actualisé est visible après la mise à jour explicite, avec les données et le cache étranger conservés.

## Protection des données

Les sauvegardes JSON contiennent les données du groupe en clair. Les conserver dans un emplacement maîtrisé. Le navigateur peut évincer son stockage : la demande de persistance améliore sa conservation sans remplacer une sauvegarde externe. Aucun verrou local ou thème n’est présenté comme une authentification forte.

La sauvegarde pédagogique, les éventuels futurs échanges EPS et les fichiers sources GitHub constituent des formats séparés. Aucun nom d’élève réel ne doit être publié dans le dépôt ou sur Pages.
