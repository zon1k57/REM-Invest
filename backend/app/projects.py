from decimal import Decimal
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymysql.connections import Connection

from app.database import get_db
from app.schemas import PublicProjectListRead, PublicProjectRead

router = APIRouter(prefix="/api/projects", tags=["projects"])
DbConnection = Annotated[Connection, Depends(get_db)]
ProjectSort = Literal["newest", "price_asc", "price_desc", "invested_desc"]


def _serialize_project(row: dict[str, Any]) -> dict[str, Any]:
    project = dict(row)
    if project["progress"] is None:
        project["progress"] = min(100, project["invested"] * 100 // project["price"]) if project["price"] else 100
    project["progress"] = int(project["progress"])
    completed = project["progress"] >= 100
    realized_return = project.pop("realized_return")
    target_return = project.pop("target_return")
    return_pct = realized_return if completed and realized_return is not None else target_return
    project["return_pct"] = float(return_pct) if isinstance(return_pct, Decimal) else return_pct
    project["return_label"] = (
        "Realized return" if completed and realized_return is not None
        else "Target return" if target_return is not None
        else None
    )
    project["status"] = "completed" if completed else "active"
    project["updates"] = project.get("updates", [])
    return project


PROJECT_SELECT = """
    SELECT p.id, p.name, p.price, p.invested, p.location, p.image, c.name AS category,
           p.target_return, p.realized_return,
           CASE
               WHEN p.price = 0 THEN 100
               ELSE LEAST(100, FLOOR(p.invested * 100 / p.price))
           END AS progress
    FROM projects p
    JOIN categories c ON c.id = p.category_id
"""


@router.get("", response_model=PublicProjectListRead)
def list_projects(
    connection: DbConnection,
    category: str | None = None,
    min_price: Annotated[int | None, Query(ge=0)] = None,
    max_price: Annotated[int | None, Query(ge=0)] = None,
    sort: ProjectSort = "newest",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=30)] = 9,
) -> dict[str, Any]:
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status_code=422, detail="Minimum target cannot exceed maximum target")

    filters = ["p.price > 0", "p.invested < p.price"]
    parameters: list[Any] = []
    if category:
        filters.append("c.name = %s")
        parameters.append(category)
    if min_price is not None:
        filters.append("p.price >= %s")
        parameters.append(min_price)
    if max_price is not None:
        filters.append("p.price <= %s")
        parameters.append(max_price)

    order_by = {
        "newest": "p.id DESC",
        "price_asc": "p.price ASC, p.id DESC",
        "price_desc": "p.price DESC, p.id DESC",
        "invested_desc": "p.invested DESC, p.id DESC",
    }[sort]
    where_clause = " AND ".join(filters)
    offset = (page - 1) * page_size
    with connection.cursor() as cursor:
        cursor.execute(
            f"SELECT COUNT(*) AS total FROM projects p JOIN categories c ON c.id = p.category_id WHERE {where_clause}",
            parameters,
        )
        total = cursor.fetchone()["total"]
        cursor.execute(
            f"""
            {PROJECT_SELECT}
            WHERE {where_clause}
            ORDER BY {order_by}
            LIMIT %s OFFSET %s
            """,
            [*parameters, page_size, offset],
        )
        items = [_serialize_project(row) for row in cursor.fetchall()]
        cursor.execute(
            "SELECT DISTINCT c.name FROM categories c JOIN projects p ON p.category_id = c.id ORDER BY c.name"
        )
        categories = [row["name"] for row in cursor.fetchall()]

    return {"items": items, "total": total, "page": page, "page_size": page_size, "categories": categories}


@router.get("/{project_id}", response_model=PublicProjectRead)
def get_project(project_id: int, connection: DbConnection) -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute(f"{PROJECT_SELECT} WHERE p.id = %s", (project_id,))
        project = cursor.fetchone()
        if project is not None:
            cursor.execute(
                """
                SELECT title, COALESCE(details, '') AS details, progress, created_at
                FROM project_updates
                WHERE project_id = %s
                ORDER BY created_at DESC, id DESC
                """,
                (project_id,),
            )
            project["updates"] = cursor.fetchall()
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return _serialize_project(project)
