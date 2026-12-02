# Corrections de l'audit Atziri (28 novembre 2026)

Base : ta copie locale `E:\claude\atziri-exchange` du 28/11 (plus récente que la 0.8 sur GitHub). Rien n'a été envoyé sur GitHub.

## Ce qui change pour toi

### Chiffres plus honnêtes
- **Prix (Ctrl + D)** : le gros chiffre s'appelle maintenant « Médiane des N moins chères ». Les annonces basses en achat instantané ne sont plus écartées (ce sont de vraies offres). On voit aussi « Moins chère » et « À vendre ≈ ». La fiabilité tient compte des annonces gardées et du nombre de vendeurs (survole-la pour le détail). Si le taux exalté n'est pas encore chargé, c'est écrit, et l'heure du taux est affichée. Le taux se recharge tout seul s'il a plus de 30 min, même page fermée.
- **Ctrl + B** : chaque mod garde sa propre valeur (avant, une rune de résistance au feu donnait sa valeur au mod de résistance au feu). Un mod ne peut plus changer de signe (+40 % qui devenait −40 %). Si une ligne n'est pas comprise, « Comparaison partielle » s'affiche en orange au-dessus des chiffres, et le verdict n'est plus vert.
- **Farm** : un chrono resté ouvert (jeu ou PC fermé en pleine map) est arrêté au relancement, au dernier signe de vie, au lieu de compter la nuit. Le temps d'une map se corrige : clique dessus et tape les minutes. Sous « Temps en map », un profit par heure net. L'investissement est réparti sur toutes les maps de la session. Le nom de la map et les loots ne reviennent plus en arrière pendant que tu tapes.
- **Abysse (lecture des choix)** : si la valeur lue ne rentre dans aucun palier, ou si le mod n'est pas dans la table, le badge affiche « T ? » au lieu d'un faux « T1 » couronné.
- **Craft** : une session terminée garde ses prix, et plus aucune currency n'est armée au lancement.
- **Page Shift + Espace** : elle ne disparaît plus si tu choisis « Aucun » ou une autre couleur de fond.

### Tes données sont protégées
- **Sauvegarde complète** (Atziri réglage > Sauvegarde) : journal de farm, sessions de craft, favoris, historique, thèmes, fiches Setup, méthodes. Avant un import, Atziri télécharge d'abord tes données actuelles dans `atziri-sauvegarde-…-avant-import.json`. Un fichier abîmé n'efface plus tes méthodes.
- Si une donnée enregistrée est illisible, elle est copiée de côté (`….illisible`) au lieu d'être écrasée. Les images des méthodes ne sont plus supprimées après une lecture ratée.
- Si un enregistrement échoue, un bandeau rouge le dit en haut de la page (et « Non enregistré » dans les méthodes, au lieu de « Sauvegardé »).
- **Port 41917 occupé** au lancement : Atziri réessaie 5 secondes, puis te prévient au lieu de démarrer en silence « sans tes données ».

### Sécurité
- Les onglets web (PoEDB, poe.ninja, trade…) n'obtiennent plus micro, caméra, position ni lecture du presse-papiers. Seuls les boutons « copier » et le plein écran fonctionnent. Ils ne peuvent plus ouvrir d'adresse de ton PC ni de ton réseau local.
- **poe.ninja** : Atziri n'envoie plus lui-même « Refresh character » avec ta connexion. Le bouton ↻ ouvre la page de ton perso dans l'onglet poe.ninja : tu cliques « Refresh character » toi-même, puis Atziri relit le perso. L'option « toutes les 15 min » est retirée. La lecture toutes les 5 min ne se fait plus que jeu ouvert.

## Vérifié
- Types (renderer et main) : OK. Construction de l'interface : OK.
- Tests : 551 passés, 2 ignorés (ils l'étaient déjà avant), dont 14 nouveaux sur le prix, Ctrl + B, le Farm et l'Abysse.
- Pas lancé dans le jeu : à toi de tester (liste ci-dessous).

## À tester en jeu
1. Ctrl + D sur un objet courant : le bandeau montre « Médiane des … », « Moins chère » et « À vendre ≈ ».
2. Ctrl + B sur une pièce avec une rune et un mod de même stat : les deux valeurs sont les bonnes.
3. Quitter le jeu en pleine map, relancer plus tard : le temps de la map n'a pas gonflé.
4. Shift + Espace > Stats > ↻ : la page du perso s'ouvre dans l'onglet poe.ninja.
5. Atziri réglage > Sauvegarde > Exporter : le message compte aussi les « autres données ».

## Revenir en arrière
Les fichiers d'avant sont dans `E:\claude\atziri-exchange\sauvegarde-avant-audit\`. Recopie-les par-dessus pour annuler. Le détail complet des changements est dans `corrections-audit.diff`.
