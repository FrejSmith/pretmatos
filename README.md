# PrêtMatos

API de gestion des prêts de matériel du centre de formation : ordinateurs portables,
câbles, casques. Node.js 22, Express 5, MySQL 8.4.

## Lancer l'application

```bash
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
Avec la base de `docker compose` (port 3307 sur le poste) :

```bash
# Git Bash ou Linux
DB_PORT=3307 DB_USER=pretmatos DB_PASSWORD=Pr3tM@tos-dev DB_NAME=pretmatos npm run test:integration
```

```powershell
# PowerShell
$env:DB_PORT="3307"; $env:DB_USER="pretmatos"; $env:DB_PASSWORD="Pr3tM@tos-dev"; $env:DB_NAME="pretmatos"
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
