# ADR 0001 : Publier les images Docker de PrêtMatos sur GitHub Container Registry (GHCR)

Statut : acceptée (2026-12-24)

## Contexte

PrêtMatos doit être déployé de la même façon en staging et en production, sur une VM unique, et chaque
version déployée doit pouvoir être retrouvée pour un retour arrière. Le code source est déjà sur GitHub,
et les workflows GitHub Actions construisent l'image. Il faut un endroit où stocker les images versionnées
pour que la VM les récupère, sans reconstruire l'application sur place. L'équipe est petite et n'a pas de
budget pour un registre à héberger soi-même.

## Décision

Les images sont publiées sur GHCR, sous le nom `ghcr.io/<propriétaire>/pretmatos-api` (en minuscules),
par le job `image` du workflow `Livraison`, après un scan Trivy qui bloque les failles HIGH et CRITICAL corrigeables.
Chaque image porte une étiquette de version (`1.1.0`, `1.1`) pour les tags `vX.Y.Z`, et une étiquette
`sha-<7 caractères du commit>` pour chaque fusion sur `main`. Le paquet est public : la VM tire les images
sans authentification. Les environnements ne reconstruisent jamais le code : ils déploient une image déjà publiée.

## Conséquences

+ Une même image est testée, scannée, puis déployée : ce qui tourne en production est ce qui a passé le scan.
+ Le retour arrière est rapide : redéployer l'étiquette d'une ancienne version, sans construire.
+ Aucun service supplémentaire à héberger ni à payer : l'authentification de publication utilise le `GITHUB_TOKEN` du workflow.
+ Les étiquettes `sha-...` relient chaque déploiement de staging à un commit précis.
- Le paquet étant public, tout le monde peut télécharger l'image : elle ne doit contenir aucun secret (les mots de passe sont injectés à l'exécution).
- Dépendance à GitHub : une panne de GHCR empêche tout déploiement et tout retour arrière vers une image absente du cache de la VM.
- Les anciennes images s'accumulent dans GHCR et sur la VM : il faut les nettoyer (nettoyage des images de plus de 72 heures sur la VM).
- La rétention et les quotas dépendent de l'offre GitHub, hors de notre contrôle.
