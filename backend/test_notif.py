from app.database import SessionLocal
from app.models import User, Notification
from sqlalchemy import select

db = SessionLocal()
try:
    user = db.scalar(select(User).limit(1))
    if user:
        print(f"User found: {user.username}")

        notif = Notification(
            user_id=user.id,
            title="Тест",
            message="Тестовое уведомление",
            link="/test",
            is_read=False
        )
        db.add(notif)
        db.commit()
        print(f"Notification created: {notif.id}")
    else:
        print("No users found")
finally:
    db.close()
