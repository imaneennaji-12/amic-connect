#!/usr/bin/env bash
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="$ROOT_DIR/amic-frontend"
COMPOSE=(docker compose -p amic-e2e -f "$ROOT_DIR/docker-compose.e2e.yml")
STEP_NAMES=()
STEP_RESULTS=()
overall_status=0
stack_ready=0

run_step() {
  local name="$1"
  shift
  printf '\n== %s ==\n' "$name"
  if "$@"; then
    STEP_NAMES+=("$name")
    STEP_RESULTS+=("PASS")
  else
    local result=$?
    STEP_NAMES+=("$name")
    STEP_RESULTS+=("FAIL ($result)")
    overall_status=1
  fi
}

print_summary() {
  printf '\n== Résumé check.sh ==\n'
  for index in "${!STEP_NAMES[@]}"; do
    printf '%-48s %s\n' "${STEP_NAMES[$index]}" "${STEP_RESULTS[$index]}"
  done
}

verify_compose_target() {
  "${COMPOSE[@]}" config --format json | python3 -c '
import json, sys
config = json.load(sys.stdin)
db = config["services"]["db"].get("environment", {})
backend = config["services"]["backend"].get("environment", {})
url = backend.get("DATABASE_URL", "")
valid = (
    db.get("POSTGRES_DB") == "amic_e2e"
    and url.startswith("postgresql+psycopg://")
    and url.rsplit("/", 1)[-1] == "amic_e2e"
    and backend.get("BREVO_API_KEY", "") == ""
)
if not valid:
    raise SystemExit("Refus: Compose E2E doit cibler amic_e2e avec BREVO_API_KEY vide.")
print("Cible statique vérifiée: amic_e2e; BREVO_API_KEY vide.")
'
}

verify_live_database() {
  "${COMPOSE[@]}" exec -T backend python -c '
import os, sys
from sqlalchemy import create_engine, text
engine = create_engine(os.environ["DATABASE_URL"])
with engine.connect() as connection:
    database = connection.execute(text("SELECT current_database()")).scalar_one()
engine.dispose()
print(f"Base réellement connectée: {database}")
if database != "amic_e2e":
    raise SystemExit("Arrêt de sécurité: seule amic_e2e est autorisée.")
if os.environ.get("BREVO_API_KEY", "") != "":
    raise SystemExit("Arrêt de sécurité: BREVO_API_KEY doit rester vide.")
'
}

wait_for_services() {
  local attempt
  for attempt in $(seq 1 40); do
    if curl --silent --show-error --fail http://127.0.0.1:18080/health >/dev/null \
      && curl --silent --show-error --fail http://127.0.0.1:15173/ >/dev/null; then
      echo "API et frontend E2E disponibles."
      return 0
    fi
    sleep 2
  done
  echo "Les services E2E ne sont pas disponibles après 80 secondes." >&2
  return 1
}

printf 'Vérification de la cible E2E avant toute migration ou donnée de test…\n'
if ! verify_compose_target; then
  echo "Résumé: arrêt avant tests, cible Compose non autorisée." >&2
  exit 1
fi

run_step "Démarrage de l’environnement isolé amic_e2e" "${COMPOSE[@]}" up -d --build
if [[ "${STEP_RESULTS[-1]}" == "PASS" ]]; then
  stack_ready=1
fi

if (( stack_ready )); then
  if ! wait_for_services; then
    STEP_NAMES+=("Disponibilité API et frontend E2E")
    STEP_RESULTS+=("FAIL")
    overall_status=1
    stack_ready=0
  fi
fi

if (( stack_ready )); then
  if ! verify_live_database; then
    STEP_NAMES+=("Garde-fou base réellement connectée")
    STEP_RESULTS+=("FAIL")
    echo "Arrêt immédiat: aucune migration ni aucun test ne sera lancé." >&2
    print_summary
    echo "Résultat global: ÉCHEC" >&2
    exit 1
  else
    STEP_NAMES+=("Garde-fou base réellement connectée")
    STEP_RESULTS+=("PASS")
  fi
fi

if (( stack_ready )); then
  run_step "Migrations sur amic_e2e" "${COMPOSE[@]}" exec -T backend alembic upgrade head
  if [[ "${STEP_RESULTS[-1]}" == "PASS" ]]; then
    run_step "Préparation du compte admin E2E" "${COMPOSE[@]}" exec -T backend python /app/scripts/e2e_seed_admin.py
  fi
  run_step "Tests backend PostgreSQL (amic_e2e)" "${COMPOSE[@]}" exec -T backend python -m pytest -q /app/tests
else
  for name in "Migrations sur amic_e2e" "Préparation du compte admin E2E" "Tests backend PostgreSQL (amic_e2e)"; do
    STEP_NAMES+=("$name")
    STEP_RESULTS+=("SKIP")
  done
fi

run_step "Tests frontend" npm --prefix "$FRONTEND_DIR" test
run_step "Build frontend" npm --prefix "$FRONTEND_DIR" run build
run_step "Lint frontend" npm --prefix "$FRONTEND_DIR" run lint

if (( stack_ready )); then
  run_step "Tests E2E Playwright" npm --prefix "$FRONTEND_DIR" run test:e2e
else
  STEP_NAMES+=("Tests E2E Playwright")
  STEP_RESULTS+=("SKIP")
fi

print_summary

if (( overall_status )); then
  echo "Résultat global: ÉCHEC" >&2
else
  echo "Résultat global: SUCCÈS"
fi
exit "$overall_status"
