import getpass

from pwdlib import PasswordHash

from app.database import connect_database


def main() -> None:
    email = input("Admin email: ").strip().casefold()
    password = getpass.getpass("New password (minimum 8 characters): ")
    confirmation = getpass.getpass("Confirm password: ")
    if not 8 <= len(password) <= 128:
        raise ValueError("Password must contain between 8 and 128 characters")
    if password != confirmation:
        raise ValueError("Passwords do not match")

    connection = connect_database()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT u.id
                FROM users u
                JOIN admins a ON a.user_id = u.id
                WHERE u.email = %s
                """,
                (email,),
            )
            admin = cursor.fetchone()
            if admin is None:
                raise ValueError("No admin account exists with that email")

            password_hash = PasswordHash.recommended().hash(password)
            cursor.execute(
                "UPDATE users SET password = %s, is_active = TRUE WHERE id = %s",
                (password_hash, admin["id"]),
            )
            cursor.execute(
                "UPDATE user_sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = %s AND revoked_at IS NULL",
                (admin["id"],),
            )
        connection.commit()
    finally:
        connection.close()

    print("Admin password updated. Existing sessions were revoked.")


if __name__ == "__main__":
    main()
