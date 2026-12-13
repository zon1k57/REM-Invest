import json
import unittest

from fastapi import HTTPException, Response

from app.audit import decode_audit_changes, insert_audit_log
from app.api import invest_in_project, save_plan, update_project_splits
from app.auth import PASSWORD_HASH, _session_digest, login, register
from app.schemas import (
    LoginRequest,
    PlanWrite,
    ProjectInvestmentCreate,
    ProjectSplitsUpdate,
    RegisterRequest,
)


class FakeCursor:
    def __init__(self, connection):
        self.connection = connection
        self.lastrowid = 7
        self.row = None

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def execute(self, query, parameters=None):
        self.connection.queries.append((query, parameters))
        if "SELECT u.id, u.first_name" in query:
            self.row = self.connection.current_user
        elif "SELECT id, password, is_active FROM users" in query:
            self.row = self.connection.login_user

    def fetchone(self):
        return self.row


class FakeConnection:
    def __init__(self):
        self.queries = []
        self.committed = False
        self.current_user = {
            "id": 7,
            "first_name": "Test",
            "last_name": "Investor",
            "email": "investor@example.test",
            "privacy": False,
            "avatar": None,
            "capital": 0,
            "investable_percent": 50,
            "is_admin": 0,
        }
        self.login_user = None

    def cursor(self):
        return FakeCursor(self)

    def commit(self):
        self.committed = True


class FakeInvestmentCursor:
    def __init__(self, connection):
        self.connection = connection
        self.row = None

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def execute(self, query, parameters=None):
        normalized = " ".join(query.split())
        self.connection.queries.append((normalized, parameters))
        if normalized.startswith("SELECT capital, investable_percent FROM users"):
            self.row = {"capital": 1000, "investable_percent": 50}
        elif normalized.startswith("SELECT p.id, p.name, p.price, p.invested FROM projects"):
            self.row = {"id": 3, "name": "Test Project", "price": 5000, "invested": 1000}
        elif "SELECT COALESCE(SUM(amount), 0) AS invested FROM project_investments" in normalized:
            self.row = {"invested": 100}
        elif "SELECT COALESCE(SUM(amount), 0) AS amount FROM project_investments" in normalized:
            self.row = {"amount": 100 + self.connection.investment_amount}
        else:
            self.row = None
        if normalized.startswith("INSERT INTO project_investments"):
            self.connection.investment_amount = parameters[2]

    def fetchone(self):
        return self.row


class FakeInvestmentConnection(FakeConnection):
    def __init__(self):
        super().__init__()
        self.investment_amount = 0

    def cursor(self):
        return FakeInvestmentCursor(self)


class FakeSplitCursor:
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
        if normalized.startswith("SELECT id, name FROM projects"):
            self.row = {"id": 3, "name": "Test Project"}
        elif "SELECT COALESCE(SUM(amount), 0) AS invested FROM project_investments" in normalized:
            self.row = {"invested": 100}
        elif normalized == "SELECT id, name FROM categories":
            self.rows = [{"id": 1, "name": "cat_resale"}, {"id": 2, "name": "cat_renovation"}]
        elif "SELECT category_id, allocated FROM project_category_splits" in normalized:
            self.rows = [{"category_id": 1, "allocated": 100}]
        else:
            self.row = None
            self.rows = []

    def executemany(self, query, parameters):
        self.connection.queries.append((" ".join(query.split()), parameters))

    def fetchone(self):
        return self.row

    def fetchall(self):
        return self.rows


class FakeSplitConnection(FakeConnection):
    def cursor(self):
        return FakeSplitCursor(self)


