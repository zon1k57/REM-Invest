from pathlib import Path

from yoyo import step

SEED_FILE = Path(__file__).resolve().parents[1] / "database" / "seed.sql"


def apply_seed_data(connection):
    seed_sql = SEED_FILE.read_text(encoding="utf-8")
    with connection.cursor() as cursor:
        for statement in seed_sql.split(";"):
            statement = statement.strip()
            if statement:
                cursor.execute(statement)


steps = [step(apply_seed_data)]
