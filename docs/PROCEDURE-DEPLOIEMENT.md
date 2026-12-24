# Procédure de déploiement de PrêtMatos

À lire par quelqu'un qui reprend PrêtMatos sans son auteur. Les commandes `docker` sur la VM se lancent avec `sudo`,
depuis le dossier du dépôt déployé par le runner : `/home/runner/actions-runner-pretmatos/_work/pretmatos/pretmatos`.

## 1. Environnements

| | Staging | Production |
|---|---|---|
| Où | VM du centre, projet Compose `pretmatos-staging` | même VM, projet Compose `pretmatos-prod` |
| Port | 8090 : `http://<IP-de-la-VM>:8090` | 8091 : `http://<IP-de-la-VM>:8091` |
| Déclenchement | automatique, à chaque fusion d'une pull request sur `main` | sur un tag `vX.Y.Z`, après approbation ; ou bouton « Run workflow » (retour arrière) |
| Version qui y tourne | `sha-<7 premiers caractères du commit de main>` | la dernière version taguée et approuvée (`X.Y.Z`) |

Pour savoir quelle version tourne : `curl http://localhost:8090/api/health` (staging) ou `curl http://localhost:8091/api/health` (production), depuis la VM.

## 2. Prérequis

- **Runner en ligne** : Settings, Actions, Runners : le runner de `pretmatos` est **Idle**. S'il est **Offline**, voir la section 6. La VM ne doit pas se mettre en veille.
- **Environnements GitHub** : `staging` et `production` existent (Settings, Environments). `production` a un relecteur obligatoire (Required reviewers).
- **Secrets**, un par environnement :

| Secret | Environnement | Rôle |
|---|---|---|
| `DB_PASSWORD` | `staging` | mot de passe de l'utilisateur MySQL `pretmatos` du staging |
| `DB_PASSWORD` | `production` | idem pour la production (valeur différente) |

  Le mot de passe MySQL n'est appliqué qu'à la création du volume : le changer dans GitHub ne change pas celui d'une base existante.
- **Paquet public** : le paquet `pretmatos-api` sur GHCR est public (Package settings, Change visibility), sinon la VM ne peut pas tirer l'image.
- **Ports libres** : 8090 et 8091 (`sudo ss -ltnp | grep -E ':(8090|8091)'` ne doit montrer que les conteneurs `pretmatos-*`).
- L'utilisateur du runner appartient au groupe `docker`, sans droits d'administration.

## 3. Déployer une nouvelle version

1. **Créer une branche, modifier, pousser** : `git switch -c feat/ma-modif`, commit, `git push -u origin feat/ma-modif`.
2. **Ouvrir une pull request** vers `main`. On doit voir deux checks passer au vert : `Lint et tests unitaires` puis `Tests d'intégration (MySQL)`. La fusion est bloquée tant qu'ils ne sont pas verts.
3. **Fusionner** la pull request. Dans l'onglet Actions, le workflow `Livraison` démarre : `Construire et publier l'image` (build, scan Trivy, publication de `sha-xxxxxxx`) puis `Déployer en staging`. On doit voir les trois jobs verts et, dans le log, `Staging en ligne en version sha-xxxxxxx`.
4. **Recetter le staging** : `curl http://localhost:8090/api/health` donne la version `sha-xxxxxxx` ; dérouler la recette de `docs/PLAN-DE-TESTS.md`.
5. **Poser le tag** sur le commit fusionné, à jour sur `main` :
   ```bash
   git switch main && git pull
   git tag v1.2.3
   git push origin v1.2.3
   ```
   Le workflow `Livraison` repart : le job `Construire et publier l'image` publie `1.2.3` et `1.2`.
6. **Approuver** : le job `Déployer en production` passe en « Waiting » ; le relecteur ouvre le workflow, clique **Review deployments**, coche `production`, **Approve and deploy**.
7. On doit voir le job vert avec `Production en ligne en version 1.2.3`.

## 4. Vérifier

Depuis la VM (remplacer le port : 8090 staging, 8091 production) :

```bash
curl -s http://localhost:8091/api/health          # {"status":"ok","version":"1.2.3"}
curl -s http://localhost:8091/api/materiels       # la liste du matériel (traverse la base)
cd /home/runner/actions-runner-pretmatos/_work/pretmatos/pretmatos
sudo docker compose -p pretmatos-prod -f docker-compose.deploy.yml ps    # db et api « healthy » / « running »
sudo docker compose -p pretmatos-prod -f docker-compose.deploy.yml logs --tail 50 api
```

`/api/health` ne touche pas la base : toujours vérifier aussi `/api/materiels`.

## 5. Revenir en arrière

### En production

1. Actions, workflow **Livraison**, **Run workflow** (branche `main`), saisir la version voulue **sans le v** (par exemple `1.0.0`), **Run workflow**.
2. Approuver le déploiement comme à l'étape 6 de la section 3. Le job d'image est sauté : l'image `1.0.0` déjà publiée est tirée et déployée.
3. Vérifier : `curl -s http://localhost:8091/api/health` annonce la version saisie.
4. Noter l'heure du clic et celle du retour effectif.

### En staging

Deux possibilités : revert de la pull request fautive (la fusion du revert redéploie le staging) ; ou, dans Actions, ouvrir une ancienne exécution réussie de `Livraison` sur `main` et cliquer **Re-run all jobs** (elle redéploie l'image `sha-...` de ce commit).
Pour repartir d'une base neuve, **en staging seulement** : `sudo docker compose -p pretmatos-staging -f docker-compose.deploy.yml down -v`, puis relancer le job de staging. **Jamais en production** : les données seraient perdues.

### Limites : à quelles versions peut-on revenir ?

- Uniquement à une version dont l'image existe sur GHCR : les versions publiées par un tag `vX.Y.Z` (la première est la 1.0.0) ; en staging, les commits dont l'image `sha-...` existe.
- **La base n'est jamais restaurée** : le volume reste tel quel. On ne peut revenir qu'à une version compatible avec le schéma actuel de la base. Une version qui a modifié le schéma (colonne ajoutée à la main) peut empêcher le retour à une version plus ancienne, et l'inverse est vrai : une version qui attend une colonne absente de la base échoue (voir `docs/INCIDENT.md`).
- Le fichier Compose utilisé est celui de `main` : ne pas le changer entre deux versions de façon incompatible.

## 6. En cas d'incident

- **Actions** : onglet Actions du dépôt, workflow `Livraison`, ouvrir le job en échec : chaque étape est détaillée (la vérification affiche les 20 essais sur `/api/health`).
- **Conteneurs** (sur la VM, dans le dossier du dépôt déployé) :
  ```bash
  sudo docker compose -p pretmatos-prod -f docker-compose.deploy.yml logs --tail 100 api
  sudo docker compose -p pretmatos-prod -f docker-compose.deploy.yml logs --tail 100 db
  sudo docker ps -a
  ```
- **Runner** : `sudo systemctl status 'actions.runner.*'` pour l'état du service ; les journaux sont dans `/home/runner/actions-runner-pretmatos/_diag/`.
  Si le runner est Offline : `cd /home/runner/actions-runner-pretmatos && sudo ./svc.sh status` puis `sudo ./svc.sh start`, et vérifier que la VM n'est pas en veille.
- **Disque plein** : `df -h`, puis `sudo docker image prune -af --filter "until=72h"`.
- **Diagnostic** : analyse d'un cas réel dans `docs/INCIDENT.md`.
