# Journal de bord, évaluation PrêtMatos

Jeudi 24 décembre 2026. J'ai noté ici ce que j'ai fait, ce que j'ai vu à l'écran et ce qui a posé problème.
Dépôt : https://github.com/FrejSmith/pretmatos

## Partie 1 : prise en main

J'ai cloné le dépôt, lancé `docker compose up -d --build` : la base et l'API démarrent, `curl /api/health` répond
`{"status":"ok","version":"dev"}` et `/api/materiels` renvoie bien les 6 matériels. Les accents sont mal encodés dans les
données (`nÂ°1`, `CÃ¢ble`). Je l'ai noté mais je ne l'ai pas corrigé, ce n'était pas demandé.

`npm ci` : 218 paquets, 0 vulnérabilité. Lint propre. Tests unitaires : 17 réussis.

**Premier problème :** les 4 tests d'intégration échouaient avec l'erreur `caching_sha2_password ... needs the server's RSA public key`.
MySQL 8.4 utilise ce mode d'authentification et la bibliothèque mysql2 refuse de récupérer la clé sans TLS.
J'ai ajouté l'option `allowPublicKeyRetrieval` dans `api/src/db.js`, activée seulement par la variable
`DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` (je la mets dans Compose et dans la CI, qui sont des réseaux privés). Après ça : 4 tests d'intégration verts (PR n°1).

### 1.3 La règle oubliée

En lisant le plan de tests (`docs/PLAN-DE-TESTS.md`), j'ai vu que la règle « un prêt déjà rendu ne peut pas être rendu une
deuxième fois (erreur 409) », dans `verifierRetour`, n'était testée nulle part. J'ai ajouté un test unitaire et un test
d'intégration (PR n°2). Résultat : 20 tests unitaires et 5 tests d'intégration, tous verts.

## Partie 2 : intégration continue

- Couverture : avec un seuil à 99 %, ça échoue (`95%` réel). Je l'ai laissé à **70 %** : la couverture réelle est de 95 %, il ne manque
  que le gestionnaire d'erreur 500 de `app.js`. Un seuil trop haut bloquerait pour rien.
- Workflow `ci.yml` (PR n°3) : deux jobs, `Lint et tests unitaires` puis `Tests d'intégration (MySQL)`, tous deux verts.
- Protection de `main` : ruleset « Protéger main », pull request obligatoire et les deux jobs en checks obligatoires.
- PR volontairement rouge (n°4) : j'ai changé un `toBe(404)` en `toBe(418)`. Le job Lint et tests unitaires échoue, l'intégration est
  ignorée, et le bouton « Merge » est grisé. J'ai fermé la PR sans la fusionner et gardé la branche.

## Partie 3 : le livrable

### 3.1 Les huit défauts du Dockerfile

| # | Défaut | Famille | Ce que j'ai fait |
|---|---|---|---|
| 1 | `FROM node:latest` | Reproductibilité | `node:22-alpine` : la version ne change plus toute seule |
| 2 | `npm install` | Reproductibilité | `npm ci`, qui suit exactement le fichier `package-lock.json` |
| 3 | tourne en root | Sécurité | `USER node` |
| 4 | `ENV DB_PASSWORD=...` dans l'image | Sécurité | supprimé : les variables sont données au lancement |
| 5 | `COPY . .` sans `.dockerignore` | Sécurité | ajout de `api/.dockerignore`, et je ne copie que `package*.json` et `src` |
| 6 | `COPY . .` avant l'installation | Performance | je copie d'abord `package*.json`, j'installe, puis je copie `src` (le cache sert) |
| 7 | dépendances de développement, image lourde | Performance | `npm ci --omit=dev`, base alpine, je retire npm et yarn de l'image finale |
| 8 | `CMD npm start` | Exploitation | `CMD ["node","src/server.js"]` et un `HEALTHCHECK` |

Résultat vérifié en local : `whoami` donne `node`, `npm` est absent, le conteneur passe `healthy`, et l'image passe de
**2,06 Go à 256 Mo**.

### 3.2 Le problème de sécurité hors du code

Le fichier `.env` était suivi par Git, avec les mots de passe de la base, dans un dépôt public. Le README affichait aussi un mot
de passe. J'ai fait `git rm --cached .env`, ajouté `.env` à `.gitignore`, créé `.env.example` sans valeurs et nettoyé le README
(commit `4d317ed`, PR n°5).

**Ça ne suffit pas** : le fichier reste dans l'historique de Git, n'importe qui peut le retrouver avec `git log`. Les mots de passe sont à
considérer comme compromis. Il faut en choisir de nouveaux, et pour effacer l'historique il faudrait réécrire celui-ci
(`git filter-repo`) puis forcer le push. Je ne l'ai pas fait ici, ce sont des mots de passe de développement.

