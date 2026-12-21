from app.database import SessionLocal
from app.models import User
from app.auth import hash_password

with SessionLocal() as db:
    users = db.query(User).all()
    for user in users:
        user.password_hash = hash_password("test123")
        user.plain_password = None
    db.commit()
    print(f"Reset {len(users)} user passwords to test123")
