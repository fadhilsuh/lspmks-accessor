import importlib
import importlib.util
import pkgutil
from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool

import app.core.identity
import app.modules
from app.core.db import Base
from app.core.settings import settings

# Every app/modules/<domain>/models.py, so Base.metadata holds all tables and a new module
# needs no registration here.
for module in pkgutil.iter_modules(app.modules.__path__):
    if importlib.util.find_spec(f"app.modules.{module.name}.models"):
        importlib.import_module(f"app.modules.{module.name}.models")

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata
COMPARE = {"compare_type": True, "compare_server_default": True}


def run_migrations_offline() -> None:
    context.configure(
        url=settings.database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        **COMPARE,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    # The psycopg (v3) URL works for a sync engine too.
    connectable = create_engine(settings.database_url, poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, **COMPARE)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
