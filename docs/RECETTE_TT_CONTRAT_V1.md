# Recette Tennis de table EPS · lot 1

Référence centrale du 1 décembre 2026 : `eps.table-tennis-meeting.v1`, enveloppe v1, ressources individual-tournament et individual-result, schemaVersion 2.0. Les fichiers de référence sont dans Communication EPS, docs/33-rencontres-tennis-de-table-v1.md, schemas/table-tennis-meeting.v1.schema.json et fixtures/table-tennis-v1/. Le dossier central fourni ne possède pas de commit. La recette utilise ses sources et jeux directement.

Depuis Tennis de table EPS, avec Node 24 :

```powershell
node --experimental-strip-types scripts/recipe-communication.mjs "../Communication EPS"
```

L’adaptateur de recette lit une rencontre sportive et produit une opération TT corrigeant un rang existant ou un score de match existant. Le journal et la sérialisation proviennent du projet central. Le banc vérifie les trois formats, les scénarios de conflit, révision manquante, suppression, rejeu, la projection individual-result et la conservation du reste de l’instantané. Les entrées sont fictives. Ce lot s’exécute en mémoire et ne change pas la PWA publiée.

La recette suivante doit exercer les transactions IndexedDB (brouillon et outbox, réception et curseur), le rapprochement confirmé des élèves et rencontres, la reprise entre les interfaces des deux applications et la correction traçable des évaluations closes. Le mapping ATP V1.9 demande un export anonymisé représentatif. La suppression terminale est appliquée par le journal de recette ; sa ratification en production reste ouverte.

## Résultats du 1 décembre 2026

Les cinq scénarios du journal et les trois corrections produites par TT réussissent. Les 11 tests centraux spécifiques au tennis de table et les 36 tests unitaires locaux réussissent. Le build PWA conserve son identifiant dca376060c19e965. Les essais entre interfaces et sur appareils restent à réaliser.

Empreintes SHA-256 des fichiers de recette utilisés :

```
table-tennis-meeting.v1.schema.json D3CB220915499EE3FC79D5E0D6248E5CEFDA52E1C6CD745CC4F520923295C99E
atp.json D5159757E37512AC978D4E311CAA2741FA80C7CF100C0B604E91EF4E37F88A7E
montante-descendante.json A8C794889F91E8DFFC349FFE38416EEE3EE6147B402CD0B6C2E6C136E8C67DDB
poules.json FBE435A5FBD546BDC127620A1D1683C98F3CBBC6A30D1B931D5970955ADC3D58
result.json 301D43799C255D61D419AAF1953C81913BB2F1DD8BBB1C2D5F85B80438D7E8C9
```
