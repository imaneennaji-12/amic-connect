# AMIC Connect

AMIC Connect est une plateforme de gestion des événements, formations et webinaires de l’AMIC. Elle associe une interface React/Vite, une API FastAPI et une base PostgreSQL.

## Architecture

- En développement : frontend Vite, API FastAPI et PostgreSQL via Docker Compose.
- En production Render : un service web Docker sert l’API, le WebSocket et le build React à la même adresse. Les routes React sont renvoyées vers `index.html` après rechargement.
- La base PostgreSQL est un service distinct. Alembic applique les migrations au démarrage du conteneur avant l’ouverture du port HTTP.
- Les images sont actuellement enregistrées dans `amic-backend/uploads`. Sur Render, le système de fichiers du conteneur est éphémère : les images ne survivent pas à un redémarrage ou redéploiement sans stockage dédié.

## Développement local

Le dépôt conserve son Docker Compose de développement. Il utilise des variables PostgreSQL à la racine et `amic-backend/.env` pour le backend; `.env.example` documente les variables d’application sans fournir de secrets. Configurez les fichiers locaux avec une base jetable distincte et ne lancez pas de migration sur `amic_db`.

```bash
docker compose up -d --build
```

- Interface : <http://localhost:5173>
- API : <http://localhost:8000>
- Documentation API : <http://localhost:8000/docs>

Pour arrêter les services sans supprimer les données de développement : `docker compose down` (sans `-v`).

## Tests et qualité

Le script `./check.sh` vérifie sa base PostgreSQL E2E isolée (`amic_e2e`) avant les migrations, puis exécute les tests backend, les tests frontend, le build, le lint et les tests Playwright. Il affiche chaque échec et son résumé.

```bash
./check.sh
```

Le déploiement local du Dockerfile de production et le guide Render se trouvent dans [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).
