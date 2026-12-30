# AMIC Connect

Plateforme AMIC : frontend React/Vite, API FastAPI et base PostgreSQL, lancés avec Docker Compose.

## Démarrage avec Docker

Depuis la racine du dépôt :

```bash
docker compose up -d --build
```

- Frontend : <http://localhost:5173>
- API : <http://localhost:8000>
- Documentation API : <http://localhost:8000/docs>

Commandes utiles :

```bash
docker compose ps
docker compose logs -f backend
docker compose logs -f frontend
docker compose down
```

`docker compose down` conserve le volume PostgreSQL. Ne pas ajouter `-v` si tu veux garder les données.

## Développement frontend

```bash
cd amic-frontend
npm ci
npm run dev
```

Le frontend est disponible sur <http://localhost:5173>. Depuis `amic-frontend`, les commandes disponibles sont :

```bash
npm test
npm run build
npm run lint
```

## Tests backend

Les tests dans `amic-backend/tests` utilisent une base SQLite temporaire via leur fixture; ils ne se connectent pas à `amic_db`.

```bash
docker compose exec -w /app backend python -m pytest -q tests
```

Ne lance pas de migration sur la base configurée par défaut pour tester. Toute migration de vérification doit cibler explicitement `amic_test`.
