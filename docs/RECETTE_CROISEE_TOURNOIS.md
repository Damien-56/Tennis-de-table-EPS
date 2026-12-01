# Recette croisée des adaptateurs · 1 décembre 2026

Base TT vérifiée sur GitHub : 14186c158efcdb6c2e0a59d0e7bc9e35b347d677. Adaptateur Tournois lu dans la copie locale communiquée pour codex/table-tennis-recipe-v1. Données de test fictives.

Depuis le projet TT, avec Node 24 :

```powershell
node --experimental-strip-types scripts/recipe-deux-adaptateurs.mjs "../Communication EPS" "../récupération APK - REA/tournois-eps"
```

Pour ATP, poules et montante, Tournois reprend l’ID et la charge sportive de la correction TT. La sérialisation des données reçues ajoute target. Les créations et corrections produites par Tournois portent target.app = tableau-de-bord-eps. Le lecteur central les refuse. Un tournoi sans match ni classement saisi produit des rangs 1 et 2 dans l’ordre des élèves. Les clés des résultats sont les IDs élèves seuls et se répètent dans deux rencontres distinctes. Les mêmes trois constats s’appliquent aux trois formats.

Corriger dans le chantier Tournois le traitement spécifique du profil partagé. Omettre target, préserver l’enveloppe reçue, attribuer un ID durable à chaque résultat dans sa rencontre et conserver exclusivement les résultats connus. Prévoir un test de deux rencontres avec le même élève et des résultats effectivement saisis. Attribuer un UUID neuf à chaque opération locale et conserver cet UUID lors du rejeu. Conserver la compatibilité des autres ressources. Rejouer le banc jusqu’à acceptation du retour par le service central. Aucune activation ni modification des projets partenaires.
