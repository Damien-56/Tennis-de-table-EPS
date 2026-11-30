# Provenance et intégrité

## Source reprise

Archive `TT-PWA-v02.zip`, 11 633 octets, version du 30 novembre 2026. SHA-256 :

```text
19b94fbe21c9e02d046272ce461e09d6e92db4ecf87816fe5e74260985b1519b
```

Les 9 fichiers sont importés à l’identique dans le commit GitHub `339b15633358e5a5708b397ed9f46e641e98a342` et le tag `v0.2.0-source` : `manifest.webmanifest`, `engine.js`, `meetings.js`, `icon.svg`, `app.js`, `catalog.json`, `.nojekyll`, `sw.js`, `index.html`. Les corrections de publication sont distinctes de cet import. L’arbre Git original est `222c88a4ecfe9a1566a73484a67a75b5f83f9357`.

`catalog.json` est identique, octet pour octet, au fichier courant `TT_referentiel_V4.json` lu dans le projet. SHA-256 commun :

```text
ebf804506f8bb0124f9c6f427f4952fc6a82cc0e9e9f72e06ca2d88575005b62
```

60 IDs TT-01 à TT-60, total 100 points. Ordre des familles CT/SE/RE/RG/PL/MO/AD/EF/TA : 4/16/12/16/14/10/12/8/8 points. Aucun critère, point ou barème n’est modifié.

Le test Python historique est conservé sans changement dans `tests/reference/test_moteur_TT_v20.py`, SHA-256 `e001beaeb35da086c4bec5a648503b74f1500e3abf7d10e9d23f56cb4202dbaa`. Les 18 fixtures croisées utilisent ses fonctions, les points du vrai catalogue et des sous-ensembles réellement acquis. Le test historique autonome d’un point abstrait supplémentaire n’est pas utilisé comme définition pédagogique.

## Références actuelles Galaxie EPS

Lecture des sources distantes le 30 novembre 2026, sans modification :

| Référence | Empreinte de blob Git consultée |
|---|---|
| Tableau-de-bord-EPS `public/theme/eps-theme-boot.js` | `604ad92a8a6b55c0beddf07955610f6787d77421` |
| Tableau-de-bord-EPS `public/theme/eps-theme.css` | `e3e13728de0bdd84d5d90818e9cca770e6d5d46a` |
| Tableau-de-bord-EPS `public/theme/tokens.json` | `45b3abe6ce5c2f8730ee819d7fc6d49df05ed5b1` |
| Tableau-de-bord-EPS `docs/interop-galaxie-eps.md` | `5daac4edf35efae02bc6d4d0acdbbf2188397d37` |
| Tableau-de-bord-EPS `src/services/interopRelay.ts` | `4a2d67d32987c1037ca15105422a621d7333a69c` |
| Tournois-EPS `docs/integration/CONTRAT-INTEROPERABILITE-EPS.md` | `8cff4f97cc525019739a420cd21410fa21fda9e5` |

Les trois assets de thème sont copiés localement. L’icône SVG de TT-PWA-v02 est conservée intacte ; les PNG en sont des rasterisations, avec une version maskable centrée dans la zone de sécurité.

La documentation conserve les limites du prototype et ne transforme pas le cahier des charges complet en liste de fonctions déjà livrées.
