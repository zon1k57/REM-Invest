from datetime import datetime
from typing import Annotated, Literal

from email_validator import EmailNotValidError, validate_email
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, SecretStr, field_validator

MAX_UNSIGNED_BIGINT = 2**64 - 1


def normalize_email(value: str) -> str:
    try:
        return validate_email(
            value.strip(),
            check_deliverability=False,
            test_environment=True,
        ).normalized.casefold()
    except EmailNotValidError as error:
        raise ValueError("Invalid email address") from error


EmailAddress = Annotated[str, AfterValidator(normalize_email)]


class SchemaModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserCreate(SchemaModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailAddress = Field(min_length=3, max_length=255)
    password: SecretStr = Field(min_length=8, max_length=128)
    privacy: bool = False
    avatar: str | None = Field(default=None, max_length=500)
    capital: int = Field(default=0, ge=0, le=MAX_UNSIGNED_BIGINT)

    @field_validator("first_name", "last_name")
    @classmethod
    def normalize_names(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name must not be blank")
        return value


class AccountCreate(SchemaModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailAddress = Field(min_length=3, max_length=255)
    password: SecretStr = Field(min_length=8, max_length=128)

    @field_validator("first_name", "last_name")
    @classmethod
    def normalize_names(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name must not be blank")
        return value


class UserRead(SchemaModel):
    id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailAddress = Field(min_length=3, max_length=255)
    privacy: bool
    avatar: str | None = Field(max_length=500)
    capital: int = Field(ge=0, le=MAX_UNSIGNED_BIGINT)


class CurrentUserRead(UserRead):
    is_admin: bool
    investable_percent: int = Field(ge=0, le=100)


class LoginRequest(SchemaModel):
    email: EmailAddress = Field(min_length=3, max_length=255)
    password: SecretStr = Field(min_length=1, max_length=128)


class ProfileUpdate(SchemaModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    privacy: bool

    @field_validator("first_name", "last_name")
    @classmethod
    def normalize_names(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name must not be blank")
        return value


class PlanAllocationInput(SchemaModel):
    category_id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)
    allocated: int = Field(ge=0, le=100)


class PlanWrite(SchemaModel):
    status: Literal["draft", "confirmed"]
    allocations: list[PlanAllocationInput] = Field(min_length=1)


class ProjectInvestmentCreate(SchemaModel):
    amount: int = Field(gt=0, le=MAX_UNSIGNED_BIGINT)


class InvestmentSettingsUpdate(SchemaModel):
    investable_percent: int = Field(ge=0, le=100)


class ProjectSplitsUpdate(SchemaModel):
    allocations: list[PlanAllocationInput] = Field(min_length=1)


class UserAccessUpdate(SchemaModel):
    is_active: bool


class UserCapitalUpdate(SchemaModel):
    capital: int = Field(ge=0, le=MAX_UNSIGNED_BIGINT)


class PlanReviewUpdate(SchemaModel):
    status: Literal["confirmed", "cancelled"]


class CategoryCreate(SchemaModel):
    name: str = Field(min_length=1, max_length=100)


class CategoryRead(CategoryCreate):
    id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)


class CategoryAllocationCreate(SchemaModel):
    category_id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)
    allocated: int = Field(default=0, ge=0, le=100)


class CategoryAllocationRead(CategoryAllocationCreate):
    id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)
    user_id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)


class ProjectCreate(SchemaModel):
    category_id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)
    name: str = Field(min_length=1, max_length=255)
    price: int = Field(ge=0, le=MAX_UNSIGNED_BIGINT)
    invested: int = Field(default=0, ge=0, le=MAX_UNSIGNED_BIGINT)
    location: str = Field(min_length=1, max_length=255)
    image: str | None = Field(default=None, max_length=500)


class ProjectRead(ProjectCreate):
    id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)


class PublicProjectUpdateRead(SchemaModel):
    title: str = Field(min_length=1, max_length=255)
    details: str
    progress: int | None = Field(default=None, ge=0, le=100)
    created_at: datetime


class PublicProjectRead(SchemaModel):
    id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)
    name: str = Field(min_length=1, max_length=255)
    price: int = Field(ge=0, le=MAX_UNSIGNED_BIGINT)
    invested: int = Field(ge=0, le=MAX_UNSIGNED_BIGINT)
    location: str = Field(min_length=1, max_length=255)
    image: str | None = Field(default=None, max_length=500)
    category: str = Field(min_length=1, max_length=100)
    return_pct: float | None = None
    return_label: Literal["Target return", "Realized return"] | None = None
    progress: int = Field(ge=0, le=100)
    status: Literal["active", "completed"]
    updates: list[PublicProjectUpdateRead] = Field(default_factory=list)


class PublicProjectListRead(SchemaModel):
    items: list[PublicProjectRead]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=30)
    categories: list[str]


PropertyDealType = Literal["sale", "long_term", "short_term"]


class PublicPropertyRead(SchemaModel):
    id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    deal_type: PropertyDealType
    property_type: str = Field(min_length=1, max_length=100)
    price: int = Field(ge=0, le=MAX_UNSIGNED_BIGINT)
    location: str = Field(min_length=1, max_length=255)
    bedrooms: int = Field(ge=0, le=255)
    bathrooms: int = Field(ge=0, le=255)
    guest_capacity: int | None = Field(default=None, ge=1, le=255)
    area_sqm: float = Field(ge=0)
    image: str | None = Field(default=None, max_length=500)
    lease_months: int | None = Field(default=None, ge=1, le=65535)
    created_at: datetime
    updated_at: datetime


class PublicPropertyListRead(SchemaModel):
    items: list[PublicPropertyRead]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=30)
    property_types: list[str]
    locations: list[str]
