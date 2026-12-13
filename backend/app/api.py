from collections import defaultdict
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, status
from pymysql.connections import Connection

from app.auth import CurrentUser
from app.audit import decode_audit_changes, insert_audit_log
from app.database import get_db
from app.schemas import (
    InvestmentSettingsUpdate,
    PlanReviewUpdate,
    PlanWrite,
    ProfileUpdate,
    ProjectInvestmentCreate,
    ProjectSplitsUpdate,
    UserAccessUpdate,
    UserCapitalUpdate,
)

router = APIRouter(prefix="/api", tags=["portal"])
DbConnection = Annotated[Connection, Depends(get_db)]
LOCATION_KEYS = {
    "Skopje Center": "loc_center",
    "Karpos": "loc_karpos",
    "Kisela Voda": "loc_kisela",
    "Aerodrom": "loc_aerodrom",
    "Balkans": "loc_region",
    "Ohrid": "loc_ohrid",
}


def _admin_user(user: CurrentUser) -> CurrentUser:
    if not user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return user


AdminUser = Annotated[CurrentUser, Depends(_admin_user)]


@router.get("/portal")
def get_portal(user: CurrentUser, connection: DbConnection) -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute("SELECT id, name FROM categories ORDER BY id")
        categories = cursor.fetchall()

        cursor.execute(
            """
            SELECT category_id, performance_year, return_pct
            FROM category_performance
            ORDER BY performance_year
            """
        )
        performances = cursor.fetchall()

        cursor.execute(
            """
            SELECT category_id, allocated
            FROM category_allocations
            WHERE user_id = %s
            """,
            (user.id,),
        )
        allocations = {row["category_id"]: row["allocated"] for row in cursor.fetchall()}

        cursor.execute(
            """
            SELECT id, capital, status
            FROM investment_plans
            WHERE user_id = %s
            ORDER BY created_at DESC, id DESC
            LIMIT 1
            """,
            (user.id,),
        )
        latest_plan = cursor.fetchone()
        if latest_plan and latest_plan["status"] != "cancelled":
            cursor.execute(
                """
                SELECT category_id, allocated
                FROM plan_allocations
                WHERE plan_id = %s
                """,
                (latest_plan["id"],),
            )
            latest_allocations = cursor.fetchall()
            if latest_allocations:
                allocations = {row["category_id"]: row["allocated"] for row in latest_allocations}

        cursor.execute(
            """
            SELECT p.id, p.name, p.price, p.invested, p.target_return, p.realized_return,
                   p.location, p.image, c.name AS category,
                   (
                       SELECT pu.progress
                       FROM project_updates pu
                       WHERE pu.project_id = p.id
                       ORDER BY pu.created_at DESC, pu.id DESC
                       LIMIT 1
                   ) AS progress
            FROM projects p
            JOIN categories c ON c.id = p.category_id
            ORDER BY p.id
            """
        )
        project_rows = cursor.fetchall()

        cursor.execute(
            """
            SELECT pu.project_id, pu.title, pu.details, pu.progress, pu.created_at
            FROM project_updates pu
            ORDER BY pu.created_at DESC, pu.id DESC
            """
        )
        update_rows = cursor.fetchall()

        cursor.execute(
            """
            SELECT project_id, SUM(amount) AS amount
            FROM project_investments
            WHERE user_id = %s AND status = 'active'
            GROUP BY project_id
            """,
            (user.id,),
        )
        my_investments = {
            row["project_id"]: {
                "project_id": row["project_id"],
                "amount": row["amount"],
                "splits": {},
            }
            for row in cursor.fetchall()
        }

        cursor.execute(
            """
            SELECT pcs.project_id, c.name AS category, pcs.allocated
            FROM project_category_splits pcs
            JOIN categories c ON c.id = pcs.category_id
            WHERE pcs.user_id = %s
            """,
            (user.id,),
        )
        for row in cursor.fetchall():
            investment = my_investments.get(row["project_id"])
            if investment is not None:
                investment["splits"][row["category"]] = row["allocated"]

    performance_by_category: dict[int, dict[int, float]] = defaultdict(dict)
    for row in performances:
        performance_by_category[row["category_id"]][row["performance_year"]] = float(row["return_pct"])
    years = sorted({row["performance_year"] for row in performances})

    category_data = []
    for category in categories:
        history_by_year = performance_by_category[category["id"]]
        history = [history_by_year.get(year, 0.0) for year in years]
        category_data.append(
            {
                "id": category["id"],
                "key": category["name"],
                "historical": sum(history) / len(history) if history else 0.0,
                "history": history,
                "share": allocations.get(category["id"], 0),
            }
        )

    updates_by_project: dict[int, list[dict[str, Any]]] = defaultdict(list)
    activity = []
    for row in update_rows:
        update = {
            "title": row["title"],
            "details": row["details"] or "",
            "progress": row["progress"],
            "created_at": row["created_at"],
        }
        updates_by_project[row["project_id"]].append(update)
        if len(activity) < 3:
            activity.append(
                {
                    "text": row["title"],
                    "detail": row["details"] or "",
                    "value": row["progress"] or 0,
                    "type": "done" if row["progress"] == 100 else "progress",
                }
            )

    project_data = []
    for project in project_rows:
        progress = project["progress"]
        if progress is None:
            progress = min(100, round(project["invested"] / project["price"] * 100)) if project["price"] else 0
        is_completed = progress >= 100
        project_return = (
            project["realized_return"]
            if is_completed and project["realized_return"] is not None
            else project["target_return"]
        )
        project_data.append(
            {
                "id": project["id"],
                "name": project["name"],
                "status": "completed" if is_completed else "active",
                "cat": project["category"],
                "place": LOCATION_KEYS.get(project["location"], project["location"]),
                "invested": project["invested"],
                "target": project["price"],
                "ret": float(project_return or 0),
                "progress": progress,
                "art": (project["id"] - 1) % 4 + 1,
                "image": project["image"],
                "updates": updates_by_project.get(project["id"], []),
            }
        )

    plan = {
        "id": latest_plan["id"] if latest_plan else None,
        "capital": latest_plan["capital"] if latest_plan else user.capital,
        "confirmed": latest_plan["status"] == "confirmed" if latest_plan else False,
    }
    return {
        "user": user.model_dump(),
        "capital": user.capital,
        "investable_percent": user.investable_percent,
        "plan": plan,
        "years": years,
        "categories": category_data,
        "projects": project_data,
        "my_investments": list(my_investments.values()),
        "activity": activity,
        "is_admin": user.is_admin,
    }


