# Prompt : projet « Optimiseur PoB » pour Atziri Exchange (PoE2)

Projet : ajouter à mon overlay Path of Exile 2 « Atziri Exchange » un optimiseur de DPS basé sur le moteur de calcul de Path of Building (PoE2). Réponds en français. Uniquement Path of Exile 2 : ignore toute donnée de PoE1. Pour les gemmes, les mods et les uniques, utilise poe2db.tw en priorité et mets un lien vers la page poe2db de chaque gemme citée. Le patch note de la nouvelle saison est dans les fichiers du projet : lis-le d'abord et tiens-en compte (gemmes de soutien ajoutées, retirées ou modifiées, nouveaux uniques, changements de mécaniques et de l'arbre). Signale-moi tout ce qui, dans ce patch, peut casser ou fausser les calculs.

## Ce qui existe déjà (dépôt E:\claude\atziri-exchange, fork d'Exiled Exchange 2, Electron + Vue 3)
- Lis d'abord `ATZIRI.md`. Il décrit toute l'appli et ses conventions : textes FR/EN selon la langue choisie, données dans le localStorage sous des clés `atziri-…` (comprises dans la sauvegarde), réglages dans Atziri réglage (`atziri-settings.vue`), onglets dans `TAB_GROUPS` de `atziri-hub.ts` avec la bascule `HubViewSwitch.vue`, thème Atziri.
- Le moteur PoB tourne déjà sans fenêtre : `main/pob/atziri-pob.lua`, lancé avec LuaJIT dans le dossier d'installation de PoB (lecture seule). Il reçoit une commande JSON par ligne : `load`, `stats`, `compare`. Côté processus principal, c'est `main/src/atziri-pob.ts` (routes HTTP locales, build suivi via poe.ninja ou build PoB sauvegardé, relu toutes les 5 min). Côté overlay : `renderer/src/web/overlay/atziri-pob.ts`, `atziri-pob-item.ts` (traduction d'un objet en anglais par les identifiants de mods), `atziri-pob-compare.ts` / `PobComparePanel.vue` (Ctrl + B) et `StatsPane.vue` (onglet Stats : DPS par compétence, défenses, résistances, équipement).
- Prix : poe.ninja (`usePoeninja().findPriceByQuery`, valeurs en divines) et la recherche trade de Ctrl + D (`createPresets`, `createTradeRequest`, `requestTradeResultList`, `requestResults`, `summarizeListings` dans `price-check/`), avec son limiteur de débit.

## Ce que je veux
Une vue « Optimiseur » (dans le groupe poe.ninja / Stats ou dans un nouvel onglet, propose-moi l'emplacement). Pour une compétence choisie de mon build, elle cherche les meilleures façons d'augmenter son DPS, en essayant chaque modification sur une copie du build calculée par PoB. Quatre parties, à faire dans cet ordre, chacune utilisable et testée avant de passer à la suivante :
1. **Gemmes de soutien** : remplacer chaque soutien par chaque soutien compatible, puis classer par gain de DPS (« remplace X par Y : +18 % »). Ensuite, meilleure combinaison complète construite pas à pas (recherche gloutonne ou en faisceau, pas exhaustive), avec le gain total et les contraintes respectées (attributs, mana / réservation, nombre d'emplacements, soutiens incompatibles entre eux).
2. **Lignes des objets rares** : pour chaque emplacement, le gain de DPS de chaque mod possible sur la base portée (valeurs de tiers réalistes), le classement des meilleures lignes, puis une recherche trade pondérée générée automatiquement (somme pondérée des mods) avec un budget en divines, ouverte dans l'onglet Trade.
3. **Arbre de compétences** : pour les nœuds et notables atteignables à N points de mon arbre (N réglable), le gain de DPS par point dépensé et les meilleurs chemins.
4. **Uniques** : pour chaque emplacement, les uniques qui peuvent s'y mettre, classés par gain de DPS, avec le prix poe.ninja et le « DPS gagné par divine ».

Pour chaque proposition, afficher aussi l'effet sur la vie, le bouclier d'énergie, les résistances et la mana, avec une option « sans perdre de défense ». Signaler clairement ce qui est impossible à porter.

## Contraintes techniques
- Réutilise le pont PoB existant : ajoute des commandes à `atziri-pob.lua` (par ex. `trySupport`, `modWeights`, `nodePower`, `tryUnique`) qui calculent sur une copie du build sans toucher au fichier de l'utilisateur. Garde le calcul dans le processus LuaJIT (un seul aller-retour par lot d'essais) pour la vitesse.
- Analyse longue : résultats affichés au fur et à mesure, bouton Arrêter, mise en cache par version du build. Le jeu ne doit pas ramer : priorité basse, pas d'analyse pendant une map si possible.
- Données de gemmes, mods et uniques : celles de PoB et d'EE2, mises à jour avec le patch de la nouvelle saison.
- Logique pure séparée de l'interface, avec des tests vitest (classements, contraintes, pondération des mods, recherche gloutonne). Mets à jour ATZIRI.md.
- Compile avec `npm run build` dans renderer puis dans main, lance `npx vitest run`, puis l'installateur (`construire.bat` ou `npm run package` dans main). Teste hors jeu avec un build PoB d'exemple.

## Règles
- GitHub : ne rien pousser, aucune branche distante, aucun merge ni Release avant le 11 décembre 2026 sauf accord explicite. Les commits locaux sont permis seulement sur une branche locale dédiée. Garde mes modifications non commitées existantes. Fais une copie des fichiers avant de les modifier.
- Avant de coder, propose-moi un plan court (emplacement, étapes, temps de calcul estimé), puis commence par la partie 1.
- À la fin de chaque partie : fichiers modifiés, résultats de compilation et de tests, limites connues, chemin de l'installateur.
