#!/usr/bin/env bash
# The API gate, same as CI: lint, format, types, import contracts, tests (needs Postgres).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
uv run ruff check .
uv run ruff format --check .
uv run pyrefly check
uv run lint-imports
uv run pytest -q
