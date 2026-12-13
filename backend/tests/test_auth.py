import unittest

from fastapi import HTTPException, Response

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
        elif normalized.startswith("SELECT p.id, p.price, p.invested FROM projects"):
            self.row = {"id": 3, "price": 5000, "invested": 1000}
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


class AuthenticationTests(unittest.TestCase):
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
        self.assertNotIn("capital", user_insert.lower())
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


if __name__ == "__main__":
    unittest.main()
