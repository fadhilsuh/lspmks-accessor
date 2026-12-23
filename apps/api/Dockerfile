# Single stage, following uv's "Using uv in Docker" guide.
FROM python:3.14-slim
# Keep in step with mise.toml, setup-uv in .github/workflows/api.yml and the uv_build pin.
COPY --from=ghcr.io/astral-sh/uv:0.13.3 /uv /uvx /bin/

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PATH="/app/.venv/bin:$PATH"
WORKDIR /app

# Dependencies first, in their own layer: only rebuilt when uv.lock changes.
RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --locked --no-dev --no-install-project

COPY pyproject.toml uv.lock alembic.ini ./
COPY alembic ./alembic
COPY src ./src
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev

USER nobody
EXPOSE 8000
# Migrate, create the default admin if APP_ADMIN_* is set, then serve. No seed here: demo data is `just seed`, never part of a deploy.
# ponytail: migrating on start is safe for one replica; with several, run `alembic upgrade head`
# once as a release/pre-deploy step instead.
CMD ["sh", "-c", "alembic upgrade head && { python -m app.admin || echo 'Default admin failed; starting anyway.'; } && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
