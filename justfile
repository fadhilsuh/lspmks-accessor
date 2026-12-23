# Every recipe sees the variables in .env (copied from .env.example by `just setup`).
set dotenv-load
set shell := ["bash", "-euo", "pipefail", "-c"]

api := "apps/api"
web := "apps/web"

# List the recipes
default:
    @just --list

# First run: .env, Postgres, dependencies, schema, demo data
setup:
    test -f .env || cp .env.example .env
    docker compose up -d --wait postgres
    cd {{api}} && uv sync
    cd {{web}} && npm ci
    just migrate seed

# API (reload) and web dev servers; Ctrl+C stops both
dev:
    docker compose up -d --wait postgres
    trap 'kill 0' EXIT; \
      (cd {{api}} && uv run uvicorn app.main:app --reload) & \
      (cd {{web}} && npm run dev) & \
      wait

# The gate CI runs: lint, types, tests for both apps
check:
    cd {{api}} && scripts/check.sh
    cd {{web}} && npm run check

# After an API route/schema change: dump openapi.json, regenerate the web client
gen:
    cd {{api}} && uv run python -m app.openapi
    cd {{web}} && npm run api:gen

# Apply migrations
migrate:
    cd {{api}} && uv run alembic upgrade head

# New migration from the models: just revision "add projects"
revision message:
    cd {{api}} && uv run alembic revision --autogenerate -m "{{message}}"

# Demo company, only into an empty database; refused in production
seed:
    cd {{api}} && uv run python -m app.seed --if-empty

# Scaffold a domain from the items example: just new-module project [projects]
new-module singular plural="":
    scripts/new-module.sh {{singular}} {{plural}}