@router.put("/me/profile")
def update_profile(payload: ProfileUpdate, user: CurrentUser, connection: DbConnection) -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT first_name, last_name, privacy FROM users WHERE id = %s FOR UPDATE",
            (user.id,),
        )
        previous = cursor.fetchone()
        if previous is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        first_name = payload.first_name.strip()
        last_name = payload.last_name.strip()
        cursor.execute(
            """
            UPDATE users
            SET first_name = %s, last_name = %s, privacy = %s
            WHERE id = %s
            """,
            (first_name, last_name, payload.privacy, user.id),
        )
        insert_audit_log(
            cursor,
            user.id,
            "user",
            user.id,
            "user.profile.updated",
            {
                "before": {
                    "first_name": previous["first_name"],
                    "last_name": previous["last_name"],
                    "privacy": bool(previous["privacy"]),
                },
                "after": {
                    "first_name": first_name,
                    "last_name": last_name,
                    "privacy": payload.privacy,
                },
            },
        )
    connection.commit()
    return {"first_name": first_name, "last_name": last_name, "privacy": payload.privacy}


@router.put("/me/investment-settings")
def update_investment_settings(
    payload: InvestmentSettingsUpdate,
    user: CurrentUser,
    connection: DbConnection,
) -> dict[str, int]:
    with connection.cursor() as cursor:
        cursor.execute("SELECT capital, investable_percent FROM users WHERE id = %s FOR UPDATE", (user.id,))
        account = cursor.fetchone()
        cursor.execute(
            """
            SELECT COALESCE(SUM(amount), 0) AS invested
            FROM project_investments
            WHERE user_id = %s AND status = 'active'
            """,
            (user.id,),
        )
        invested = cursor.fetchone()["invested"]
        if account["capital"] * payload.investable_percent // 100 < invested:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The investment limit cannot be lower than your existing investments",
            )
        cursor.execute(
            "UPDATE users SET investable_percent = %s WHERE id = %s",
            (payload.investable_percent, user.id),
        )
        insert_audit_log(
            cursor,
            user.id,
            "user",
            user.id,
            "user.investable_percent.updated",
            {
                "before": account["investable_percent"],
                "after": payload.investable_percent,
            },
        )
    connection.commit()
    return {"investable_percent": payload.investable_percent}