class AuthenticationTests(unittest.TestCase):
    def test_audit_log_stores_action_and_before_after_values(self):
        connection = FakeConnection()

        insert_audit_log(
            connection.cursor(),
            7,
            "user",
            9,
            "user.capital.updated",
            {"before": 100, "after": 250},
        )

        query, parameters = connection.queries[-1]
        self.assertIn("INSERT INTO audit_logs", query)
        self.assertEqual(parameters[:4], (7, "user", 9, "user.capital.updated"))
        self.assertEqual(json.loads(parameters[4]), {"before": 100, "after": 250})
        self.assertEqual(decode_audit_changes(parameters[4]), {"before": 100, "after": 250})

    def test_registration_hashes_password_and_issues_hashed_session(self):
        connection = FakeConnection()
        response = Response()
        payload = RegisterRequest(
            first_name=" Test ",
            last_name=" Investor ",
            email="INVESTOR@example.test",
            password="a-safe-password",
        )

        result = register(payload, response, connection)

        user_insert = next(query for query, _ in connection.queries if "INSERT INTO users" in query)
        user_values = next(parameters for query, parameters in connection.queries if "INSERT INTO users" in query)
        session_values = next(parameters for query, parameters in connection.queries if "INSERT INTO user_sessions" in query)
        audit_query, audit_values = next(
            (query, parameters)
            for query, parameters in connection.queries
            if "INSERT INTO audit_logs" in query
        )
        self.assertNotIn("capital", user_insert.lower())
        self.assertIn("audit_logs", audit_query)
        self.assertEqual(audit_values[3], "user.created")
        self.assertEqual(json.loads(audit_values[4])["first_name"], "Test")
        self.assertTrue(PASSWORD_HASH.verify("a-safe-password", user_values[3]))
        self.assertEqual(session_values[0], _session_digest(response.headers["set-cookie"].split("=", 1)[1].split(";", 1)[0]))
        self.assertIn("httponly", response.headers["set-cookie"].lower())
        self.assertEqual(result.email, "investor@example.test")
        self.assertTrue(connection.committed)

    def test_confirmed_plan_cannot_allocate_more_than_one_hundred_percent(self):
        class NoDatabase:
            def cursor(self):
                raise AssertionError("Invalid allocation must be rejected before database access")

        payload = PlanWrite(
            status="confirmed",
            allocations=[
                {"category_id": 1, "allocated": 70},
                {"category_id": 2, "allocated": 40},
            ],
        )
        user = type("User", (), {"id": 7, "capital": 1000})()

        with self.assertRaises(HTTPException) as raised:
            save_plan(payload, user, NoDatabase())

        self.assertEqual(raised.exception.status_code, 422)

    def test_disabled_seed_password_cannot_authenticate(self):
        connection = FakeConnection()
        connection.login_user = {
            "id": 7,
            "password": "!disabled-seed-account!",
            "is_active": 1,
        }
        payload = LoginRequest(email="investor@example.test", password="any-password")

        with self.assertRaises(HTTPException) as raised:
            login(payload, Response(), connection)

        self.assertEqual(raised.exception.status_code, 401)
        self.assertFalse(any("INSERT INTO user_sessions" in query for query, _ in connection.queries))

    def test_project_investment_uses_percentage_limit_without_confirmed_plan(self):
        connection = FakeInvestmentConnection()
        user = type("User", (), {"id": 7})()

        result = invest_in_project(3, ProjectInvestmentCreate(amount=300), user, connection)

        self.assertEqual(result["my_invested"], 400)
        self.assertEqual(result["invested"], 1300)
        self.assertTrue(any("INSERT INTO project_investments" in query for query, _ in connection.queries))
        self.assertFalse(any("investment_plans" in query for query, _ in connection.queries))
        self.assertTrue(connection.committed)

    def test_project_investment_rejects_amount_over_percentage_limit(self):
        connection = FakeInvestmentConnection()
        user = type("User", (), {"id": 7})()

        with self.assertRaises(HTTPException) as raised:
            invest_in_project(3, ProjectInvestmentCreate(amount=450), user, connection)

        self.assertEqual(raised.exception.status_code, 422)
        self.assertFalse(any("INSERT INTO project_investments" in query for query, _ in connection.queries))

    def test_project_splits_cannot_exceed_one_hundred_percent(self):
        class NoDatabase:
            def cursor(self):
                raise AssertionError("Invalid split must be rejected before database access")

        payload = ProjectSplitsUpdate(
            allocations=[
                {"category_id": 1, "allocated": 70},
                {"category_id": 2, "allocated": 40},
            ],
        )
        user = type("User", (), {"id": 7})()

        with self.assertRaises(HTTPException) as raised:
            update_project_splits(3, payload, user, NoDatabase())

        self.assertEqual(raised.exception.status_code, 422)

    def test_project_split_update_audits_category_before_and_after(self):
        connection = FakeSplitConnection()
        payload = ProjectSplitsUpdate(
            allocations=[
                {"category_id": 1, "allocated": 70},
                {"category_id": 2, "allocated": 30},
            ],
        )
        user = type("User", (), {"id": 7})()

        result = update_project_splits(3, payload, user, connection)

        audit_parameters = next(
            parameters
            for query, parameters in connection.queries
            if "INSERT INTO audit_logs" in query
        )
        changes = json.loads(audit_parameters[4])
        self.assertEqual(result["allocation_total"], 100)
        self.assertEqual(changes["before"], {"cat_resale": 100})
        self.assertEqual(changes["after"], {"cat_resale": 70, "cat_renovation": 30})
        self.assertTrue(connection.committed)


if __name__ == "__main__":
    unittest.main()
