# Analyse d'incident : erreur 500 au retour d'un matériel après la 1.2.0

## 1. Gravité

**SEV2.** Une fonction métier essentielle (enregistrer le retour d'un matériel) est indisponible pour tous les utilisateurs,
sans contournement dans l'outil. Ce n'est pas un SEV1 : le service reste en ligne (consultation et prêts fonctionnent)
et aucune donnée n'est perdue ni corrompue. Échelle utilisée : SEV1 = service totalement indisponible ou perte de données ;
SEV2 = fonction majeure indisponible ; SEV3 = dégradation partielle avec contournement ; SEV4 = défaut mineur.

## 2. Première action

**Revenir à la version précédente en production** : Actions, workflow Livraison, Run workflow, saisir la dernière version
qui fonctionnait (la 1.1.0), puis approuver le déploiement. C'est la première action parce que les utilisateurs sont touchés
depuis 09:20 et que le retour arrière rétablit le service en quelques minutes, sans attendre d'avoir compris ni corrigé la cause.
La partie 4 l'a rendu possible : les images de chaque version restent sur GHCR, et la base (son volume) n'est pas touchée,
or l'ancienne version fonctionne avec l'ancien schéma, qui est justement celui de la base de production.
On note l'heure de la décision, on vérifie la version annoncée par `/api/health` et on teste un retour de matériel.

## 3. Pourquoi le staging n'a rien révélé

Le fichier `db/schema.sql` n'est exécuté par l'image MySQL qu'**une seule fois, au premier démarrage d'un volume vide**.
La nouvelle colonne `date_retour` n'est donc créée que sur une base neuve : en staging (où on repart d'une base vide
avec `down -v`) et dans la CI (qui crée une base vierge à chaque exécution), le schéma récent est appliqué et tout est vert.
En production, le volume existait déjà et contenait des données : le script n'a jamais été rejoué, la colonne n'a pas été
ajoutée, et la 1.2.0 s'est retrouvée face à un ancien schéma. Les deux environnements utilisent le même fichier Compose,
mais pas la même base : l'un repart de zéro, l'autre porte l'historique.

## 4. Trois facteurs contributifs

1. **Pas de mécanisme de migration.** Le schéma est appliqué à la création du volume uniquement : rien ne fait évoluer une base existante lors d'un déploiement.
2. **Des environnements de test qui ne ressemblent pas à la production.** Staging et CI partent d'une base vide, alors que la production contient des données et un ancien schéma : le cas « mise à jour d'une base existante » n'est jamais exercé avant la production.
3. **Une vérification après déploiement trop superficielle.** Le job a affiché « Version 1.2.0 en ligne » parce que `/api/health` ne touche pas la base : il prouve que l'API démarre, pas qu'elle fonctionne.

Facteur complémentaire : la recette manuelle et le plan de tests ne prévoient pas de test d'une montée de version avec un changement de schéma.

## 5. Trois actions correctives

| Action | Type |
|---|---|
| Introduire des migrations de schéma versionnées (fichiers SQL numérotés, appliqués automatiquement avant le démarrage de la nouvelle version, par exemple `ALTER TABLE prets ADD COLUMN date_retour ...`) et les rejouer en CI sur une base déjà peuplée avec l'ancien schéma. | Prévenir |
| Ajouter à la vérification après déploiement un contrôle qui traverse la base (par exemple `GET /api/materiels`, ou un test de retour sur un prêt de test) et une alerte sur le taux d'erreurs 500, pour voir le problème en quelques minutes et non en 20. | Détecter |
| Sauvegarder la base avant chaque déploiement en production et décrire dans la procédure le retour arrière chronométré (version précédente, base inchangée), avec une règle : toute version qui modifie le schéma doit rester compatible avec l'ancien schéma pendant une version. | Atténuer |

## 6. Message aux utilisateurs pendant l'incident

> **PrêtMatos : incident en cours (09:35).** Depuis la mise à jour de ce matin, l'enregistrement du retour d'un matériel échoue avec une erreur.
> Les prêts et la liste du matériel fonctionnent normalement, et aucune donnée n'est perdue : notez les retours à faire,
> ils pourront être saisis dès le rétablissement. Nous revenons à la version précédente, qui devrait remettre le service en état d'ici 09:45.
> Prochain message à 09:45, ou plus tôt dès que le service est rétabli.
