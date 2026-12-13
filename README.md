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
Copy-Item .env-example .env
# Set database credentials in .env, then:
uv run python -m app.migrate
uv run uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`. Interactive API documentation is at `http://127.0.0.1:8000/docs`.

The migration runner creates the MySQL database if needed and applies pending Yoyo migrations, including the SQL in `backend/database/seed.sql`. The demo seed creates one admin account, two regular users, 12 investment plans, and related sample records. Seed account passwords are disabled placeholders, not login credentials. The runner uses `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_HOST`, `DATABASE_PORT`, and `DATABASE_NAME` from `backend/.env`.

Use the following command to set or reset the seeded admin's password. It prompts without echoing the password, only operates on an account already in the `admins` table, and revokes existing sessions:

```powershell
uv run python -m app.set_admin_password
```

The API uses Argon2 password hashes and an HttpOnly, server-side session cookie. Set `COOKIE_SECURE=true` when serving the API over HTTPS. The browser frontend and API are currently configured for local development origins (`127.0.0.1:5500` and `localhost:5500`).

Authentication endpoints are `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. Accounts can only be created by an authenticated administrator through `POST /api/admin/users`; the endpoint creates an investor account without signing the new user in. Authenticated portal endpoints provide `GET /api/portal`, `PUT /api/me/profile`, `PUT /api/me/plan`, `PUT /api/me/investment-settings`, `POST /api/projects/{project_id}/investments`, and `PUT /api/projects/{project_id}/splits`. Public investment project summaries are available through `GET /api/projects` and `GET /api/projects/{project_id}`. Admin-only endpoints provide `GET /api/admin/summary`, `PATCH /api/admin/users/{user_id}/access`, `PATCH /api/admin/users/{user_id}/capital`, and `PATCH /api/admin/plans/{plan_id}`. An admin must set simulated capital before a user can invest. The investable percentage and each project's category split are stored in the database, and account/project investment limits are checked server-side.

The public property listings API is available at `GET /api/properties` and `GET /api/properties/{property_id}`. Listings are stored separately from investment projects and support sale, long-term rental, and short-term rental types, with price, location, occupancy, and property-type filters.
Migration `0010` seeds 27 demo property listings across sale, long-term rental, and short-term rental deal types. Migration `0011` updates apartment listing photos to local Unsplash images under `webpage/assets/img/properties`; the images are available under the [Unsplash License](https://unsplash.com/license).

Migration `0008` assigns images to seeded investment projects and adds 12 sample projects. Those image paths are served to the portal from `frontend/public/assets/img` and correspond to the website photos in `webpage/assets/img`.

Create future SQL migrations from `backend` with:

```powershell
uv run yoyo new --sql --message "describe change" migrations
```

Add later seed changes as new migrations rather than editing an already-applied migration. Keep `database/schema.sql` as the current schema snapshot in sync with schema migrations.

## Backend data schemas

`backend/app/schemas.py` contains Pydantic v2 request and response schemas for:

- Registration, login, current-user, profile, and admin updates
- Investment plan and project-investment requests
- `UserCreate` and `UserRead`
- `CategoryCreate` and `CategoryRead`
- `CategoryAllocationCreate` and `CategoryAllocationRead`
- `ProjectCreate` and `ProjectRead`
- `PublicProjectRead` and `PublicProjectListRead`

The schemas validate field types, required values, string lengths, non-negative amounts, and allocation percentages from 0 to 100. `UserCreate.password` is a `SecretStr`; password hashing must happen in the authentication/service layer. `UserRead` intentionally has no password field and contains private investor data, so use it only for the authenticated investor's own response. The allocation create schema omits `user_id`; derive that ID from the authenticated user, not from client input.

These are API validation schemas, not database models or migrations. The database remains responsible for foreign keys and unique constraints.

The database schema also includes `investment_plans` and `plan_allocations` for versioned plans, `project_investments` and `project_updates` for project activity, `project_category_splits` for each investor's per-project category split, `category_performance` for historical returns, `user_sessions` for revocable sessions, and `audit_logs` for administrative changes. `users.investable_percent` sets the share of account capital available for investment. Project investments and `projects.invested` are updated together in a transaction.

## Run the frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5500`. The frontend uses the same hostname on port `8000` for authenticated API requests. Run `npm run build` to create a production build in `frontend/dist`.

## Run the webpage

The static multi-page website is served and built with Vite:

```powershell
cd webpage
npm install
npm run dev
```

Open `http://127.0.0.1:5501`. Run `npm run build` to create a production build in `webpage/dist`, or `npm run preview` to preview it locally.
The backend permits browser requests from the webpage's local origins (`127.0.0.1:5501` and `localhost:5501`) for the public project-list and project-detail endpoints.
The website language control switches between English and Macedonian and remembers the selection across pages.
