import unittest
from datetime import datetime
from decimal import Decimal

from fastapi import HTTPException

from app.projects import get_project, list_projects


class FakeProjectCursor:
    def __init__(self, connection):
        self.connection = connection
        self.row = None
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def execute(self, query, parameters=None):
        normalized = " ".join(query.split())
        self.connection.queries.append((normalized, parameters))
        if "COUNT(*) AS total" in normalized:
            self.row = {
                "total": sum(
                    project["price"] > 0 and project["invested"] < project["price"]
                    for project in self.connection.projects
                )
            }
        elif normalized.startswith("SELECT DISTINCT c.name"):
            self.rows = [{"name": "cat_resale"}, {"name": "cat_construction"}]
        elif normalized.startswith("SELECT title, COALESCE(details"):
            self.rows = self.connection.updates
        elif normalized.startswith("SELECT p.id"):
            if "WHERE p.id = %s" in normalized:
                self.row = self.connection.detail
            else:
                self.rows = [
                    project for project in self.connection.projects
                    if project["price"] > 0 and project["invested"] < project["price"]
                ]

    def fetchone(self):
        return self.row

    def fetchall(self):
        return self.rows


class FakeProjectConnection:
    def __init__(self):
        self.queries = []
        self.projects = [
            {
                "id": 4,
                "name": "Karpos Resale Block",
                "price": 36600,
                "invested": 21230,
                "location": "Karpos",
                "image": None,
                "category": "cat_resale",
                "target_return": Decimal("18.1000"),
                "realized_return": None,
                "progress": None,
            }
        ]
        self.detail = {
            **self.projects[0],
            "id": 9,
            "price": 1000,
            "invested": 1000,
            "progress": 100,
            "target_return": Decimal("12.5000"),
            "realized_return": Decimal("21.2500"),
        }
        self.updates = [
            {
                "title": "Project completed",
                "details": "Final milestone completed.",
                "progress": 100,
                "created_at": datetime(2026, 12, 12, 12, 0),
            }
        ]

    def cursor(self):
        return FakeProjectCursor(self)


class PublicProjectTests(unittest.TestCase):
    def test_project_list_filters_with_parameters_and_serializes_funding_progress(self):
        connection = FakeProjectConnection()
        category = "cat_resale' OR 1=1 --"

        result = list_projects(
            connection,
            category=category,
            min_price=10000,
            max_price=50000,
            sort="price_asc",
            page=2,
            page_size=9,
        )

        listing_query = next(
            (query, parameters)
            for query, parameters in connection.queries
            if query.startswith("SELECT p.id") and "LIMIT %s OFFSET %s" in query
        )
        self.assertIn("c.name = %s", listing_query[0])
        self.assertEqual(listing_query[1], [category, 10000, 50000, 9, 9])
        self.assertEqual(result["items"][0]["progress"], 58)
        self.assertEqual(result["items"][0]["status"], "active")
        self.assertEqual(result["items"][0]["return_pct"], 18.1)
        self.assertEqual(result["items"][0]["return_label"], "Target return")

    def test_project_list_excludes_fully_funded_projects(self):
        connection = FakeProjectConnection()
        connection.projects.append({
            **connection.projects[0],
            "id": 5,
            "name": "Fully funded project",
            "price": 1000,
            "invested": 1000,
        })

        result = list_projects(connection)

        list_query = next(
            query
            for query, _ in connection.queries
            if query.startswith("SELECT p.id") and "LIMIT %s OFFSET %s" in query
        )
        self.assertIn("p.invested < p.price", list_query)
        self.assertEqual(result["total"], 1)
        self.assertEqual([project["name"] for project in result["items"]], ["Karpos Resale Block"])

    def test_project_just_below_target_does_not_round_to_fully_funded(self):
        connection = FakeProjectConnection()
        connection.projects = [{
            **connection.projects[0],
            "price": 1000,
            "invested": 999,
        }]

        result = list_projects(connection)

        self.assertEqual(result["items"][0]["progress"], 99)

    def test_project_detail_includes_realized_return_and_updates(self):
        connection = FakeProjectConnection()

        result = get_project(9, connection)

        self.assertEqual(result["progress"], 100)
        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["return_pct"], 21.25)
        self.assertEqual(result["return_label"], "Realized return")
        self.assertEqual(result["updates"][0]["title"], "Project completed")

    def test_invalid_funding_range_is_rejected_before_database_access(self):
        class NoDatabase:
            def cursor(self):
                raise AssertionError("Invalid range must be rejected before database access")

        with self.assertRaises(HTTPException) as raised:
            list_projects(NoDatabase(), min_price=500, max_price=100)

        self.assertEqual(raised.exception.status_code, 422)

    def test_missing_project_returns_not_found(self):
        connection = FakeProjectConnection()
        connection.detail = None

        with self.assertRaises(HTTPException) as raised:
            get_project(999, connection)

        self.assertEqual(raised.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