### 3.3 et 3.4 Release et version 1.0.0

Workflow `livraison.yml` (PR n°6) : construction de l'image, scan Trivy (failles graves corrigeables), puis publication sur GHCR,
avec les étiquettes `1.0.0`, `1.0` et `sha-…`. Dependabot est configuré (npm, docker, github-actions).
Après le tag `v1.0.0`, le workflow est vert en 1 min 11 s. J'ai pu tirer l'image sans me connecter, donc le paquet est public :

`docker run --rm -p 3001:3000 ghcr.io/frejsmith/pretmatos-api:1.0.0` affiche « PrêtMatos API 1.0.0 à l'écoute sur le port 3000 »,
et `curl /api/health` répond `{"status":"ok","version":"1.0.0"}`.

Dependabot a ouvert tout seul la PR n°7 (Node 22 vers 26). Je ne l'ai pas fusionnée : c'est un changement de version majeure, à tester avant.

## Partie 4 : le déploiement

J'ai utilisé la VM Debian 13 du cours (`SRV-DEB`, sous VirtualBox, réseau en pont). J'y ai installé Docker, créé un utilisateur `runner`
(dans le groupe `docker`, sans sudo) et installé le runner `srv-deb-pretmatos` comme service : il est **Idle** sur GitHub.
Les PR venant de forks demandent une approbation.

Avant de brancher le workflow, j'ai testé `docker-compose.deploy.yml` à la main (projet `pretmatos-test`, port 8099) : base et API `healthy`,
`{"status":"ok","version":"1.0.0"}`, 6 matériels, puis `down -v`.

J'ai créé deux environnements, `staging` et `production`, chacun avec son secret `DB_PASSWORD` (deux valeurs différentes).
`production` demande une validation de ma part.

- PR n°8 (déploiement) fusionnée : le staging est déployé tout seul sur le port 8090, version `sha-7549648` (1 min 41 s à 2 min 20 s selon l'exécution).
- PR n°9 : j'ai ajouté le champ `service` à la route de santé (et mis à jour le test). Le staging passe en `sha-09f3757` avec le nouveau champ.
- Tag `v1.1.0` : l'image est construite, le staging est ignoré, et la production **attend ma validation**.
  Après mon approbation : `{"status":"ok","service":"pretmatos","version":"1.1.0"}` sur le port 8091, pendant que le staging reste en `sha-09f3757`.

### Retour arrière chronométré

Run workflow avec la version `1.0.0`, environ 13 h 29, puis approbation de la production.
Le job de production dure 27 s. Durée totale de l'exécution : **3 min 48 s**, validation manuelle comprise.
Vérifié avec `curl` sur le port 8091 : `{"status":"ok","version":"1.0.0"}`, sans le champ `service`.

## Ce qui m'a bloqué

- **MySQL 8.4** : voir la partie 1 (clé publique). Réglé en quelques minutes avec l'option de connexion.
- **La VM** (environ 1 h 15) : elle était sauvegardée dans un état que la version actuelle de VirtualBox ne sait plus relire
  (`VERR_SSM_DATA_UNIT_FORMAT_CHANGED`). J'ai abandonné cet état (`discardstate`), le disque n'est pas touché. J'avais oublié les mots de passe de la VM :
  je les ai réinitialisés depuis GRUB avec `init=/bin/bash`. Le clavier de GRUB est en QWERTY, j'ai donc envoyé le texte depuis le Mac
  avec `VBoxManage controlvm ... keyboardputstring`. Ensuite, je me suis connecté en SSH depuis le Mac.
- **Runner** : il manquait `libicu` (installée avec `libicu76`). Le dossier `/home/runner` est privé, j'ai donc installé le service avec `sudo bash -c 'cd ... && ./svc.sh ...'`.
- Une erreur de ma part : j'ai relancé un bloc de commandes qui a créé un commit sur ma `main` locale. Rien n'est parti sur GitHub, j'ai remis `main` à l'identique avec `git reset --hard origin/main`.

## Ce que je ne considère pas réglé

- Les mots de passe de développement restent dans l'historique Git.
- Les accents du jeu de données sont encore mal encodés.
- La PR Dependabot n°7 (Node 26) reste à étudier.

## SonarCloud

SonarCloud était installé sur mon compte GitHub depuis un TP précédent et il a analysé ce dépôt automatiquement. Son check échouait sur les fichiers de documentation. Il n'est pas demandé par l'énoncé et n'est pas un check obligatoire de la règle de protection de main. J'ai donc désactivé l'analyse automatique pour pretmatos. La croix rouge visible sur le commit de fusion de la PR n°10 vient de ce check et non de la CI de l'évaluation.
