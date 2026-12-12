from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr

MAX_UNSIGNED_BIGINT = 2**64 - 1


class SchemaModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserCreate(SchemaModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: SecretStr = Field(min_length=8, max_length=255)
    privacy: bool = False
    avatar: str | None = Field(default=None, max_length=500)
    capital: int = Field(default=0, ge=0, le=MAX_UNSIGNED_BIGINT)


class UserRead(SchemaModel):
    id: int = Field(ge=1, le=MAX_UNSIGNED_BIGINT)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    privacy: bool
    avatar: str | None = Field(max_length=500)
    capital: int = Field(ge=0, le=MAX_UNSIGNED_BIGINT)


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
