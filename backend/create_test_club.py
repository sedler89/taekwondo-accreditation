"""
Создание тестового клуба для разработки.
"""

from app.database import SessionLocal
from app.models import Club
from sqlalchemy import select


def create_test_club():
    """Создать тестовый клуб, если его нет."""

    club_name = "Основной клуб"

    with SessionLocal() as db:
        existing = db.scalar(
            select(Club).where(Club.name == club_name)
        )

        if existing:
            print(f"✅ Клуб '{club_name}' уже существует (ID: {existing.id})")
            return

        club = Club(
            name=club_name,
            description="Тестовый клуб для разработки системы аккредитации"
        )

        db.add(club)
        db.commit()

        print("=" * 60)
        print("✅ Тестовый клуб создан!")
        print("=" * 60)
        print(f"Название: {club_name}")
        print(f"ID: {club.id}")
        print("=" * 60)


if __name__ == "__main__":
    create_test_club()
