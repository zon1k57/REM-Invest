import json
from typing import Any


def insert_audit_log(
    cursor: Any,
    actor_id: int,
    entity_type: str,
    entity_id: int,
    action: str,
    changes: dict[str, Any],
) -> None:
    cursor.execute(
        """
        INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, changes)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (actor_id, entity_type, entity_id, action, json.dumps(changes)),
    )


def decode_audit_changes(value: Any) -> dict[str, Any]:
    if isinstance(value, str):
        decoded = json.loads(value)
        return decoded if isinstance(decoded, dict) else {}
    return value if isinstance(value, dict) else {}
