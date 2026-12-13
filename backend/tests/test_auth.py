import unittest

from fastapi import HTTPException, Response

from app.api import _admin_user, create_admin_user, invest_in_project, router as api_router, save_plan, update_project_splits
from app.auth import PASSWORD_HASH, login, router as auth_router
from app.schemas import (
    AccountCreate,
    LoginRequest,
    PlanWrite,
    ProjectInvestmentCreate,
    ProjectSplitsUpdate,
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
    def test_account_creation_requires_admin_and_has_no_public_registration_route(self):
        create_route = next(route for route in api_router.routes if route.path == "/api/admin/users")
        self.assertIn(_admin_user, [dependency.call for dependency in create_route.dependant.dependencies])
        self.assertNotIn("/api/auth/register", [route.path for route in auth_router.routes])

        with self.assertRaises(HTTPException) as raised:
            _admin_user(type("User", (), {"is_admin": False})())

        self.assertEqual(raised.exception.status_code, 403)

    def test_admin_account_creation_hashes_password_without_signing_in_user(self):
        connection = FakeConnection()
        admin = type("Admin", (), {"id": 2, "is_admin": True})()
        payload = AccountCreate(
            first_name=" Test ",
            last_name=" Investor ",
            email="INVESTOR@example.test",
            password="a-safe-password",
        )

        result = create_admin_user(payload, admin, connection)

        user_insert = next(query for query, _ in connection.queries if "INSERT INTO users" in query)
        user_values = next(parameters for query, parameters in connection.queries if "INSERT INTO users" in query)
        self.assertNotIn("capital", user_insert.lower())
        self.assertTrue(PASSWORD_HASH.verify("a-safe-password", user_values[3]))
        self.assertFalse(any("INSERT INTO user_sessions" in query for query, _ in connection.queries))
        self.assertTrue(any("user.created" in query for query, _ in connection.queries))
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