@router.put("/me/plan")
def save_plan(payload: PlanWrite, user: CurrentUser, connection: DbConnection) -> dict[str, Any]:
    allocation_ids = [allocation.category_id for allocation in payload.allocations]
    if len(allocation_ids) != len(set(allocation_ids)):
        raise HTTPException(status_code=422, detail="Each category may be allocated once")
    total = sum(allocation.allocated for allocation in payload.allocations)
    if total > 100 or (payload.status == "confirmed" and (total == 0 or user.capital == 0)):
        raise HTTPException(status_code=422, detail="A confirmed plan needs capital and an allocation from 1% to 100%")

    with connection.cursor() as cursor:
        cursor.execute("SELECT id, name FROM categories")
        categories = {row["id"]: row["name"] for row in cursor.fetchall()}
        existing_ids = set(categories)
        if not set(allocation_ids).issubset(existing_ids):
            raise HTTPException(status_code=422, detail="Unknown category")

        cursor.execute(
            """
            INSERT INTO investment_plans (user_id, capital, status, confirmed_at)
            VALUES (%s, %s, %s, IF(%s = 'confirmed', UTC_TIMESTAMP(), NULL))
            """,
            (user.id, user.capital, payload.status, payload.status),
        )
        plan_id = cursor.lastrowid

        cursor.executemany(
            """
            INSERT INTO plan_allocations (plan_id, category_id, allocated)
            VALUES (%s, %s, %s)
            """,
            [(plan_id, allocation.category_id, allocation.allocated) for allocation in payload.allocations],
        )
        if payload.status == "confirmed":
            cursor.execute("DELETE FROM category_allocations WHERE user_id = %s", (user.id,))
            cursor.executemany(
                """
                INSERT INTO category_allocations (user_id, category_id, allocated)
                VALUES (%s, %s, %s)
                """,
                [(user.id, allocation.category_id, allocation.allocated) for allocation in payload.allocations],
            )
        insert_audit_log(
            cursor,
            user.id,
            "investment_plan",
            plan_id,
            "plan.created",
            {
                "status": payload.status,
                "capital": user.capital,
                "allocation_total": total,
                "allocations": {
                    categories[allocation.category_id]: allocation.allocated
                    for allocation in payload.allocations
                },
            },
        )
    connection.commit()
    return {"id": plan_id, "capital": user.capital, "status": payload.status, "allocation_total": total}


