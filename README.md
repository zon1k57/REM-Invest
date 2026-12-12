# REM Invest

A starter project with a Python/FastAPI backend managed by `uv` and a framework-free vanilla JavaScript frontend.

## Requirements

- Python 3.11+
- [uv](https://docs.astral.sh/uv/)
- Node.js 20.19+ and npm

## Run the backend

```powershell
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`. Interactive API documentation is at `http://127.0.0.1:8000/docs`.

## Backend data schemas

`backend/app/schemas.py` contains Pydantic v2 request and response schemas corresponding to the tables in `backend/database/schema.sql`:

- `UserCreate` and `UserRead`
- `CategoryCreate` and `CategoryRead`
- `CategoryAllocationCreate` and `CategoryAllocationRead`
- `ProjectCreate` and `ProjectRead`

The schemas validate field types, required values, string lengths, non-negative amounts, and allocation percentages from 0 to 100. `UserCreate.password` is a `SecretStr`; password hashing must happen in the authentication/service layer. `UserRead` intentionally has no password field and contains private investor data, so use it only for the authenticated investor's own response. The allocation create schema omits `user_id`; derive that ID from the authenticated user, not from client input.

These are API validation schemas, not database models or migrations. The database remains responsible for foreign keys and unique constraints.

## Run the frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5500`. The page requests the backend health endpoint at `http://127.0.0.1:8000/api/health`. Run `npm run build` to create a production build in `frontend/dist`.
