# Fikki Mobiles

Jeu de survie 3D dans une forêt hantée, jouable au doigt comme au clavier, directement dans le navigateur. Tout est construit en géométrie Three.js : aucune image ni modèle à télécharger.

## Jouer

Ouvre `index.html` depuis un serveur statique, ou le lien publié. Le jeu s'ouvre sur le lobby, puis sur **LA FORÊT**.

Le but : ramasser du bois autour du camp et rallumer le feu avant la nuit. Le cercle de lumière du feu protège de l'obscurité, des bêtes et du monstre qui rôde ; s'il s'éteint, plus rien ne vous retient.

## Commandes

| Action | Tactile | Clavier |
| --- | --- | --- |
| Se déplacer | joystick à gauche | ZQSD / WASD / flèches |
| Regarder autour | glisser sur l'image | souris (glisser) |
| Agir (ramasser, ouvrir, frapper) | bouton d'action | E ou Entrée |
| Sauter | bouton flèche | Espace |
| Courir | bouton traces | Maj |
| Poser un mur ou un piège | bouton rond | F |
| Vue première / troisième personne | bouton œil | V |
| Lampe | bouton lampe | L |
| Inventaire | bouton sac | I |
| Recommencer | bouton de fin | R |

## Ce qu'il y a dans la forêt

- Le camp : feu améliorable jusqu'au niveau 5, cabane avec rangement, établi.
- La forêt : arbres à abattre, pierres et rochers, coffres, cabanes en ruine, étang à pêcher.
- La faune : lapins, loups, grenouilles — et le monstre, qui craint la lumière.
- La progression : XP, niveaux jusqu'à 100, pièces, boutique (détecteur du monstre).

## Multijoueur

Les salons, les amis et le chat passent par `server.js`, un petit relais Node à héberger à côté des fichiers. Sur un hébergement purement statique, tout le reste du jeu fonctionne et seuls ces salons restent indisponibles.

## Application Android (.apk)

Le dossier `android/` emballe le jeu dans une WebView plein écran, sans réseau : les fichiers sont servis depuis les assets de l'application, ce qui laisse fonctionner les modules ES et la sauvegarde locale.

L'APK se construit tout seul dans le cloud : à chaque poussée sur `main`, le déploiement « Build the Android APK » copie le jeu dans l'application puis compile un APK de test signé. Le fichier se télécharge depuis la page du déploiement, dans la section **Artifacts** (`fikki-mobiles-apk`), puis s'installe sur un téléphone Android en autorisant les sources inconnues.