@router.post("/projects/{project_id}/investments", status_code=status.HTTP_201_CREATED)
def invest_in_project(
    project_id: int,
    payload: ProjectInvestmentCreate,
    user: CurrentUser,
    connection: DbConnection,
) -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT capital, investable_percent FROM users WHERE id = %s FOR UPDATE",
            (user.id,),
        )
        user_row = cursor.fetchone()
        cursor.execute(
            "SELECT p.id, p.name, p.price, p.invested FROM projects p WHERE p.id = %s FOR UPDATE",
            (project_id,),
        )
        project = cursor.fetchone()
        if project is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        cursor.execute(
            """
            SELECT COALESCE(SUM(amount), 0) AS invested
            FROM project_investments
            WHERE user_id = %s AND status = 'active'
            """,
            (user.id,),
        )
        total_invested = cursor.fetchone()["invested"]
        investment_budget = user_row["capital"] * user_row["investable_percent"] // 100
        account_available = max(0, investment_budget - total_invested)
        project_available = max(0, project["price"] - project["invested"])
        if payload.amount > account_available or payload.amount > project_available:
            raise HTTPException(
                status_code=422,
                detail={
                    "message": "Investment exceeds the remaining account or project budget",
                    "account_available": account_available,
                    "project_available": project_available,
                },
            )

        cursor.execute(
            """
            INSERT INTO project_investments (user_id, project_id, amount, status)
            VALUES (%s, %s, %s, 'active')
            """,
            (user.id, project_id, payload.amount),
        )
        new_invested = project["invested"] + payload.amount
        progress = min(100, new_invested * 100 // project["price"]) if project["price"] else 100
        cursor.execute("UPDATE projects SET invested = %s WHERE id = %s", (new_invested, project_id))
        cursor.execute(
            """
            INSERT INTO project_updates (project_id, author_id, title, details, progress)
            VALUES (%s, %s, 'Funding progress updated', %s, %s)
            """,
            (project_id, user.id, f"Project funding progress is now {progress}%.", progress),
        )
        insert_audit_log(
            cursor,
            user.id,
            "project",
            project_id,
            "project.investment.created",
            {
                "amount": payload.amount,
                "project": project["name"],
                "project_invested_before": project["invested"],
                "project_invested_after": new_invested,
                "progress_after": progress,
            },
        )
        cursor.execute(
            """
            SELECT COALESCE(SUM(amount), 0) AS amount
            FROM project_investments
            WHERE user_id = %s AND project_id = %s AND status = 'active'
            """,
            (user.id, project_id),
        )
        my_total = cursor.fetchone()["amount"]
    connection.commit()
    return {
        "project_id": project_id,
        "invested": new_invested,
        "progress": progress,
        "status": "completed" if progress == 100 else "active",
        "my_invested": my_total,
    }


@router.put("/projects/{project_id}/splits")
def update_project_splits(
    project_id: int,
    payload: ProjectSplitsUpdate,
    user: CurrentUser,
    connection: DbConnection,
) -> dict[str, Any]:
    allocation_ids = [allocation.category_id for allocation in payload.allocations]
    if len(allocation_ids) != len(set(allocation_ids)):
        raise HTTPException(status_code=422, detail="Each category may be allocated once")
    total = sum(allocation.allocated for allocation in payload.allocations)
    if total > 100:
        raise HTTPException(status_code=422, detail="Project category splits cannot exceed 100%")

    with connection.cursor() as cursor:
        cursor.execute("SELECT id, name FROM projects WHERE id = %s", (project_id,))
        project = cursor.fetchone()
        if project is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
        cursor.execute(
            """
            SELECT COALESCE(SUM(amount), 0) AS invested
            FROM project_investments
            WHERE user_id = %s AND project_id = %s AND status = 'active'
            """,
            (user.id, project_id),
        )
        if cursor.fetchone()["invested"] == 0:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invest in this project before splitting it")

        cursor.execute("SELECT id, name FROM categories")
        categories = {row["id"]: row["name"] for row in cursor.fetchall()}
        existing_ids = set(categories)
        if not set(allocation_ids).issubset(existing_ids):
            raise HTTPException(status_code=422, detail="Unknown category")

        cursor.execute(
            """
            SELECT category_id, allocated
            FROM project_category_splits
            WHERE user_id = %s AND project_id = %s
            """,
            (user.id, project_id),
        )
        previous_splits = {
            categories[row["category_id"]]: row["allocated"]
            for row in cursor.fetchall()
        }
        new_splits = {
            categories[allocation.category_id]: allocation.allocated
            for allocation in payload.allocations
        }

        cursor.execute(
            "DELETE FROM project_category_splits WHERE user_id = %s AND project_id = %s",
            (user.id, project_id),
        )
        cursor.executemany(
            """
            INSERT INTO project_category_splits (user_id, project_id, category_id, allocated)
            VALUES (%s, %s, %s, %s)
            """,
            [
                (user.id, project_id, allocation.category_id, allocation.allocated)
                for allocation in payload.allocations
            ],
        )
        insert_audit_log(
            cursor,
            user.id,
            "project",
            project_id,
            "project.investment.splits.updated",
            {
                "project": project["name"],
                "before": previous_splits,
                "after": new_splits,
                "allocation_total": total,
            },
        )
    connection.commit()
    return {"project_id": project_id, "allocation_total": total}


@router.get("/admin/summary")
def admin_summary(user: AdminUser, connection: DbConnection) -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT u.id, u.first_name, u.last_name, u.email, u.capital, u.is_active,
                   EXISTS (SELECT 1 FROM admins a WHERE a.user_id = u.id) AS is_admin
            FROM users u
            ORDER BY u.id
            """
        )
        users = cursor.fetchall()
        cursor.execute(
            """
            SELECT p.id, p.capital, COUNT(pa.id) AS category_count,
                   u.first_name, u.last_name, u.email
            FROM investment_plans p
            JOIN users u ON u.id = p.user_id
            LEFT JOIN plan_allocations pa ON pa.plan_id = p.id
            WHERE p.status = 'draft'
            GROUP BY p.id, p.capital, u.first_name, u.last_name, u.email
            ORDER BY p.created_at
            """
        )
        plans = cursor.fetchall()
        cursor.execute(
            """
            SELECT al.id, al.entity_type, al.entity_id, al.action, al.changes, al.created_at,
                   actor.first_name AS actor_first_name, actor.last_name AS actor_last_name,
                   CASE
                       WHEN al.entity_type = 'user' AND al.actor_id <> al.entity_id
                           THEN CONCAT(user_subject.first_name, ' ', user_subject.last_name)
                       WHEN al.entity_type = 'investment_plan' AND al.actor_id <> plan_user.id
                           THEN CONCAT(plan_user.first_name, ' ', plan_user.last_name)
                       WHEN al.entity_type = 'project' THEN project_subject.name
                       ELSE NULL
                   END AS subject
            FROM audit_logs al
            LEFT JOIN users actor ON actor.id = al.actor_id
            LEFT JOIN users user_subject
                ON al.entity_type = 'user' AND user_subject.id = al.entity_id
            LEFT JOIN investment_plans plan_subject
                ON al.entity_type = 'investment_plan' AND plan_subject.id = al.entity_id
            LEFT JOIN users plan_user ON plan_user.id = plan_subject.user_id
            LEFT JOIN projects project_subject
                ON al.entity_type = 'project' AND project_subject.id = al.entity_id
            ORDER BY al.created_at DESC, al.id DESC
            LIMIT 20
            """
        )
        audit = cursor.fetchall()
        cursor.execute("SELECT COUNT(*) AS count FROM projects")
        project_count = cursor.fetchone()["count"]
        cursor.execute("SELECT COUNT(*) AS count FROM categories")
        category_count = cursor.fetchone()["count"]

    return {
        "users": [
            {
                "id": row["id"],
                "name": f"{row['first_name']} {row['last_name']}",
                "email": row["email"],
                "capital": row["capital"],
                "role": "role_admin" if row["is_admin"] else "role_investor",
                "access": bool(row["is_active"]),
            }
            for row in users
        ],
        "plans": [
            {
                "id": row["id"],
                "who": f"{row['first_name']} {row['last_name']}",
                "capital": row["capital"],
                "cats": row["category_count"],
            }
            for row in plans
        ],
        "audit": [
            {
                "who": (
                    f"{row['actor_first_name']} {row['actor_last_name']}".strip()
                    if row["actor_first_name"]
                    else "System"
                ),
                "subject": row["subject"] or "",
                "action": row["action"],
                "changes": decode_audit_changes(row["changes"]),
                "when": row["created_at"].strftime("%Y-%m-%d %H:%M"),
            }
            for row in audit
        ],
        "stats": {
            "users": len(users),
            "plans": len(plans),
            "projects": project_count,
            "categories": category_count,
        },
        "is_admin": user.is_admin,
    }


@router.patch("/admin/users/{user_id}/access")
def update_user_access(
    user_id: int,
    payload: UserAccessUpdate,
    admin: AdminUser,
    connection: DbConnection,
) -> dict[str, bool]:
    if user_id == admin.id and not payload.is_active:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You cannot disable your own account")

    with connection.cursor() as cursor:
        cursor.execute("SELECT id, is_active FROM users WHERE id = %s FOR UPDATE", (user_id,))
        user_row = cursor.fetchone()
        if user_row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        cursor.execute("UPDATE users SET is_active = %s WHERE id = %s", (payload.is_active, user_id))
        if not payload.is_active:
            cursor.execute(
                "UPDATE user_sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = %s AND revoked_at IS NULL",
                (user_id,),
            )
        insert_audit_log(
            cursor,
            admin.id,
            "user",
            user_id,
            "user.access.updated",
            {"before": bool(user_row["is_active"]), "after": payload.is_active},
        )
    connection.commit()
    return {"is_active": payload.is_active}


@router.patch("/admin/users/{user_id}/capital")
def update_user_capital(
    user_id: int,
    payload: UserCapitalUpdate,
    admin: AdminUser,
    connection: DbConnection,
) -> dict[str, int]:
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT capital, investable_percent FROM users WHERE id = %s FOR UPDATE",
            (user_id,),
        )
        user_row = cursor.fetchone()
        if user_row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        previous_capital = user_row["capital"]
        cursor.execute(
            """
            SELECT COALESCE(SUM(amount), 0) AS invested
            FROM project_investments
            WHERE user_id = %s AND status = 'active'
            """,
            (user_id,),
        )
        if payload.capital * user_row["investable_percent"] // 100 < cursor.fetchone()["invested"]:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Capital cannot be reduced below the user's existing investments",
            )
        cursor.execute("UPDATE users SET capital = %s WHERE id = %s", (payload.capital, user_id))
        cursor.execute(
            "UPDATE investment_plans SET capital = %s WHERE user_id = %s AND status = 'draft'",
            (payload.capital, user_id),
        )
        insert_audit_log(
            cursor,
            admin.id,
            "user",
            user_id,
            "user.capital.updated",
            {"before": previous_capital, "after": payload.capital},
        )
    connection.commit()
    return {"capital": payload.capital}


@router.patch("/admin/plans/{plan_id}")
def review_plan(
    plan_id: int,
    payload: PlanReviewUpdate,
    admin: AdminUser,
    connection: DbConnection,
) -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT p.user_id, p.capital, p.status, u.is_active
            FROM investment_plans p
            JOIN users u ON u.id = p.user_id
            WHERE p.id = %s AND p.status = 'draft'
            FOR UPDATE
            """,
            (plan_id,),
        )
        plan = cursor.fetchone()
        if plan is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft plan not found")
        if not plan["is_active"]:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The account for this plan is inactive")
        if payload.status == "confirmed":
            cursor.execute(
                """
                SELECT p.capital, COALESCE(SUM(pa.allocated), 0) AS allocation_total
                FROM investment_plans p
                LEFT JOIN plan_allocations pa ON pa.plan_id = p.id
                WHERE p.id = %s
                GROUP BY p.id, p.capital
                """,
                (plan_id,),
            )
            plan_limits = cursor.fetchone()
            if (
                plan_limits["capital"] == 0
                or plan_limits["allocation_total"] == 0
                or plan_limits["allocation_total"] > 100
            ):
                raise HTTPException(
                    status_code=422,
                    detail="A plan needs assigned capital and a non-zero allocation before approval",
                )
        cursor.execute(
            """
            UPDATE investment_plans
            SET status = %s, confirmed_at = IF(%s = 'confirmed', UTC_TIMESTAMP(), NULL)
            WHERE id = %s
            """,
            (payload.status, payload.status, plan_id),
        )
        if payload.status == "confirmed":
            cursor.execute("DELETE FROM category_allocations WHERE user_id = %s", (plan["user_id"],))
            cursor.execute(
                """
                INSERT INTO category_allocations (user_id, category_id, allocated)
                SELECT %s, category_id, allocated
                FROM plan_allocations
                WHERE plan_id = %s
                """,
                (plan["user_id"], plan_id),
            )
        insert_audit_log(
            cursor,
            admin.id,
            "investment_plan",
            plan_id,
            "plan.status.updated",
            {
                "before": plan["status"],
                "after": payload.status,
                "capital": plan["capital"],
            },
        )
    connection.commit()
    return {"id": plan_id, "status": payload.status}
