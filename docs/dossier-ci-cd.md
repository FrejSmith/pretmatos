# Dossier technique CI/CD de PrêtMatos

## 1. Présentation de l'application et de ses composants

PrêtMatos est une API qui gère les prêts de matériel d'un centre de formation (ordinateurs portables, câbles, casques).

| Composant | Rôle |
|---|---|
| API Node.js / Express (`api/`) | Routes `GET /api/health`, `GET /api/materiels`, `POST /api/prets`, `PUT /api/prets/:id/retour`. Règles métier dans `api/src/regles.js`. |
| Base MySQL 8.4 | Tables `materiels` et `prets`, créées par `db/schema.sql` au premier démarrage d'un volume vide. |
| Image Docker `ghcr.io/<propriétaire>/pretmatos-api` | L'API empaquetée, avec sa version gravée dans `APP_VERSION`. |
| Fichier `docker-compose.yml` | Développement local : API et MySQL. |
| Fichier `docker-compose.deploy.yml` | Déploiement sur la VM, commun au staging et à la production. |
| VM avec runner GitHub auto-hébergé | Exécute les jobs de déploiement ; héberge le staging (port 8090) et la production (port 8091). |

## 2. La chaîne, du commit à la production

```mermaid
flowchart LR
  A["Commit sur une branche"] --> B["Pull request"]
  B --> C["CI : lint, tests unitaires, couverture 70 %"]
  C --> D["CI : tests d'intégration MySQL"]
  D --> E["Fusion sur main (PR verte obligatoire)"]
  E --> F["Image sha-xxxxxxx : build, scan Trivy, publication GHCR"]
  F --> G["Déploiement staging, port 8090"]
  G --> H["Tag vX.Y.Z"]
  H --> I["Image X.Y.Z : build, scan Trivy, publication GHCR"]
  I --> J{"Approbation"}
  J --> K["Déploiement production, port 8091"]
  K -. "retour arrière : bouton Run workflow" .-> L["Production sur une version précédente"]
```

## 3. Les workflows

| Workflow | Déclencheurs | Jobs | Ce qui le fait échouer |
|---|---|---|---|
| `CI` (`ci.yml`) | pull request ; push sur `main` | `Lint et tests unitaires`, puis `Tests d'intégration (MySQL)` (qui attend le premier) | Erreur de lint ; test unitaire ou d'intégration rouge ; couverture des lignes sous 70 % ; schéma qui ne s'applique pas à la base de CI. |
| `Livraison` (`livraison.yml`) | push sur `main` ; tag `vX.Y.Z` ; déclenchement manuel (entrée `version`) | `Construire et publier l'image` ; `Déployer en staging` ; `Déployer en production` | Build qui échoue ; Trivy trouve une faille HIGH ou CRITICAL corrigeable (rien n'est publié) ; image absente de GHCR ; `docker compose up --wait` en échec ; `/api/health` n'annonce pas la version attendue ; version saisie invalide ; approbation refusée. |
| Dependabot (`dependabot.yml`) | chaque semaine | Pull requests de mise à jour npm (`/api`), Docker (`/api`) et GitHub Actions (`/`) | Sans objet : ses pull requests passent par la CI. |

Le job d'image n'est pas exécuté lors d'un déclenchement manuel : le retour arrière redéploie une image déjà publiée.

## 4. Les environnements, et ce qui les sépare

| | Staging | Production |
|---|---|---|
| Déclenchement | automatique, à chaque fusion sur `main` | tag `vX.Y.Z` ou bouton manuel, après approbation |
| Projet Compose | `pretmatos-staging` | `pretmatos-prod` |
| Port sur la VM | 8090 | 8091 |
| Image déployée | `sha-<7 caractères du commit>` | `X.Y.Z` |
| Base de données | volume `pretmatos-staging_pretmatos-data` | volume `pretmatos-prod_pretmatos-data` |
| Secret `DB_PASSWORD` | propre à l'environnement `staging` | propre à l'environnement `production` (valeur différente) |
| Approbation | non | oui (Required reviewers) |
| Remise à zéro de la base | autorisée (`down -v`) | jamais |

Les deux environnements partagent le même fichier Compose ; seuls le nom de projet et les variables changent.

## 5. La sécurité

**Secrets**, par nom et par rôle (jamais la valeur) :

| Secret | Où | Rôle |
|---|---|---|
| `DB_PASSWORD` | environnement GitHub `staging` | mot de passe de l'utilisateur MySQL `pretmatos` du staging |
| `DB_PASSWORD` | environnement GitHub `production` | idem pour la production, valeur différente |
| `GITHUB_TOKEN` | généré par GitHub à chaque exécution | publication sur GHCR (job `image` uniquement) |

Le mot de passe de la base de CI est écrit dans le workflow : il protège une base vide, détruite à la fin du job.
Le fichier `.env` n'est pas versionné ; `.env.example` ne contient aucune valeur.

**Permissions** : `contents: read` pour tous les workflows ; seul le job `image` reçoit `packages: write`.

**Barrières du runner** : l'approbation est exigée pour les workflows venus de forks ; le runner tourne sous un utilisateur dédié
sans droits d'administration (membre du groupe `docker` seulement) ; les jobs de déploiement ne se déclenchent jamais sur une
pull request, uniquement sur `main`, un tag ou le bouton manuel ; la production exige l'approbation d'un relecteur ;
la branche `main` est protégée par un ruleset (pull request et checks obligatoires).

**Image** : exécution sous l'utilisateur `node` (pas root), aucun secret gravé, scan Trivy bloquant avant publication,
actions tierces épinglées par empreinte de commit pour les actions Docker et Trivy.

## 6. Les vérifications après déploiement

- Chaque job de déploiement attend `docker compose up -d --wait` (base saine, API démarrée).
- Il interroge ensuite `/api/health` jusqu'à 20 fois et exige la version attendue : `sha-<7 caractères>` en staging, `X.Y.Z` en production.
- Limite connue : `/api/health` ne touche pas la base, il ne prouve donc pas que le schéma est à jour (voir `docs/INCIDENT.md`).
- À la main : la recette du staging (`docs/PLAN-DE-TESTS.md`) et, en production, les commandes de la procédure (`docs/PROCEDURE-DEPLOIEMENT.md`).
