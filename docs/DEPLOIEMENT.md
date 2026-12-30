# Déploiement d’AMIC Connect sur Render

Ce guide décrit le Blueprint fourni à la racine (`render.yaml`). Il définit un seul service web Docker et une base Render PostgreSQL séparée. Le service web sert FastAPI, `/ws/notifications`, les fichiers React compilés et les routes React après rechargement.

## État et limites du profil fourni

Le Blueprint indique `plan: free` pour le service web et PostgreSQL. Aucun plan payant n’est choisi dans le dépôt. Render précise que les services gratuits sont destinés aux essais, pas à une application de production : le web se met en veille après 15 minutes sans trafic, et la base PostgreSQL gratuite a 1 Go et expire après 30 jours. Le disque du web est éphémère. Il faut décider des offres et du stockage durable avant d’utiliser des données réelles.

Render n’exécute les commandes de pré-déploiement que sur les services payants. Le conteneur applique donc `alembic upgrade head` à chaque démarrage, avant Uvicorn. Alembic n’applique que les migrations manquantes.

## Variables configurées

Le Blueprint crée ou relie ces valeurs sans stocker de secret dans Git :

| Variable | Configuration |
| --- | --- |
| `DATABASE_URL` | Chaîne privée de la base Render PostgreSQL, fournie par référence Blueprint. Le backend la convertit pour psycopg 3. |
| `SECRET_KEY` | Valeur aléatoire générée par Render. |
| `BREVO_API_KEY` | Saisie manuelle dans Render. Laisser vide tant qu’aucun envoi n’est voulu. |
| `BREVO_SENDER_EMAIL` | Saisie manuelle dans Render; aucun email n’est envoyé par le déploiement. |
| `PUBLIC_APP_URL` | Référence vers `RENDER_EXTERNAL_URL` du service. |
| `CORS_ORIGINS` | Vide par défaut : l’interface est same-origin. Ajouter des origines exactes séparées par des virgules si un autre domaine doit appeler l’API. |
| `COOKIE_SECURE` | `true` en production HTTPS. |
| `INITIAL_ADMIN_*` | Valeurs temporaires saisies dans Render pour créer le premier administrateur au démarrage. |

`INITIAL_ADMIN_PASSWORD` doit avoir au moins 12 caractères. Le script ne l’affiche jamais et enregistre seulement son hash. Après le premier déploiement réussi, supprimer les quatre variables `INITIAL_ADMIN_*` dans l’onglet Environment du service. Le script ne remplace pas un administrateur existant.

## Étapes dans Render

