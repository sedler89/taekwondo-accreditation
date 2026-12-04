from app.database import SessionLocal
from app.models import (
    User, Athlete, AthleteVersion, CoachRequest,
    PasswordResetRequest, AthleteDeletionRequest, AuditLog,
    Notification, Club, SportRank, BeltGrade, CompetitionResult,
    AccreditationHistory, AthleteCoachHistory
)

with SessionLocal() as db:
    # Находим админа
    admin = db.query(User).filter(User.role == "admin").first()

    if admin:
        print(f"Найден админ: {admin.id} - {admin.username}")

        # Обнуляем athlete_id для всех пользователей (кроме админа)
        db.query(User).filter(User.id != admin.id).update({User.athlete_id: None})

        # Удаляем все остальные данные
        # Сначала удаляем связанные таблицы
        db.query(Notification).delete()
        db.query(AuditLog).delete()
        db.query(CompetitionResult).delete()
        db.query(AthleteCoachHistory).delete()
        db.query(AccreditationHistory).delete()
        db.query(AthleteDeletionRequest).delete()
        db.query(PasswordResetRequest).delete()
        db.query(CoachRequest).delete()
        db.query(AthleteVersion).delete()
        db.query(Athlete).delete()

        # Удаляем всех пользователей кроме админа
        db.query(User).filter(User.id != admin.id).delete()

        # Удаляем клубы
        db.query(Club).delete()

        db.commit()
        print("\n✓ Удалены все пользователи кроме админа")
        print("✓ Удалены все спортсмены и тренеры")
        print("✓ Очищены все связанные данные")
        print(f"\nОстался только: {admin.username} (ID: {admin.id})")
    else:
        print("Админ не найден!")
