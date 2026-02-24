from logging.config import fileConfig
from sqlalchemy import engine_from_config, pool, text
from alembic import context
import os
import sys

# Add the parent directory to the path so we can import from app
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(__file__), '..')))

# Import your models - adjust this import based on your project structure
# Common patterns:
# from app.models import Base
# from app.db.models import Base
# from models import Base
from app.database import Base
# this is the Alembic Config object
config = context.config

# Get database URL from environment variable if not in alembic.ini
# This is useful for different environments (dev, staging, prod)
if not config.get_main_option("sqlalchemy.url"):
    # Try to get from environment variable
    db_url = os.getenv("DATABASE_URL")
    if db_url:
        # Supabase uses postgres:// but SQLAlchemy needs postgresql://
        if db_url.startswith("postgres://"):
            db_url = db_url.replace("postgres://", "postgresql://", 1)
        config.set_main_option("sqlalchemy.url", db_url)

# Interpret the config file for Python logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Set target metadata from your models
target_metadata = Base.metadata


def include_object(object, name, type_, reflected, compare_to):
    """
    Exclude Supabase-managed schemas and tables from migrations.
    
    This prevents Alembic from trying to manage:
    - auth schema (Supabase Auth)
    - storage schema (Supabase Storage)
    - extensions schema (PostgreSQL extensions)
    - realtime schema (Supabase Realtime)
    - graphql schema (if using PostgREST/GraphQL)
    - vault schema (Supabase Vault)
    """
    # Exclude entire Supabase schemas
    if type_ == "table" and object.schema in [
        "auth",
        "storage", 
        "extensions",
        "realtime",
        "graphql",
        "graphql_public",
        "vault",
        "pgsodium",
        "pgsodium_masks",
        "supabase_functions",
        "information_schema",
        "pg_catalog"
    ]:
        return False
    
    # Exclude Supabase internal tables in public schema
    if type_ == "table" and name in [
        "schema_migrations",
        "supabase_migrations",
        "migrations",
        "seed_files"
    ]:
        return False
    
    # Exclude Supabase functions
    if type_ == "function" and object.schema in ["auth", "storage", "extensions"]:
        return False
    
    return True


def run_migrations_offline() -> None:
    """
    Run migrations in 'offline' mode.
    
    This configures the context with just a URL and not an Engine,
    though an Engine is acceptable here as well. By skipping the Engine
    creation we don't even need a DBAPI to be available.
    
    Calls to context.execute() here emit the given string to the
    script output.
    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        include_object=include_object,
        include_schemas=True,
        version_table_schema="public",  # Store alembic version in public schema
        compare_type=True,  # Detect column type changes
        compare_server_default=True,  # Detect server default changes
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """
    Run migrations in 'online' mode.
    
    In this scenario we need to create an Engine and associate
    a connection with the context.
    """
    # Get configuration
    configuration = config.get_section(config.config_ini_section, {})
    
    # Create connectable
    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        # Set search_path to include auth schema for foreign key resolution
        # This is CRITICAL for foreign keys to auth.users to work
        connection.execute(text("SET search_path TO public, auth, extensions"))
        connection.commit()
        
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_object=include_object,
            include_schemas=True,
            version_table_schema="public",  # Store alembic version in public schema
            compare_type=True,  # Detect column type changes
            compare_server_default=True,  # Detect server default changes
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()