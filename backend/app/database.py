import os
from collections.abc import Iterator
from pathlib import Path

import pymysql
from dotenv import load_dotenv
from pymysql.connections import Connection
from pymysql.cursors import DictCursor

BACKEND_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND_DIR / ".env")


def connect_database() -> Connection:
    return pymysql.connect(
        host=os.getenv("DATABASE_HOST", "localhost"),
        port=int(os.getenv("DATABASE_PORT", "3306")),
        user=os.getenv("DATABASE_USER", "root"),
        password=os.getenv("DATABASE_PASSWORD", ""),
        database=os.getenv("DATABASE_NAME", "rem_invest"),
        charset="utf8mb4",
        cursorclass=DictCursor,
        connect_timeout=5,
        init_command="SET time_zone = '+00:00'",
    )


def get_db() -> Iterator[Connection]:
    connection = connect_database()
    try:
        yield connection
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
