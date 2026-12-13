from decimal import Decimal
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymysql.connections import Connection

from app.database import get_db
from app.schemas import PublicPropertyListRead, PublicPropertyRead, PropertyDealType

router = APIRouter(prefix="/api/properties", tags=["properties"])
DbConnection = Annotated[Connection, Depends(get_db)]
PropertySort = Literal["newest", "price_asc", "price_desc", "area_desc"]

PROPERTY_SELECT = """
    SELECT p.id, p.title, p.description, p.deal_type, p.property_type, p.price,
           p.location, p.bedrooms, p.bathrooms, p.guest_capacity, p.area_sqm,
           p.image, p.lease_months, p.created_at, p.updated_at
    FROM properties p
"""


def _serialize_property(row: dict[str, Any]) -> dict[str, Any]:
    property_data = dict(row)
    if isinstance(property_data["area_sqm"], Decimal):
        property_data["area_sqm"] = float(property_data["area_sqm"])
    return property_data


@router.get("", response_model=PublicPropertyListRead)
def list_properties(
    connection: DbConnection,
    deal_type: PropertyDealType | None = None,
    property_type: Annotated[list[str] | None, Query()] = None,
    location: str | None = None,
    min_price: Annotated[int | None, Query(ge=0)] = None,
    max_price: Annotated[int | None, Query(ge=0)] = None,
    min_bedrooms: Annotated[int | None, Query(ge=0, le=255)] = None,
    min_guests: Annotated[int | None, Query(ge=1, le=255)] = None,
    sort: PropertySort = "newest",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=30)] = 9,
) -> dict[str, Any]:
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status_code=422, detail="Minimum price cannot exceed maximum price")

    filters = ["p.is_active = TRUE"]
    parameters: list[Any] = []
    if deal_type:
        filters.append("p.deal_type = %s")
        parameters.append(deal_type)
    if property_type:
        filters.append(f"p.property_type IN ({', '.join(['%s'] * len(property_type))})")
        parameters.extend(property_type)
    if location:
        filters.append("p.location = %s")
        parameters.append(location)
    if min_price is not None:
        filters.append("p.price >= %s")
        parameters.append(min_price)
    if max_price is not None:
        filters.append("p.price <= %s")
        parameters.append(max_price)
    if min_bedrooms is not None:
        filters.append("p.bedrooms >= %s")
        parameters.append(min_bedrooms)
    if min_guests is not None:
        filters.append("p.guest_capacity >= %s")
        parameters.append(min_guests)

    order_by = {
        "newest": "p.id DESC",
        "price_asc": "p.price ASC, p.id DESC",
        "price_desc": "p.price DESC, p.id DESC",
        "area_desc": "p.area_sqm DESC, p.id DESC",
    }[sort]
    where_clause = " AND ".join(filters)
    offset = (page - 1) * page_size

    with connection.cursor() as cursor:
        cursor.execute(
            f"SELECT COUNT(*) AS total FROM properties p WHERE {where_clause}",
            parameters,
        )
        total = cursor.fetchone()["total"]
        cursor.execute(
            f"""
            {PROPERTY_SELECT}
            WHERE {where_clause}
            ORDER BY {order_by}
            LIMIT %s OFFSET %s
            """,
            [*parameters, page_size, offset],
        )
        items = [_serialize_property(row) for row in cursor.fetchall()]

        option_filters = ["p.is_active = TRUE"]
        option_parameters: list[Any] = []
        if deal_type:
            option_filters.append("p.deal_type = %s")
            option_parameters.append(deal_type)
        option_where = " AND ".join(option_filters)
        cursor.execute(
            f"SELECT DISTINCT p.property_type FROM properties p WHERE {option_where} ORDER BY p.property_type",
            option_parameters,
        )
        property_types = [row["property_type"] for row in cursor.fetchall()]
        cursor.execute(
            f"SELECT DISTINCT p.location FROM properties p WHERE {option_where} ORDER BY p.location",
            option_parameters,
        )
        locations = [row["location"] for row in cursor.fetchall()]

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "property_types": property_types,
        "locations": locations,
    }


@router.get("/{property_id}", response_model=PublicPropertyRead)
def get_property(property_id: int, connection: DbConnection) -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute(
            f"{PROPERTY_SELECT} WHERE p.id = %s AND p.is_active = TRUE",
            (property_id,),
        )
        property_data = cursor.fetchone()
    if property_data is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found")
    return _serialize_property(property_data)
