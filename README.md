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

## Run the frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5500`. The page requests the backend health endpoint at `http://127.0.0.1:8000/api/health`. Run `npm run build` to create a production build in `frontend/dist`.
