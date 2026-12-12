import os
import re
from pathlib import Path
from urllib.parse import quote

import pymysql
from dotenv import load_dotenv
from yoyo import get_backend, read_migrations

BACKEND_DIR = Path(__file__).resolve().parents[1]
MIGRATIONS_DIR = BACKEND_DIR / "migrations"
DATABASE_NAME_PATTERN = re.compile(r"[A-Za-z0-9_]+\Z")


def main() -> None:
    load_dotenv(BACKEND_DIR / ".env")

    user = os.getenv("DATABASE_USER", "root")
    password = os.getenv("DATABASE_PASSWORD", "")
    host = os.getenv("DATABASE_HOST", "localhost")
    port = int(os.getenv("DATABASE_PORT", "3306"))
    database_name = os.getenv("DATABASE_NAME", "rem_invest")
    if not DATABASE_NAME_PATTERN.fullmatch(database_name):
        raise ValueError("DATABASE_NAME may contain only letters, numbers, and underscores")

    with pymysql.connect(
        host=host,
        port=port,
        user=user,
        password=password,
        charset="utf8mb4",
        autocommit=True,
    ) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{database_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )

    database_url = (
        f"mysql://{quote(user, safe='')}:{quote(password, safe='')}"
        f"@{host}:{port}/{database_name}"
    )
    backend = get_backend(database_url)
    migrations = read_migrations(str(MIGRATIONS_DIR))
    with backend.lock():
        pending = backend.to_apply(migrations)
        pending_count = len(pending)
        backend.apply_migrations(pending)

    print(f"Applied {pending_count} database migration(s).")


if __name__ == "__main__":
    main()
