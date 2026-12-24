# PrêtMatos

API de gestion des prêts de matériel du centre de formation : ordinateurs portables,
câbles, casques. Node.js 22, Express 5, MySQL 8.4.

## Lancer l'application

Le fichier `.env` (mots de passe de développement) n'est pas versionné : créez-le d'abord à partir du modèle,
puis remplissez les mots de passe (`MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` et `DB_PASSWORD`, identique à `MYSQL_PASSWORD`).

```bash
cp .env.example .env
docker compose up -d --build
curl http://localhost:3000/api/health
curl http://localhost:3000/api/materiels
```

Prêter puis rendre un matériel :

```bash
curl -X POST http://localhost:3000/api/prets \
  -H "Content-Type: application/json" \
  -d '{"materielId": 1, "emprunteur": "Inès"}'
curl -X PUT http://localhost:3000/api/prets/1/retour
```

## Qualité et tests

Dans le dossier `api/`, après `npm ci` :

| Commande | Rôle |
|---|---|
| `npm run lint` | Analyse statique (ESLint) |
| `npm run test:unit` | Tests unitaires, sans base de données |
| `npm run coverage` | Tests unitaires avec mesure de couverture |
| `npm run test:integration` | Tests d'intégration, contre une vraie base MySQL |

Les tests d'intégration lisent les variables `DB_HOST`, `DB_PORT`, `DB_USER`,
`DB_PASSWORD` et `DB_NAME`, et attendent une base initialisée avec `db/schema.sql`.
Avec la base de `docker compose` (port 3307 sur le poste), le mot de passe est celui de `MYSQL_PASSWORD` dans votre `.env` :

```bash
# Git Bash, Linux ou macOS
DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true DB_PORT=3307 DB_USER=pretmatos DB_PASSWORD="<MYSQL_PASSWORD de votre .env>" DB_NAME=pretmatos npm run test:integration
```

```powershell
# PowerShell
$env:DB_ALLOW_PUBLIC_KEY_RETRIEVAL="true"; $env:DB_PORT="3307"; $env:DB_USER="pretmatos"; $env:DB_PASSWORD="<MYSQL_PASSWORD de votre .env>"; $env:DB_NAME="pretmatos"
npm run test:integration
```

Attention : les tests d'intégration vident la table des prêts.

## L'API

| Route | Rôle |
|---|---|
| `GET /api/health` | `{"status":"ok","version":"…"}`, version lue dans `APP_VERSION` |
| `GET /api/materiels` | Le matériel et sa disponibilité |
| `POST /api/prets` | Prêter un matériel : `{"materielId": 1, "emprunteur": "Inès"}` |
| `PUT /api/prets/:id/retour` | Enregistrer le retour d'un prêt |

## Déploiement (How to deploy)

Staging and production run side by side on one VM, deployed by the `Livraison` GitHub Actions workflow.

1. Open a pull request: the `CI` workflow runs lint, unit tests, coverage and integration tests against MySQL.
2. Merge it into `main`: the image `ghcr.io/<owner>/pretmatos-api:sha-<commit>` is built, scanned with Trivy and published; the staging (port 8090) is then deployed automatically.
3. Tag the release (`git tag v1.2.3 && git push origin v1.2.3`): the image `1.2.3` is published, then the production (port 8091) waits for a reviewer's approval.
4. To roll back, run the `Livraison` workflow manually (Actions, Run workflow) with the previous version, for example `1.0.0`, and approve it.

Full procedure: [docs/PROCEDURE-DEPLOIEMENT.md](docs/PROCEDURE-DEPLOIEMENT.md). Technical overview: [docs/dossier-ci-cd.md](docs/dossier-ci-cd.md).
