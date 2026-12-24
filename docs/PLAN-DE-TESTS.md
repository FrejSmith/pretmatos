# Plan de tests de PrêtMatos

Ce plan recense, pour chaque route et chaque règle métier, ce qui est vérifié par un test unitaire
(`api/tests/unit/`, sans base de données, avec un faux dépôt de données en mémoire) et par un test
d'intégration (`api/tests/integration/`, contre une vraie base MySQL initialisée avec `db/schema.sql`).

## Couverture par route et par règle

| Route ou règle | Test unitaire ? | Test d'intégration ? | Commentaire |
|---|---|---|---|
| GET /api/health | Oui | Non | `app.test.js` vérifie le statut 200 et le corps `{status, version}`. La route n'utilise pas la base : un test d'intégration n'apporterait rien. La version réelle est contrôlée par le workflow de livraison, après chaque déploiement. |
| GET /api/materiels | Oui | Oui | Liste et disponibilité. L'intégration vérifie le jeu de données réel (au moins 5 matériels, tous disponibles). |
| POST /api/prets, prêt d'un matériel disponible (201) | Oui | Oui | L'intégration vérifie aussi que le matériel devient indisponible dans la liste. |
| Emprunteur vide ou absent, 400 | Oui | Non | `validerEmprunteur` (vide, espaces, absent) et la route (emprunteur composé d'espaces). Pas de test de la route avec un corps sans champ `emprunteur`. |
| Emprunteur de plus de 80 caractères, 400 | Oui | Non | Testé sur la fonction `validerEmprunteur` seulement. |
| Identifiant invalide (0, négatif, texte), 400 | Oui | Non | `validerId` est testée ; aucun test n'envoie un identifiant invalide à une route. |
| Matériel inexistant, 404 | Oui | Non | `verifierDisponible` et la route. |
| Matériel déjà prêté, 409 | Oui | Oui | `verifierDisponible`, la route et la base réelle. |
| PUT /api/prets/:id/retour, retour d'un prêt en cours (200) | Oui | Oui | L'intégration vérifie que le matériel redevient disponible. |
| Prêt inexistant, 404 | Oui | Non | Test de la route ; `verifierRetour(null)` ajouté avec la règle oubliée. |
| **Prêt déjà rendu, 409** | **Oui (ajouté)** | **Oui (ajouté)** | **Règle oubliée : aucun test ne la couvrait avant la branche de test. Elle est maintenant testée par `verifierRetour` (unitaire) et par « rendre deux fois le même prêt » (intégration).** |
| Erreur inattendue, 500 | Non | Non | Le gestionnaire d'erreurs de `app.js` n'est jamais déclenché par un test. |

## Ce qui n'est pas testé

1. **Les erreurs 500 et la panne de la base.** Aucun test ne coupe MySQL ni ne provoque d'erreur inattendue : le gestionnaire d'erreurs et le comportement de l'API sans base ne sont pas vérifiés.
2. **Le démarrage du serveur et la configuration.** `server.js` et `db.js` sont exclus de la couverture : variables `DB_*` manquantes, mauvais mot de passe, port occupé ne sont pas testés.
3. **La concurrence.** Deux prêts simultanés du même matériel : la disponibilité est vérifiée puis le prêt est inséré, sans contrainte d'unicité en base. Un double prêt est théoriquement possible, et aucun test ne l'explore.
4. **Les entrées malformées.** Corps JSON invalide, type inattendu pour `emprunteur` (nombre, tableau), très gros corps de requête.
5. **L'évolution du schéma.** Aucun test n'applique une nouvelle version sur une base déjà existante : le schéma n'est joué que sur une base vide (CI, nouveau volume). C'est exactement le trou révélé par l'incident analysé dans `docs/INCIDENT.md`.
6. **La charge, la sécurité et l'accessibilité réseau.** Pas de test de performance, pas d'authentification (l'API est ouverte), pas de test de la configuration Docker ni du déploiement lui-même.

## Recette manuelle sur le staging

À faire à la main après chaque déploiement en staging (`http://<IP-de-la-VM>:8090`) :

1. `GET /api/health` répond 200 avec `"status":"ok"` et la version attendue (`sha-` suivi des 7 premiers caractères du commit).
2. `GET /api/materiels` renvoie les six matériels du jeu de données, tous disponibles au départ.
3. Prêter un matériel (`POST /api/prets` avec un emprunteur valide) : réponse 201, et le matériel apparaît indisponible dans la liste.
4. Prêter le même matériel une seconde fois : réponse 409.
5. Prêter avec un emprunteur vide : réponse 400.
6. Rendre le prêt (`PUT /api/prets/:id/retour`) : réponse 200, matériel de nouveau disponible.
7. Rendre le même prêt une seconde fois : réponse 409.
8. Redémarrer les conteneurs (`docker compose -p pretmatos-staging -f docker-compose.deploy.yml restart`) : les prêts enregistrés sont toujours là (le volume est conservé).
9. Lire les logs de l'API (`docker compose -p pretmatos-staging -f docker-compose.deploy.yml logs api`) : aucune erreur `Error:` ni 500.
10. Si la version change le schéma : vérifier la présence de la nouvelle colonne **sur une base qui contient déjà des données**, pas seulement sur une base neuve.
