# Données Atziri (sauvegarde)

`atziri-sauvegarde-2026-12-02.json` : sauvegarde complète d'Atziri Exchange
(format `atziri-backup` version 2) faite le 2 décembre 2026 avec
Paramètres > Atziri réglage > Sauvegarde > Exporter.

Contenu : journal Farm (sessions et runs), fiches Farm > Setup et méthodes de
craft avec leurs images (en base64), favoris, historique, thèmes, réglages de la
page et « Mes icônes ». Aucun mot de passe ni jeton.

## Réimporter
1. Ouvrir Atziri Exchange, puis Paramètres > Atziri réglage > Sauvegarde.
2. Cliquer Importer… et choisir ce fichier.
3. Atziri télécharge d'abord l'état actuel (`…-avant-import.json`), puis remplace
   les données et recharge la page.

Ce dépôt est public : ces données sont lisibles par tout le monde.