1. Vérifier que la branche `deploiement-render` contient les fichiers de déploiement et est accessible au fournisseur Git lié à Render.
2. Ouvrir le [Dashboard Render](https://dashboard.render.com/), choisir **New** puis **Blueprint** / **Blueprint Instance**.
3. Connecter le dépôt AMIC Connect et choisir la branche `deploiement-render`. Vérifier que le chemin Blueprint est `render.yaml` à la racine.
4. Lire le plan affiché avant de continuer. Le fichier demande un web `Free` et un PostgreSQL `Free` dans `Frankfurt`; ne pas remplacer ces valeurs par une offre payante sans décision explicite.
5. Fournir les variables `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_FIRST_NAME`, `INITIAL_ADMIN_LAST_NAME` et `INITIAL_ADMIN_PASSWORD`. Utiliser une adresse administrateur valide et un mot de passe unique généré hors du dépôt. Ne pas mettre ces valeurs dans un fichier suivi par Git.
6. Laisser `BREVO_API_KEY` et `BREVO_SENDER_EMAIL` vides si aucun email ne doit partir. Le fonctionnement des emails restera indisponible jusqu’à leur configuration volontaire.
7. Déclencher la création du Blueprint. Render crée le service web et la base séparée, construit l’image, exécute les migrations et tente la création initiale de l’administrateur avant d’ouvrir le port.
8. Dans les logs du déploiement, confirmer la fin de `alembic upgrade head`, le message de création initiale ou d’ignorance de l’admin déjà existant, puis le démarrage d’Uvicorn sur `0.0.0.0:$PORT`.
9. Ouvrir `https://<adresse-du-service>/health/database`, puis l’interface à la racine. Recharger directement une route React, vérifier la connexion admin et ouvrir `/docs` pour l’API.
10. Supprimer immédiatement les variables `INITIAL_ADMIN_*` du service Render. Conserver le mot de passe uniquement dans le gestionnaire sécurisé de l’organisation.
11. Avant des données réelles, sauvegarder les données et choisir une base qui ne soit pas gratuite/expirante, un plan web durable et une solution d’images persistante. Le profil `free` actuel n’est pas adapté à la production durable.

Render ne donne pas de Shell ou SSH aux web services gratuits. C’est pourquoi la création initiale de l’admin utilise des variables temporaires au démarrage au lieu d’une commande saisie dans un shell. Le script interactif existant `amic-backend/scripts/create_admin.py` reste disponible sur les environnements qui proposent un Shell.

## Proxy, HTTPS, cookies et limite de requêtes

Render termine TLS à son proxy et transmet les requêtes au port interne du service. Le Dockerfile écoute sur `0.0.0.0` et le port `$PORT` (10000 par défaut). Il active les en-têtes proxy Uvicorn, et `slowapi` utilise l’adresse client exposée par Uvicorn pour la clé de limitation. Render indique que le port interne d’un web service n’est pas directement joignable depuis Internet; Uvicorn accepte donc les en-têtes transférés sur ce service derrière l’entrée Render. Ne réutilisez pas cette commande telle quelle derrière un autre proxy sans revoir sa liste d’adresses de confiance.

Le limiteur actuel conserve ses compteurs en mémoire dans un processus. Le Blueprint garde un seul processus et une instance. Si le service est mis à l’échelle sur plusieurs processus/instances, les compteurs ne seront pas partagés; il faudra alors un stockage distribué. L’API same-origin n’a pas besoin d’un CORS permissif. Le WebSocket valide l’origine same-origin ou une origine exacte de `CORS_ORIGINS`. Les cookies d’authentification sont configurés avec `Secure` en production.

## Images et coûts de stockage

Les routes actuelles enregistrent les images d’événements, formations, webinaires et intervenants dans `amic-backend/uploads/{type}` et stockent leur chemin dans PostgreSQL. Dans l’image Docker, ce répertoire est `/app/uploads`. Sans volume dédié, ces fichiers ne survivent pas à un redémarrage, un redéploiement ou un remplacement d’instance; ils ne sont pas dans PostgreSQL.

| Option | Persistance et coût indicatif |
| --- | --- |
| Render Persistent Disk monté sur `/app/uploads` | Conserve les fichiers sous ce chemin après redémarrage/redéploiement. Réservé aux services web payants, un seul service/instance peut y accéder, et le déploiement n’est pas zero-downtime. Le tarif Render affiché est de 0,25 USD par Go et par mois; le compute du web est facturé séparément. |
| Stockage objet compatible S3 (par exemple Cloudflare R2) | Adapté aux fichiers partagés entre instances. R2 Standard affiche 0,015 USD/Go-mois jusqu’au 31 décembre 2026 puis 0,0185 USD/Go-mois à partir du 1er janvier 2027; opérations au-delà des quotas incluses facturées, transfert sortant R2 sans frais. Il faut adapter le code d’upload et de lecture avant usage. |
| Garder les images uniquement dans la base PostgreSQL | Les blobs augmentent la taille et le coût de la base et de ses sauvegardes; cette application stocke actuellement des chemins de fichier, donc cela demanderait un changement applicatif. |

Les montants sont en USD et peuvent changer. Le tableau de [tarifs Render](https://render.com/pricing), la [documentation des disques Render](https://render.com/docs/disks) et les [tarifs R2](https://developers.cloudflare.com/r2/pricing/) sont les références à vérifier au moment du choix. Aucune de ces options payantes n’est activée dans le Blueprint.

## Vérification locale du conteneur de production

Le Dockerfile de production compile le frontend sans copier les `.env` locaux, puis démarre FastAPI avec PostgreSQL. Pour vérifier sans données réelles, construire l’image et lancer une base locale neuve dédiée avec les variables indiquées dans `.env.example`; le test doit contrôler `SELECT current_database()` avant toute migration. Ne remplacez pas cette cible par une base existante ou `amic_db`.

Après ce test, `./check.sh` relance les tests backend sur son environnement isolé `amic_e2e`, les tests frontend, le build, le lint et Playwright. Un échec de lint reste un échec affiché; le script ne le masque pas.
