from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import router as portal_router
from app.auth import router as auth_router
from app.properties import router as properties_router
from app.projects import router as projects_router

app = FastAPI(title="REM Invest API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:5501",
        "http://localhost:5501",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(portal_router)
app.include_router(properties_router)
app.include_router(projects_router)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}

