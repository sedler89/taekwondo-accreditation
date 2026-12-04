"""
Скрипт для создания первого администратора.
Запускается один раз при первом развертывании.
"""

from app.database import SessionLocal
from app.models import User
from app.auth import hash_password
from sqlalchemy import select


def create_admin():
    """Создать первого администратора, если его еще нет."""

    admin_username = "admin"
    admin_password = "admin123"  # ОБЯЗАТЕЛЬНО СМЕНИТЬ после первого входа!

    with SessionLocal() as db:
        existing = db.scalar(
            select(User).where(User.username == admin_username)
        )

        if existing:
            print(f"✅ Администратор '{admin_username}' уже существует")
            return

        admin = User(
            username=admin_username,
            password_hash=hash_password(admin_password),
            plain_password=admin_password,
            role="admin",
            last_name="Администратор",
            first_name="Системный",
            middle_name=None,
            is_active=True,
            created_by_id=None,
        )

        db.add(admin)
        db.commit()

        print("=" * 60)
        print("✅ Первый администратор успешно создан!")
        print("=" * 60)
        print(f"Логин: {admin_username}")
        print(f"Пароль: {admin_password}")
        print("=" * 60)
        print("⚠️  ОБЯЗАТЕЛЬНО СМЕНИТЕ ПАРОЛЬ после первого входа!")
        print("=" * 60)


if __name__ == "__main__":
    create_admin()
