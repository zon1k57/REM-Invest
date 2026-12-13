import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated

import pymysql
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError
from pymysql.connections import Connection

from app.audit import insert_audit_log
from app.database import get_db
from app.schemas import CurrentUserRead, LoginRequest, RegisterRequest

router = APIRouter(prefix="/api/auth", tags=["authentication"])
SESSION_COOKIE = "rem_session"
SESSION_MAX_AGE = 60 * 60 * 24 * 14
SESSION_TTL = timedelta(seconds=SESSION_MAX_AGE)
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() in {"1", "true", "yes"}
PASSWORD_HASH = PasswordHash.recommended()
DUMMY_PASSWORD_HASH = PASSWORD_HASH.hash(secrets.token_urlsafe(32))
DbConnection = Annotated[Connection, Depends(get_db)]


def _session_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _new_session(connection: Connection, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc).replace(tzinfo=None) + SESSION_TTL
    with connection.cursor() as cursor:
        cursor.execute(
            "INSERT INTO user_sessions (token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
            (_session_digest(token), user_id, expires_at),
        )
    return token


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=SESSION_MAX_AGE,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def _read_user(connection: Connection, user_id: int) -> CurrentUserRead:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT u.id, u.first_name, u.last_name, u.email, u.privacy, u.avatar, u.capital,
                   u.investable_percent,
                   EXISTS (SELECT 1 FROM admins a WHERE a.user_id = u.id) AS is_admin
            FROM users u
            WHERE u.id = %s
            """,
            (user_id,),
        )
        user = cursor.fetchone()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session")
    return CurrentUserRead.model_validate(user)


def get_current_user(
    request: Request,
    connection: DbConnection,
) -> CurrentUserRead:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT u.id
            FROM user_sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = %s
              AND s.revoked_at IS NULL
              AND s.expires_at > UTC_TIMESTAMP()
              AND u.is_active = TRUE
            """,
            (_session_digest(token),),
        )
        row = cursor.fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")
    return _read_user(connection, row["id"])


CurrentUser = Annotated[CurrentUserRead, Depends(get_current_user)]


@router.post("/register", response_model=CurrentUserRead, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, response: Response, connection: DbConnection) -> CurrentUserRead:
    email = str(payload.email).casefold()
    password_hash = PASSWORD_HASH.hash(payload.password.get_secret_value())
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO users (first_name, last_name, email, password)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    payload.first_name.strip(),
                    payload.last_name.strip(),
                    email,
                    password_hash,
                ),
            )
            user_id = cursor.lastrowid
            insert_audit_log(
                cursor,
                user_id,
                "user",
                user_id,
                "user.created",
                {
                    "first_name": payload.first_name.strip(),
                    "last_name": payload.last_name.strip(),
                    "capital": 0,
                },
            )
    except pymysql.err.IntegrityError as error:
        if error.args and error.args[0] == 1062:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists") from error
        raise

    token = _new_session(connection, user_id)
    connection.commit()
    _set_session_cookie(response, token)
    return _read_user(connection, user_id)


@router.post("/login", response_model=CurrentUserRead)
def login(payload: LoginRequest, response: Response, connection: DbConnection) -> CurrentUserRead:
    email = str(payload.email).casefold()
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT id, password, is_active FROM users WHERE email = %s",
            (email,),
        )
        user = cursor.fetchone()

    password = payload.password.get_secret_value()
    if user is None:
        PASSWORD_HASH.verify(password, DUMMY_PASSWORD_HASH)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    try:
        password_valid = PASSWORD_HASH.verify(password, user["password"])
    except UnknownHashError:
        password_valid = False
    if not password_valid or not user["is_active"]:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    token = _new_session(connection, user["id"])
    connection.commit()
    _set_session_cookie(response, token)
    return _read_user(connection, user["id"])


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, connection: DbConnection) -> Response:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        with connection.cursor() as cursor:
            cursor.execute(
                "UPDATE user_sessions SET revoked_at = UTC_TIMESTAMP() WHERE token_hash = %s AND revoked_at IS NULL",
                (_session_digest(token),),
            )
        connection.commit()
    response.delete_cookie(key=SESSION_COOKIE, path="/", httponly=True, secure=COOKIE_SECURE, samesite="lax")
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=CurrentUserRead)
def get_me(user: CurrentUser) -> CurrentUserRead:
    return user
