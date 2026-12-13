import unittest
from datetime import datetime
from decimal import Decimal

from fastapi import HTTPException

from app.properties import get_property, list_properties


class FakePropertyCursor:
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
            self.row = {"total": len(self.connection.properties)}
        elif normalized.startswith("SELECT DISTINCT p.property_type"):
            self.rows = [{"property_type": "Apartment"}, {"property_type": "House"}]
        elif normalized.startswith("SELECT DISTINCT p.location"):
            self.rows = [{"location": "Centar"}, {"location": "Karpos"}]
        elif normalized.startswith("SELECT p.id"):
            if "WHERE p.id = %s" in normalized:
                self.row = self.connection.detail
            else:
                self.rows = self.connection.properties

    def fetchone(self):
        return self.row

    def fetchall(self):
        return self.rows


class FakePropertyConnection:
    def __init__(self):
        self.queries = []
        self.properties = [
            {
                "id": 12,
                "title": "Centar apartment",
                "description": "Bright two-bedroom apartment.",
                "deal_type": "sale",
                "property_type": "Apartment",
                "price": 120000,
                "location": "Centar",
                "bedrooms": 2,
                "bathrooms": 1,
                "guest_capacity": None,
                "area_sqm": Decimal("84.50"),
                "image": "assets/img/prop-1.jpg",
                "lease_months": None,
                "created_at": datetime(2026, 12, 12, 12, 0),
                "updated_at": datetime(2026, 12, 12, 12, 0),
            }
        ]
        self.detail = self.properties[0]

    def cursor(self):
        return FakePropertyCursor(self)


class PublicPropertyTests(unittest.TestCase):
    def test_property_list_builds_parameterized_filters_and_paginates(self):
        connection = FakePropertyConnection()
        property_type = "Apartment' OR 1=1 --"

        result = list_properties(
            connection,
            deal_type="sale",
            property_type=[property_type, "House"],
            location="Centar",
            min_price=50000,
            max_price=200000,
            min_bedrooms=2,
            sort="price_asc",
            page=2,
            page_size=9,
        )

        listing_query = next(
            (query, parameters)
            for query, parameters in connection.queries
            if query.startswith("SELECT p.id") and "LIMIT %s OFFSET %s" in query
        )
        self.assertIn("p.property_type IN (%s, %s)", listing_query[0])
        self.assertIn("p.is_active = TRUE", listing_query[0])
        self.assertEqual(
            listing_query[1],
            ["sale", property_type, "House", "Centar", 50000, 200000, 2, 9, 9],
        )
        self.assertEqual(result["items"][0]["area_sqm"], 84.5)
        self.assertEqual(result["property_types"], ["Apartment", "House"])
        self.assertEqual(result["locations"], ["Centar", "Karpos"])

    def test_short_term_guest_filter_is_parameterized(self):
        connection = FakePropertyConnection()

        list_properties(connection, deal_type="short_term", min_guests=4)

        listing_query = next(
            (query, parameters)
            for query, parameters in connection.queries
            if query.startswith("SELECT p.id") and "LIMIT %s OFFSET %s" in query
        )
        self.assertIn("p.guest_capacity >= %s", listing_query[0])
        self.assertEqual(listing_query[1], ["short_term", 4, 9, 0])

    def test_invalid_price_range_is_rejected_before_database_access(self):
        class NoDatabase:
            def cursor(self):
                raise AssertionError("Invalid range must be rejected before database access")

        with self.assertRaises(HTTPException) as raised:
            list_properties(NoDatabase(), min_price=500, max_price=100)

        self.assertEqual(raised.exception.status_code, 422)

    def test_property_detail_returns_active_property(self):
        connection = FakePropertyConnection()

        result = get_property(12, connection)

        self.assertEqual(result["id"], 12)
        self.assertEqual(result["title"], "Centar apartment")
        query, parameters = connection.queries[0]
        self.assertIn("p.is_active = TRUE", query)
        self.assertEqual(parameters, (12,))

    def test_missing_property_returns_not_found(self):
        connection = FakePropertyConnection()
        connection.detail = None

        with self.assertRaises(HTTPException) as raised:
            get_property(999, connection)

        self.assertEqual(raised.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
