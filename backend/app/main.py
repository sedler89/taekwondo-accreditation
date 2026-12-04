
import os
from datetime import date, datetime, timedelta
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Depends, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy import select, text, func
from sqlalchemy.orm import selectinload
import traceback

from app.database import engine, SessionLocal, settings
from app.models import (
    Athlete, AthleteVersion, CompetitionResult, User, Club, CoachRequest, PasswordResetRequest,
    SportRank, BeltGrade, AthleteCoachHistory, AthleteDeletionRequest, AccreditationHistory,
    AuditLog, Notification
)
from app.export import build_athletes_export
from app.schemas import (
    AthleteCreate,
    AthleteResponse,
    AthleteVersionResponse,
    ModerationDecision,
    CompetitionCreate,
    CompetitionResponse,
    UserLogin,
    UserCreate,
    UserResponse,
    UserWithPassword,
    TokenResponse,
    ClubCreate,
    ClubUpdate,
    ClubResponse,
    CoachRequestCreate,
    CoachRequestResponse,
    CoachRequestReview,
    PasswordResetRequestCreate,
    PasswordResetRequestResponse,
    PasswordResetReview,
    PasswordChangeRequest,
    SportRankCreate,
    SportRankResponse,
    BeltGradeCreate,
    BeltGradeResponse,
    AthleteTransferRequest,
    AthleteCoachHistoryResponse,
    AthleteDeletionRequestCreate,
    AthleteDeletionRequestResponse,
    DeletionRequestReview,
    AccreditationCreate,
    AccreditationResponse,
    AuditLogResponse,
    NotificationResponse,
)
from app.auth import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
    generate_password,
)

app = FastAPI(
    title="Taekwondo WT Accreditation API",
    version="0.2.0",
)

# Middleware для логирования запросов и ошибок
@app.middleware("http")
async def log_requests(request: Request, call_next):
    print(f"[REQUEST] {request.method} {request.url.path}")
    try:
        response = await call_next(request)
        print(f"[RESPONSE] {request.method} {request.url.path} -> {response.status_code}")
        return response
    except Exception as e:
        print(f"[ERROR] {request.method} {request.url.path}")
        print(f"[ERROR] Exception: {e}")
        print(f"[ERROR] Traceback:\n{traceback.format_exc()}")
        raise

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:4173",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:4173",
        "capacitor://localhost",
        "http://localhost",
        # Дополнительные origin'ы из переменной окружения (через запятую)
        *[o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()],
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app.mount(
    "/uploads",
    StaticFiles(directory=UPLOAD_DIR),
    name="uploads",
)


def save_photo(photo: UploadFile) -> str:
    allowed_types = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
    }

    if photo.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Допустимы только JPG, PNG и WEBP",
        )

    extension = allowed_types[photo.content_type]
    filename = f"{uuid4().hex}{extension}"
    file_path = UPLOAD_DIR / filename

    content = photo.file.read()

    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="Размер фотографии не должен превышать 5 МБ",
        )

    file_path.write_bytes(content)

    return f"/uploads/{filename}"


@app.get("/api/v1/health")
def health():
    return {
        "status": "ok",
        "service": "taekwondo-accreditation-api",
    }


# ==================== РЕЗЕРВНОЕ КОПИРОВАНИЕ ====================
# (определено ниже, после get_current_user)


@app.get("/api/v1/health/database")
def database_health():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))

    return {
        "status": "ok",
        "database": "connected",
    }


def get_current_user(authorization: str = Header(None)) -> User:
    """Получить текущего пользователя из JWT-токена."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Требуется авторизация")

    token = authorization.replace("Bearer ", "")
    payload = decode_access_token(token)

    if not payload:
        raise HTTPException(status_code=401, detail="Невалидный токен")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Невалидный токен")

    with SessionLocal() as db:
        user = db.get(User, int(user_id))
        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="Пользователь не найден")
        return user


def create_notification(db, user_id: int, notification_type: str, title: str, message: str | None = None, link: str | None = None):
    """Создать уведомление для пользователя."""
    notification = Notification(
        user_id=user_id,
        type=notification_type,
        title=title,
        message=message,
        link=link,
        is_read=False
    )
    db.add(notification)
    db.flush()


# ==================== РЕЗЕРВНОЕ КОПИРОВАНИЕ ====================

@app.get("/api/v1/backup")
def create_backup(current_user: User = Depends(get_current_user)):
    """Создать резервную копию всех данных (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только администратор")

    with SessionLocal() as db:
        backup = {}

        users = db.scalars(select(User)).all()
        backup["users"] = [
            {
                "id": u.id, "username": u.username, "password_hash": u.password_hash,
                "plain_password": u.plain_password, "role": u.role,
                "last_name": u.last_name, "first_name": u.first_name, "middle_name": u.middle_name,
                "photo_path": u.photo_path, "birth_date": str(u.birth_date) if u.birth_date else None,
                "gender": u.gender, "belt": u.belt, "sport_rank": u.sport_rank,
                "description": u.description, "is_active": u.is_active,
                "club_id": u.club_id, "athlete_id": u.athlete_id,
                "created_by_id": u.created_by_id,
                "created_at": str(u.created_at), "updated_at": str(u.updated_at),
            } for u in users
        ]

        clubs = db.scalars(select(Club)).all()
        backup["clubs"] = [
            {"id": c.id, "name": c.name, "description": c.description, "photo_path": c.photo_path, "created_at": str(c.created_at)}
            for c in clubs
        ]

        athletes = db.scalars(select(Athlete)).all()
        backup["athletes"] = [
            {"id": a.id, "current_version_id": a.current_version_id, "created_by_id": a.created_by_id, "is_archived": a.is_archived, "created_at": str(a.created_at), "updated_at": str(a.updated_at)}
            for a in athletes
        ]

        versions = db.scalars(select(AthleteVersion)).all()
        backup["athlete_versions"] = [
            {"id": v.id, "athlete_id": v.athlete_id, "version_number": v.version_number, "status": v.status, "last_name": v.last_name, "first_name": v.first_name, "middle_name": v.middle_name, "birth_date": str(v.birth_date), "gender": v.gender, "sport_rank": v.sport_rank, "belt": v.belt, "photo_path": v.photo_path, "moderation_comment": v.moderation_comment, "moderated_by_id": v.moderated_by_id, "moderated_at": str(v.moderated_at) if v.moderated_at else None, "created_at": str(v.created_at)}
            for v in versions
        ]

        competitions = db.scalars(select(CompetitionResult)).all()
        backup["competition_results"] = [
            {"id": c.id, "version_id": c.version_id, "tournament_name": c.tournament_name, "year": c.year, "placement": c.placement, "weight_category": c.weight_category}
            for c in competitions
        ]

        coach_requests = db.scalars(select(CoachRequest)).all()
        backup["coach_requests"] = [
            {"id": r.id, "user_id": r.user_id, "club_id": r.club_id, "status": r.status, "message": r.message, "admin_comment": r.admin_comment, "reviewed_by_id": r.reviewed_by_id, "reviewed_at": str(r.reviewed_at) if r.reviewed_at else None, "created_at": str(r.created_at)}
            for r in coach_requests
        ]

        belts = db.scalars(select(BeltGrade)).all()
        backup["belt_grades"] = [{"id": b.id, "name": b.name, "color": b.color, "sort_order": b.sort_order} for b in belts]

        ranks = db.scalars(select(SportRank)).all()
        backup["sport_ranks"] = [{"id": r.id, "name": r.name, "sort_order": r.sort_order} for r in ranks]

        accreditations = db.scalars(select(AccreditationHistory)).all()
        backup["accreditation_history"] = [
            {"id": a.id, "athlete_id": a.athlete_id, "status": a.status, "valid_from": str(a.valid_from), "valid_until": str(a.valid_until) if a.valid_until else None, "document_number": a.document_number, "comment": a.comment, "issued_by_id": a.issued_by_id, "issued_at": str(a.issued_at)}
            for a in accreditations
        ]

        transfers = db.scalars(select(AthleteCoachHistory)).all()
        backup["athlete_coach_history"] = [
            {"id": t.id, "athlete_id": t.athlete_id, "old_coach_id": t.old_coach_id, "new_coach_id": t.new_coach_id, "reason": t.reason, "initiated_by_id": t.initiated_by_id, "transferred_at": str(t.transferred_at)}
            for t in transfers
        ]

        backup["created_at"] = str(datetime.utcnow())
        backup["version"] = "1.0"

    import json
    from fastapi.responses import Response
    content = json.dumps(backup, ensure_ascii=False, indent=2)
    filename = f"backup_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.json"
    return Response(
        content=content,
        media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@app.post("/api/v1/restore")
async def restore_backup(request: Request):
    """Восстановить данные из резервной копии. Не требует авторизации — только секретный ключ."""
    import json

    body = await request.json()
    secret = body.get("secret", "")
    backup = body.get("backup")

    if secret != settings.RESTORE_SECRET:
        raise HTTPException(status_code=403, detail="Неверный секретный ключ")

    if not backup:
        raise HTTPException(status_code=400, detail="Файл резервной копии не передан")

    try:
        with SessionLocal() as db:
            # Сначала обнуляем циклические ссылки
            db.execute(text("UPDATE users SET athlete_id = NULL"))
            db.execute(text("UPDATE athletes SET current_version_id = NULL"))
            db.commit()

            # Теперь удаляем в правильном порядке
            db.execute(text("DELETE FROM notifications"))
            db.execute(text("DELETE FROM audit_logs"))
            db.execute(text("DELETE FROM accreditation_history"))
            db.execute(text("DELETE FROM athlete_coach_history"))
            db.execute(text("DELETE FROM athlete_deletion_requests"))
            db.execute(text("DELETE FROM password_reset_requests"))
            db.execute(text("DELETE FROM competition_results"))
            db.execute(text("DELETE FROM athlete_versions"))
            db.execute(text("DELETE FROM athletes"))
            db.execute(text("DELETE FROM coach_requests"))
            db.execute(text("DELETE FROM users"))
            db.execute(text("DELETE FROM clubs"))
            db.execute(text("DELETE FROM sport_ranks"))
            db.execute(text("DELETE FROM belt_grades"))
            db.commit()

            for c in backup.get("clubs", []):
                db.execute(text("INSERT INTO clubs (id, name, description, photo_path, created_at) VALUES (:id, :name, :description, :photo_path, :created_at)"), c)
            for b in backup.get("belt_grades", []):
                db.execute(text("INSERT INTO belt_grades (id, name, color, sort_order) VALUES (:id, :name, :color, :sort_order)"), b)
            for r in backup.get("sport_ranks", []):
                db.execute(text("INSERT INTO sport_ranks (id, name, sort_order) VALUES (:id, :name, :sort_order)"), r)
            for u in backup.get("users", []):
                db.execute(text("INSERT INTO users (id, username, password_hash, plain_password, role, last_name, first_name, middle_name, photo_path, birth_date, gender, belt, sport_rank, description, is_active, club_id, athlete_id, created_by_id, created_at, updated_at) VALUES (:id, :username, :password_hash, :plain_password, :role, :last_name, :first_name, :middle_name, :photo_path, :birth_date, :gender, :belt, :sport_rank, :description, :is_active, :club_id, NULL, NULL, :created_at, :updated_at)"), u)
            # Теперь восстанавливаем created_by_id
            for u in backup.get("users", []):
                if u.get("created_by_id"):
                    db.execute(text("UPDATE users SET created_by_id = :created_by_id WHERE id = :id"), {"id": u["id"], "created_by_id": u["created_by_id"]})
            for a in backup.get("athletes", []):
                db.execute(text("INSERT INTO athletes (id, current_version_id, created_by_id, is_archived, created_at, updated_at) VALUES (:id, NULL, :created_by_id, :is_archived, :created_at, :updated_at)"), a)
            for v in backup.get("athlete_versions", []):
                db.execute(text("INSERT INTO athlete_versions (id, athlete_id, version_number, status, last_name, first_name, middle_name, birth_date, gender, sport_rank, belt, photo_path, moderation_comment, moderated_by_id, moderated_at, created_at) VALUES (:id, :athlete_id, :version_number, :status, :last_name, :first_name, :middle_name, :birth_date, :gender, :sport_rank, :belt, :photo_path, :moderation_comment, :moderated_by_id, :moderated_at, :created_at)"), v)
            for a in backup.get("athletes", []):
                if a.get("current_version_id"):
                    db.execute(text("UPDATE athletes SET current_version_id = :current_version_id WHERE id = :id"), {"id": a["id"], "current_version_id": a["current_version_id"]})
            for u in backup.get("users", []):
                if u.get("athlete_id"):
                    db.execute(text("UPDATE users SET athlete_id = :athlete_id WHERE id = :id"), {"id": u["id"], "athlete_id": u["athlete_id"]})
            for c in backup.get("competition_results", []):
                db.execute(text("INSERT INTO competition_results (id, version_id, tournament_name, year, placement, weight_category) VALUES (:id, :version_id, :tournament_name, :year, :placement, :weight_category)"), c)
            for r in backup.get("coach_requests", []):
                db.execute(text("INSERT INTO coach_requests (id, user_id, club_id, status, message, admin_comment, reviewed_by_id, reviewed_at, created_at) VALUES (:id, :user_id, :club_id, :status, :message, :admin_comment, :reviewed_by_id, :reviewed_at, :created_at)"), r)
            for a in backup.get("accreditation_history", []):
                db.execute(text("INSERT INTO accreditation_history (id, athlete_id, status, valid_from, valid_until, document_number, comment, issued_by_id, issued_at) VALUES (:id, :athlete_id, :status, :valid_from, :valid_until, :document_number, :comment, :issued_by_id, :issued_at)"), a)
            for t in backup.get("athlete_coach_history", []):
                db.execute(text("INSERT INTO athlete_coach_history (id, athlete_id, old_coach_id, new_coach_id, reason, initiated_by_id, transferred_at) VALUES (:id, :athlete_id, :old_coach_id, :new_coach_id, :reason, :initiated_by_id, :transferred_at)"), t)

            for table in ["users", "clubs", "athletes", "athlete_versions", "competition_results", "coach_requests", "belt_grades", "sport_ranks", "accreditation_history", "athlete_coach_history"]:
                db.execute(text(f"SELECT setval('{table}_id_seq', COALESCE((SELECT MAX(id) FROM {table}), 1))"))

            db.commit()

        return {"message": "Данные успешно восстановлены"}

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка восстановления: {str(e)}")


@app.post("/api/v1/auth/login", response_model=TokenResponse)
def login(credentials: UserLogin):
    """Вход в систему."""
    with SessionLocal() as db:
        user = db.scalar(
            select(User).where(User.username == credentials.username)
        )

        if not user or not verify_password(credentials.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Неверный логин или пароль")

        if not user.is_active:
            raise HTTPException(status_code=403, detail="Учётная запись заблокирована")

        access_token = create_access_token(data={"sub": str(user.id)})

        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            user=UserResponse.model_validate(user),
        )


@app.post("/api/v1/auth/register", response_model=UserResponse, status_code=201)
async def register(
    username: str = Form(...),
    password: str = Form(...),
    last_name: str = Form(...),
    first_name: str = Form(...),
    middle_name: str = Form(""),
    role: str = Form(...),
    club_id: str = Form(""),
    birth_date: str = Form(""),
    gender: str = Form(""),
    belt: str = Form(""),
    sport_rank: str = Form(""),
    description: str = Form(""),
    photo: UploadFile | None = File(None),
    current_user: User = Depends(get_current_user)
):
    """Регистрация нового пользователя (admin может создавать всех, coach только спортсменов)."""
    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Недостаточно прав")

    # Тренер может создавать только спортсменов
    if current_user.role == "coach" and role != "athlete":
        raise HTTPException(status_code=403, detail="Тренер может создавать только спортсменов")

    # Админ может создавать admin, coach, athlete
    if current_user.role == "admin" and role not in ["admin", "coach", "athlete"]:
        raise HTTPException(status_code=400, detail="Недопустимая роль")

    with SessionLocal() as db:
        existing = db.scalar(
            select(User).where(User.username == username)
        )
        if existing:
            raise HTTPException(status_code=400, detail="Логин уже занят")

        password_hash = hash_password(password)

        photo_path = None
        if photo and photo.filename:
            photo_path = save_photo(photo)

        # Парсим club_id безопасно
        parsed_club_id = None
        if club_id and club_id.strip() and club_id != "null" and club_id != "undefined":
            try:
                parsed_club_id = int(club_id)
            except ValueError:
                parsed_club_id = None

        new_user = User(
            username=username,
            password_hash=password_hash,
            plain_password=password,
            role=role,
            last_name=last_name,
            first_name=first_name,
            middle_name=middle_name if middle_name else None,
            photo_path=photo_path,
            birth_date=birth_date if birth_date and birth_date.strip() else None,
            gender=gender if gender and gender.strip() else None,
            belt=belt if belt and belt.strip() else None,
            sport_rank=sport_rank if sport_rank and sport_rank.strip() else None,
            description=description if description and description.strip() else None,
            athlete_id=None,
            club_id=parsed_club_id if role == "coach" else None,
            created_by_id=current_user.id,
        )

        db.add(new_user)
        db.commit()
        db.refresh(new_user)

        return UserResponse.model_validate(new_user)


@app.get("/api/v1/users/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Получить информацию о текущем пользователе."""
    return UserResponse.model_validate(current_user)


@app.get("/api/v1/clubs/{club_id}/members", response_model=list[UserWithPassword])
def get_club_members(club_id: int, current_user: User = Depends(get_current_user)):
    """Получить всех членов клуба (тренеров и спортсменов, которых они создали)."""
    with SessionLocal() as db:
        # Тренеры, состоящие в этом клубе (только активные — не архивированные)
        coaches = db.scalars(
            select(User).where(User.club_id == club_id, User.role == "coach", User.is_active == True).order_by(User.last_name, User.first_name)
        ).all()

        # Спортсмены, созданные тренерами этого клуба (только не архивированные)
        athlete_users = db.scalars(
            select(User).where(
                User.created_by_id.in_([c.id for c in coaches]),
                User.role == "athlete"
            ).order_by(User.last_name, User.first_name)
        ).all()

        # Фильтруем — оставляем только спортсменов у которых is_archived == False
        active_athletes = []
        for athlete_user in athlete_users:
            if athlete_user.athlete_id:
                athlete = db.get(Athlete, athlete_user.athlete_id)
                if athlete and not athlete.is_archived:
                    if athlete.current_version_id:
                        version = db.get(AthleteVersion, athlete.current_version_id)
                        if version:
                            athlete_user.photo_path = version.photo_path
                    active_athletes.append(athlete_user)

        members = coaches + active_athletes

        # Явно убеждаемся, что все данные загружены
        result = []
        for member in members:
            result.append(UserWithPassword.model_validate(member))
        return result


@app.get("/api/v1/users", response_model=list[UserWithPassword])
def list_users(role: str | None = None, club_id: int | None = None, current_user: User = Depends(get_current_user)):
    """Список учетных записей (admin — все, coach — только своих спортсменов). Параметры role и club_id фильтруют результаты."""
    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Доступ запрещен")

    with SessionLocal() as db:
        if current_user.role == "admin":
            # Админ видит всех или фильтрует по роли/клубу
            query = select(User).order_by(User.created_at.desc())

            if role and role.strip():
                query = query.where(User.role == role.strip())

            if club_id:
                query = query.where(User.club_id == club_id)
        else:
            # Тренер видит только своих спортсменов
            query = select(User).where(User.created_by_id == current_user.id, User.role == "athlete").order_by(User.created_at.desc())

        users = db.scalars(query).all()
        return [UserWithPassword.model_validate(u) for u in users]


@app.get("/api/v1/admin/all-users", response_model=list[UserWithPassword])
def list_all_users_admin(current_user: User = Depends(get_current_user)):
    """Получить всех пользователей вообще (для админа) - включая "висячих" спортсменов."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только а��министратор")

    with SessionLocal() as db:
        users = db.scalars(
            select(User).order_by(User.created_at.desc())
        ).all()
        return [UserWithPassword.model_validate(u) for u in users]


@app.get("/api/v1/coaches", response_model=list[UserResponse])
def list_coaches(current_user: User = Depends(get_current_user)):
    """Список всех тренеров (для dropdown при выборе тренера)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может просматривать список тренеров")

    with SessionLocal() as db:
        coaches = db.scalars(
            select(User).where(User.role == "coach", User.is_active == True).order_by(User.last_name, User.first_name)
        ).all()
        return [UserResponse.model_validate(coach) for coach in coaches]


@app.get("/api/v1/users/{user_id}")
def get_user_by_id(user_id: int, current_user: User = Depends(get_current_user)):
    """Получить информацию о пользователе по ID."""
    with SessionLocal() as db:
        user = db.get(User, user_id)
        if not user:
            raise HTTPException(status_code=404, detail="Пользователь не найден")

        # Загружаем название клуба
        club_name = None
        if user.club_id:
            club = db.get(Club, user.club_id)
            club_name = club.name if club else None

        user_dict = UserResponse.model_validate(user).model_dump()
        user_dict["club_name"] = club_name

        return user_dict


@app.put("/api/v1/users/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    last_name: str = Form(...),
    first_name: str = Form(...),
    middle_name: str = Form(None),
    club_id: int = Form(None),
    birth_date: str = Form(None),
    gender: str = Form(None),
    belt: str = Form(None),
    sport_rank: str = Form(None),
    description: str = Form(None),
    photo: UploadFile = File(None),
    current_user: User = Depends(get_current_user)
):
    """Обновить профиль пользователя (тренера)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только администратор может обновлять профили")

    with SessionLocal() as db:
        user = db.get(User, user_id)
        if not user:
            raise HTTPException(status_code=404, detail="Пользователь не найден")

        user.last_name = last_name.strip()
        user.first_name = first_name.strip()
        user.middle_name = middle_name.strip() if middle_name else None
        user.club_id = int(club_id) if club_id and club_id != "None" and club_id != "" else None
        user.birth_date = birth_date if birth_date and birth_date.strip() else None
        user.gender = gender if gender and gender.strip() else None
        user.belt = belt if belt and belt.strip() else None
        user.sport_rank = sport_rank if sport_rank and sport_rank.strip() else None
        user.description = description if description and description.strip() else None

        # Обработка фотографии
        if photo:
            upload_dir = Path("uploads/users")
            upload_dir.mkdir(parents=True, exist_ok=True)

            # Читаем и преобразуем фото
            photo_data = photo.file.read()
            from PIL import Image
            from io import BytesIO

            img = Image.open(BytesIO(photo_data))
            img = img.convert("RGB")
            img = img.resize((800, 800), Image.Resampling.LANCZOS)

            filename = f"user_{user_id}_{uuid4()}.jpg"
            filepath = upload_dir / filename
            img.save(filepath, "JPEG", quality=92)

            user.photo_path = f"users/{filename}"

        db.add(user)
        db.commit()
        db.refresh(user)

        return UserResponse.model_validate(user)


@app.delete("/api/v1/users/{user_id}", status_code=204)
def delete_user(
    user_id: int,
    current_user: User = Depends(get_current_user)
):
    """Удалить пользователя (только админ)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только администратор может удалять пользователей")

    with SessionLocal() as db:
        user = db.get(User, user_id)
        if not user:
            raise HTTPException(status_code=404, detail="Пользователь не найден")

        # Если это спортсмен - удаляем связанную карточку (Athlete и версии) через SQL
        if user.athlete_id:
            athlete_id = user.athlete_id
            # Удаляем зависимые записи
            db.execute(text("DELETE FROM athlete_coach_history WHERE athlete_id = :aid"), {"aid": athlete_id})
            db.execute(text("DELETE FROM accreditation_history WHERE athlete_id = :aid"), {"aid": athlete_id})
            db.execute(text("DELETE FROM athlete_deletion_requests WHERE athlete_id = :aid"), {"aid": athlete_id})
            db.execute(text("UPDATE users SET athlete_id = NULL WHERE athlete_id = :aid"), {"aid": athlete_id})
            db.execute(text("DELETE FROM competition_results WHERE version_id IN (SELECT id FROM athlete_versions WHERE athlete_id = :aid)"), {"aid": athlete_id})
            db.execute(text("DELETE FROM athlete_versions WHERE athlete_id = :aid"), {"aid": athlete_id})
            db.execute(text("DELETE FROM athletes WHERE id = :aid"), {"aid": athlete_id})
            db.commit()

        # Удаляем фото пользователя если существует
        if user.photo_path:
            try:
                photo_path = Path("uploads") / user.photo_path.lstrip("/")
                if photo_path.exists():
                    photo_path.unlink()
            except Exception as e:
                print(f"Ошибка при удалении фото пользователя: {e}")

        # Если это тренер — переводим его спортсменов без тренера (NULL)
        if user.role == "coach":
            db.execute(text("UPDATE athletes SET created_by_id = NULL WHERE created_by_id = :uid"), {"uid": user_id})
            db.commit()

        # Обнуляем ссылки на удаляемого пользователя у других (created_by_id)
        db.execute(text("UPDATE users SET created_by_id = NULL WHERE created_by_id = :uid"), {"uid": user_id})
        db.execute(text("DELETE FROM coach_requests WHERE user_id = :uid"), {"uid": user_id})
        db.execute(text("DELETE FROM password_reset_requests WHERE user_id = :uid"), {"uid": user_id})
        db.execute(text("DELETE FROM notifications WHERE user_id = :uid"), {"uid": user_id})
        db.execute(text("DELETE FROM athlete_coach_history WHERE old_coach_id = :uid OR new_coach_id = :uid OR initiated_by_id = :uid"), {"uid": user_id})
        db.commit()

        # Удаляем самого пользователя через SQL
        db.execute(text("DELETE FROM users WHERE id = :uid"), {"uid": user_id})
        db.commit()


@app.get("/api/v1/users/{user_id}/athletes")
def get_coach_athletes(user_id: int, current_user: User = Depends(get_current_user)):
    """Получить список спортсменов тренера."""
    with SessionLocal() as db:
        coach = db.get(User, user_id)
        if not coach or coach.role != "coach":
            raise HTTPException(status_code=404, detail="Тренер не найден")

        athletes = db.scalars(
            select(Athlete)
            .options(selectinload(Athlete.versions))
            .where(Athlete.created_by_id == user_id, Athlete.is_archived == False)
        ).all()

        result = []
        for athlete in athletes:
            current_version = next(
                (v for v in athlete.versions if v.id == athlete.current_version_id), None
            )
            if not current_version:
                continue
            result.append({
                "id": athlete.id,
                "last_name": current_version.last_name,
                "first_name": current_version.first_name,
                "middle_name": current_version.middle_name,
                "belt": current_version.belt,
                "sport_rank": current_version.sport_rank,
                "photo_path": current_version.photo_path,
            })

        result.sort(key=lambda a: (a["last_name"] or "", a["first_name"] or ""))
        return result


@app.get("/api/v1/users/me/athlete-card")
def get_my_athlete_card(current_user: User = Depends(get_current_user)):
    """Получить свою карточку спортсмена (только для athlete)."""
    if current_user.role != "athlete":
        raise HTTPException(status_code=403, detail="Только спортсмены могут получить свою карточку")

    if not current_user.athlete_id:
        raise HTTPException(status_code=404, detail="У вас нет связанной карточки спортсмена")

    with SessionLocal() as db:
        athlete = db.scalar(
            select(Athlete)
            .options(selectinload(Athlete.versions))
            .where(Athlete.id == current_user.athlete_id)
        )

        if athlete is None:
            raise HTTPException(status_code=404, detail="Карточка спортсмена не найдена")

        current_version = next(
            (v for v in athlete.versions if v.id == athlete.current_version_id),
            None,
        )

        if current_version is None:
            raise HTTPException(status_code=404, detail="У спортсмена нет утверждённой версии карточки")

        competitions = db.scalars(
            select(CompetitionResult)
            .where(CompetitionResult.version_id == current_version.id)
            .order_by(CompetitionResult.year.desc(), CompetitionResult.id.desc())
        ).all()

        # Загружаем имя тренера и клуб
        coach = db.get(User, athlete.created_by_id)
        coach_name = f"{coach.last_name} {coach.first_name}" if coach else None

        club_name = None
        if coach and coach.club_id:
            club = db.get(Club, coach.club_id)
            club_name = club.name if club else None

        return {
            "id": athlete.id,
            "current_version_id": current_version.id,
            "version_number": current_version.version_number,
            "status": current_version.status,
            "last_name": current_version.last_name,
            "first_name": current_version.first_name,
            "middle_name": current_version.middle_name,
            "birth_date": current_version.birth_date,
            "gender": current_version.gender,
            "sport_rank": current_version.sport_rank,
            "belt": current_version.belt,
            "photo_path": current_version.photo_path,
            "created_at": athlete.created_at,
            "updated_at": athlete.updated_at,
            "coach_name": coach_name,
            "club_name": club_name,
            "competitions": [
                {
                    "id": item.id,
                    "tournament_name": item.tournament_name,
                    "year": item.year,
                    "placement": item.placement,
                    "weight_category": item.weight_category,
                }
                for item in competitions
            ],
        }


@app.get("/api/v1/clubs", response_model=list[ClubResponse])
def list_clubs():
    """Список всех клубов."""
    with SessionLocal() as db:
        clubs = db.scalars(select(Club).order_by(Club.name)).all()
        return clubs


@app.post("/api/v1/clubs", response_model=ClubResponse, status_code=201)
def create_club(club_data: ClubCreate, current_user: User = Depends(get_current_user)):
    """Создать клуб (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может создавать клубы")

    with SessionLocal() as db:
        club = Club(**club_data.model_dump())
        db.add(club)
        db.commit()
        db.refresh(club)
        return club


@app.get("/api/v1/clubs/{club_id}", response_model=ClubResponse)
def get_club(club_id: int):
    """Получить информацию о клубе."""
    with SessionLocal() as db:
        club = db.get(Club, club_id)
        if not club:
            raise HTTPException(status_code=404, detail="Клуб не найден")
        return club


@app.put("/api/v1/clubs/{club_id}", response_model=ClubResponse)
def update_club(club_id: int, club_data: ClubUpdate, current_user: User = Depends(get_current_user)):
    """Обновить клуб (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может изменять клубы")

    with SessionLocal() as db:
        club = db.get(Club, club_id)
        if not club:
            raise HTTPException(status_code=404, detail="Клуб не найден")

        update_data = club_data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(club, key, value)

        db.commit()
        db.refresh(club)
        return club


def remove_uploaded_file(path: str | None) -> None:
    """Удалить файл из uploads, если он там лежит."""
    if path and path.startswith("/uploads/"):
        file_path = UPLOAD_DIR / Path(path).name
        if file_path.exists():
            file_path.unlink()


@app.post("/api/v1/clubs/{club_id}/photo", response_model=ClubResponse)
def upload_club_photo(
    club_id: int,
    photo: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Загрузить аватарку клуба (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может менять фото клуба")

    with SessionLocal() as db:
        club = db.get(Club, club_id)
        if not club:
            raise HTTPException(status_code=404, detail="Клуб не найден")

        new_path = save_photo(photo)
        old_path = club.photo_path
        club.photo_path = new_path
        db.commit()
        db.refresh(club)

        remove_uploaded_file(old_path)
        return club


@app.delete("/api/v1/clubs/{club_id}", status_code=204)
def delete_club(club_id: int, current_user: User = Depends(get_current_user)):
    """Удалить клуб (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может удалять клубы")

    with SessionLocal() as db:
        club = db.get(Club, club_id)
        if not club:
            raise HTTPException(status_code=404, detail="Клуб не найден")

        photo_path = club.photo_path
        db.delete(club)
        db.commit()
        remove_uploaded_file(photo_path)


@app.post("/api/v1/coach-requests", response_model=CoachRequestResponse, status_code=201)
def create_coach_request(request_data: CoachRequestCreate, current_user: User = Depends(get_current_user)):
    """Подать заявку на присоединение к клубу как тренер."""
    if current_user.role != "coach":
        raise HTTPException(status_code=403, detail="Только тренер может подавать заявки")

    with SessionLocal() as db:
        # Проверяем, состоит ли тренер уже в этом клубе
        if current_user.club_id == request_data.club_id:
            raise HTTPException(status_code=400, detail="Вы уже состоите в этом клубе")

        # Проверяем, есть ли уже активная заявка на присоединение к этому клубу
        existing = db.scalar(
            select(CoachRequest).where(
                CoachRequest.user_id == current_user.id,
                CoachRequest.club_id == request_data.club_id,
                CoachRequest.status == "pending"
            )
        )
        if existing:
            raise HTTPException(status_code=400, detail="У вас уже есть активная заявка на присоединение к этому клубу")

        request = CoachRequest(
            user_id=current_user.id,
            club_id=request_data.club_id,
            message=request_data.message,
            status="pending"
        )
        db.add(request)
        db.commit()
        db.refresh(request)
        return request


@app.get("/api/v1/coach-requests", response_model=list[CoachRequestResponse])
def list_coach_requests(current_user: User = Depends(get_current_user)):
    """Список заявок (admin видит все, тренер только свои)."""
    with SessionLocal() as db:
        if current_user.role == "admin":
            requests = db.scalars(
                select(CoachRequest).order_by(CoachRequest.created_at.desc())
            ).all()
        else:
            requests = db.scalars(
                select(CoachRequest)
                .where(CoachRequest.user_id == current_user.id)
                .order_by(CoachRequest.created_at.desc())
            ).all()
        return requests


@app.put("/api/v1/coach-requests/{request_id}", response_model=CoachRequestResponse)
def review_coach_request(
    request_id: int,
    review: CoachRequestReview,
    current_user: User = Depends(get_current_user)
):
    """Рассмотреть заявку тренера (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может рассматривать заявки")

    with SessionLocal() as db:
        request = db.get(CoachRequest, request_id)
        if not request:
            raise HTTPException(status_code=404, detail="Заявка не найдена")

        if request.status != "pending":
            raise HTTPException(status_code=400, detail="Заявка уже рассмотрена")

        request.status = review.status
        request.admin_comment = review.admin_comment
        request.reviewed_by_id = current_user.id
        request.reviewed_at = datetime.utcnow()

        if review.status == "approved":
            user = db.get(User, request.user_id)
            if user:
                user.club_id = request.club_id

        db.commit()
        db.refresh(request)
        return request


@app.delete("/api/v1/coach-requests/{request_id}", status_code=204)
def delete_coach_request(
    request_id: int,
    current_user: User = Depends(get_current_user)
):
    """Удалить заявку тренера (тренер - свою в любом статусе, админ - только завершённые)."""
    with SessionLocal() as db:
        request = db.get(CoachRequest, request_id)
        if not request:
            raise HTTPException(status_code=404, detail="Заявка не найдена")

        if current_user.role == "admin":
            # Админ может удалить только завершённые заявки
            if request.status == "pending":
                raise HTTPException(status_code=400, detail="Только завершённые заявки можно удалить")
        elif current_user.role == "coach" and request.user_id == current_user.id:
            # Тренер может удалить свою заявку в любом статусе
            pass
        else:
            raise HTTPException(status_code=403, detail="Нельзя удалить эту заявку")

        db.delete(request)
        db.commit()


@app.get("/api/v1/athletes", response_model=list[AthleteResponse])
def list_athletes(q: str | None = None, include_archived: bool = False, current_user: User = Depends(get_current_user)):
    with SessionLocal() as db:
        query = select(Athlete).options(selectinload(Athlete.versions))

        # Исключаем архивированных по умолчанию
        if not include_archived:
            query = query.where(Athlete.is_archived.is_(False))

        # Фильтр по тренеру: coach видит только своих спортсменов
        if current_user.role == "coach":
            query = query.where(Athlete.created_by_id == current_user.id)

        athletes = db.scalars(query).all()

        result = []
        for athlete in athletes:
            current_version = None

            # Пытаемся получить текущую версию
            if athlete.current_version_id:
                current_version = next(
                    (v for v in athlete.versions if v.id == athlete.current_version_id),
                    None
                )

            # Если текущей версии нет, ищем последнюю одобренную
            if not current_version:
                approved_versions = [v for v in athlete.versions if v.status == "approved"]
                if approved_versions:
                    current_version = approved_versions[-1]

            # Пропускаем если вообще нет версии
            if not current_version:
                continue

            if q and q.strip():
                search = q.strip().lower()
                if not (search in current_version.last_name.lower() or
                       search in current_version.first_name.lower() or
                       (current_version.middle_name and search in current_version.middle_name.lower())):
                    continue

            # Загружаем имя тренера
            coach = db.get(User, athlete.created_by_id)
            coach_name = f"{coach.last_name} {coach.first_name}" if coach else None

            result.append(AthleteResponse(
                id=athlete.id,
                current_version_id=athlete.current_version_id,
                created_at=athlete.created_at,
                updated_at=athlete.updated_at,
                is_archived=athlete.is_archived,
                created_by_id=athlete.created_by_id,
                coach_name=coach_name,
                last_name=current_version.last_name,
                first_name=current_version.first_name,
                middle_name=current_version.middle_name,
                birth_date=current_version.birth_date,
                gender=current_version.gender,
                sport_rank=current_version.sport_rank,
                belt=current_version.belt,
                photo_path=current_version.photo_path,
            ))

        result.sort(key=lambda a: (a.last_name or "", a.first_name or ""))
        return result


@app.post(
    "/api/v1/athletes",
    response_model=AthleteVersionResponse,
    status_code=201,
)
def create_athlete(
    last_name: str = Form(...),
    first_name: str = Form(...),
    birth_date: date = Form(...),
    gender: str = Form(...),
    belt: str = Form(...),
    photo: UploadFile = File(...),
    middle_name: str | None = Form(None),
    sport_rank: str | None = Form(None),
    username: str = Form(...),
    password: str = Form(...),
    coach_id: int | None = Form(None),
    current_user: User = Depends(get_current_user),
):
    photo_path = save_photo(photo)

    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Только админ и тренер могут создавать спортсменов")

    with SessionLocal() as db:
        # Проверка уникальности логина
        existing_user = db.scalar(
            select(User).where(User.username == username)
        )
        if existing_user:
            raise HTTPException(status_code=400, detail="Логин уже занят")

        # Определяем ID тренера
        # Если админ создаёт и указал coach_id — используем его
        # Если тренер создаёт — используем его ID
        if current_user.role == "admin" and coach_id:
            # Проверяем, что coach_id принадлежит реальному тренеру
            coach = db.get(User, coach_id)
            if not coach or coach.role != "coach":
                raise HTTPException(status_code=400, detail="Указанный тренер не найден")
            final_coach_id = coach_id
            coach_club_id = coach.club_id
        else:
            # Тренер создаёт — используем его ID
            final_coach_id = current_user.id
            coach_club_id = current_user.club_id

        athlete = Athlete(created_by_id=final_coach_id)
        db.add(athlete)
        db.flush()

        # Если админ создаёт — версия сразу approved, если тренер — pending (на модерацию)
        initial_status = "approved" if current_user.role == "admin" else "pending"

        version = AthleteVersion(
            athlete_id=athlete.id,
            version_number=1,
            status=initial_status,
            last_name=last_name.strip(),
            first_name=first_name.strip(),
            middle_name=middle_name.strip() if middle_name else None,
            birth_date=birth_date,
            gender=gender,
            sport_rank=sport_rank or None,
            belt=belt,
            photo_path=photo_path,
        )

        db.add(version)
        db.flush()

        # Если версия сразу approved — устанавливаем её как текущую
        if initial_status == "approved":
            athlete.current_version_id = version.id
            version.moderated_by_id = current_user.id
            version.moderated_at = datetime.utcnow()

        # Создаём учётную запись для спортсмена
        password_hash = hash_password(password)
        athlete_user = User(
            username=username,
            password_hash=password_hash,
            plain_password=password,
            role="athlete",
            last_name=last_name.strip(),
            first_name=first_name.strip(),
            middle_name=middle_name.strip() if middle_name else None,
            athlete_id=athlete.id,
            created_by_id=final_coach_id,
            club_id=coach_club_id,  # Автоматически присваиваем клуб тренера
        )
        db.add(athlete_user)

        db.commit()
        db.refresh(version)

        return version


@app.get("/api/v1/athletes/{athlete_id}")
def get_athlete(athlete_id: int):
    with SessionLocal() as db:
        athlete = db.scalar(
            select(Athlete)
            .options(selectinload(Athlete.versions))
            .where(Athlete.id == athlete_id)
        )

        if athlete is None:
            raise HTTPException(
                status_code=404,
                detail="Спортсмен не найден",
            )

        current_version = next(
            (v for v in athlete.versions if v.id == athlete.current_version_id),
            None,
        )

        if current_version is None:
            raise HTTPException(
                status_code=404,
                detail="У спортсмена нет утверждённой версии карточки",
            )

        competitions = db.scalars(
            select(CompetitionResult)
            .where(CompetitionResult.version_id == current_version.id)
            .order_by(CompetitionResult.year.desc(), CompetitionResult.id.desc())
        ).all()

        # Загружаем имя тренера и клуб
        coach = db.get(User, athlete.created_by_id)
        coach_name = f"{coach.last_name} {coach.first_name}" if coach else None

        club_name = None
        if coach and coach.club_id:
            club = db.get(Club, coach.club_id)
            club_name = club.name if club else None

        return {
            "id": athlete.id,
            "current_version_id": current_version.id,
            "version_number": current_version.version_number,
            "status": current_version.status,
            "last_name": current_version.last_name,
            "first_name": current_version.first_name,
            "middle_name": current_version.middle_name,
            "birth_date": current_version.birth_date,
            "gender": current_version.gender,
            "sport_rank": current_version.sport_rank,
            "belt": current_version.belt,
            "photo_path": current_version.photo_path,
            "created_at": athlete.created_at,
            "updated_at": athlete.updated_at,
            "created_by_id": athlete.created_by_id,
            "coach_name": coach_name,
            "club_name": club_name,
            "competitions": [
                {
                    "id": item.id,
                    "tournament_name": item.tournament_name,
                    "year": item.year,
                    "placement": item.placement,
                    "weight_category": item.weight_category,
                }
                for item in competitions
            ],
        }


@app.get("/api/v1/athletes/{athlete_id}/versions", response_model=list[AthleteVersionResponse])
def list_athlete_versions(athlete_id: int, current_user: User = Depends(get_current_user)):
    """История версий карточки спортсмена."""
    with SessionLocal() as db:
        versions = db.scalars(
            select(AthleteVersion)
            .where(AthleteVersion.athlete_id == athlete_id)
            .order_by(AthleteVersion.version_number.desc())
        ).all()
        return versions


@app.put(
    "/api/v1/athletes/{athlete_id}",
    response_model=AthleteVersionResponse,
)
async def update_athlete(
    athlete_id: int,
    request: Request,
    last_name: str = Form(...),
    first_name: str = Form(...),
    birth_date: date = Form(...),
    gender: str = Form(...),
    belt: str = Form(...),
    middle_name: str | None = Form(None),
    sport_rank: str | None = Form(None),
    photo: UploadFile | None = File(None),
    coach_id: int | None = Form(None),
    current_user: User = Depends(get_current_user),
):
    """Создать новую версию карточки (статус pending — на модерацию, или сразу approved если админ). Админ может изменить тренера."""
    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Только админ и тренер могут редактировать спортсменов")

    with SessionLocal() as db:
        athlete = db.scalar(
            select(Athlete)
            .options(selectinload(Athlete.versions))
            .where(Athlete.id == athlete_id)
        )

        if athlete is None:
            raise HTTPException(
                status_code=404,
                detail="Спортсмен не найден",
            )

        # Проверка: тренер может редактировать только своих спортсменов
        if current_user.role == "coach" and athlete.created_by_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="Вы можете редактировать только своих спортсменов"
            )

        current_version = next(
            (v for v in athlete.versions if v.id == athlete.current_version_id),
            None,
        )

        if current_version is None:
            raise HTTPException(
                status_code=404,
                detail="У спортсмена нет утверждённой версии карточки",
            )

        next_number = current_version.version_number + 1

        photo_path = current_version.photo_path
        if photo is not None and photo.filename:
            photo_path = save_photo(photo)

        # Если админ редактирует — версия сразу approved, если тренер — pending
        initial_status = "approved" if current_user.role == "admin" else "pending"

        # Если админ меняет тренера
        if current_user.role == "admin" and coach_id and coach_id != athlete.created_by_id:
            # Проверяем, что coach_id принадлежит реальному тренеру
            coach = db.get(User, coach_id)
            if not coach or coach.role != "coach":
                raise HTTPException(status_code=400, detail="Указанный тренер не найден")

            old_coach_id = athlete.created_by_id
            athlete.created_by_id = coach_id

            # Обновляем User.created_by_id для спортсмена
            athlete_user = db.scalar(
                select(User).where(User.athlete_id == athlete.id)
            )
            if athlete_user:
                athlete_user.created_by_id = coach_id

            # Создаём запись истории передачи
            history = AthleteCoachHistory(
                athlete_id=athlete_id,
                old_coach_id=old_coach_id,
                new_coach_id=coach_id,
                reason="Изменение тренера через редактирование карточки",
                initiated_by_id=current_user.id
            )
            db.add(history)

        version = AthleteVersion(
            athlete_id=athlete.id,
            version_number=next_number,
            status=initial_status,
            last_name=last_name.strip(),
            first_name=first_name.strip(),
            middle_name=middle_name.strip() if middle_name else None,
            birth_date=birth_date,
            gender=gender,
            belt=belt,
            sport_rank=sport_rank or None,
            photo_path=photo_path,
        )

        db.add(version)
        db.flush()

        # Если версия сразу approved — устанавливаем её как текущую
        if initial_status == "approved":
            athlete.current_version_id = version.id
            version.moderated_by_id = current_user.id
            version.moderated_at = datetime.utcnow()
        else:
            # Если версия отправлена на модерацию — уведомляем всех админов
            admins = db.scalars(select(User).where(User.role == "admin", User.is_active == True)).all()
            for admin in admins:
                create_notification(
                    db,
                    admin.id,
                    "moderation",
                    "Новая версия карточки спортсмена на модерации",
                    f"Тренер {current_user.last_name} {current_user.first_name} создал новую версию карточки спортсмена {last_name} {first_name} (версия #{version.version_number})",
                    "/moderation"
                )

        # Переносим соревнования в новую версию, чтобы история не терялась
        old_competitions = db.scalars(
            select(CompetitionResult).where(
                CompetitionResult.version_id == current_version.id
            )
        ).all()

        for comp in old_competitions:
            db.add(
                CompetitionResult(
                    version_id=version.id,
                    tournament_name=comp.tournament_name,
                    year=comp.year,
                    placement=comp.placement,
                    weight_category=comp.weight_category,
                )
            )

        db.commit()
        db.refresh(version)

        # Обновить также User.last_name, first_name, middle_name для спортсмена
        athlete_user = db.scalar(
            select(User).where(User.athlete_id == athlete.id)
        )
        if athlete_user and initial_status == "approved":
            athlete_user.last_name = last_name.strip()
            athlete_user.first_name = first_name.strip()
            athlete_user.middle_name = middle_name.strip() if middle_name else None
            db.commit()

        # Явно загружаем все атрибуты перед выходом из сессии
        # Чтобы избежать DetachedInstanceError
        version_dict = {
            "id": version.id,
            "athlete_id": version.athlete_id,
            "version_number": version.version_number,
            "status": version.status,
            "last_name": version.last_name,
            "first_name": version.first_name,
            "middle_name": version.middle_name,
            "birth_date": version.birth_date,
            "gender": version.gender,
            "sport_rank": version.sport_rank,
            "belt": version.belt,
            "photo_path": version.photo_path,
            "moderation_comment": version.moderation_comment,
            "moderated_by_id": version.moderated_by_id,
            "moderated_at": version.moderated_at,
            "created_at": version.created_at,
        }

        return version_dict


@app.delete("/api/v1/athlete-versions/{version_id}", status_code=204)
def delete_athlete_version(version_id: int, current_user: User = Depends(get_current_user)):
    """Отозвать pending версию спортсмена (только тренер-создатель). Удаляет спортсмена целиком."""
    with SessionLocal() as db:
        version = db.get(AthleteVersion, version_id)
        if not version:
            raise HTTPException(status_code=404, detail="Версия не найдена")

        # Проверяем, что это pending версия
        if version.status != "pending":
            raise HTTPException(status_code=400, detail="Можно отозвать только pending версии")

        # Получаем спортсмена
        athlete = db.get(Athlete, version.athlete_id)
        if not athlete or athlete.created_by_id != current_user.id:
            raise HTTPException(status_code=403, detail="Только тренер-создатель может отозвать версию")

        # Если это единственная версия (pending) — удаляем спортсмена целиком
        athlete_versions = db.scalars(
            select(AthleteVersion).where(AthleteVersion.athlete_id == athlete.id)
        ).all()

        if len(athlete_versions) == 1 and athlete_versions[0].id == version_id:
            # Удаляем фото если есть
            if version.photo_path and version.photo_path.startswith("/uploads/"):
                photo_file = UPLOAD_DIR / Path(version.photo_path).name
                if photo_file.exists():
                    photo_file.unlink()

            # Удаляем User спортсмена
            athlete_user = db.scalar(
                select(User).where(User.athlete_id == athlete.id)
            )
            if athlete_user:
                db.delete(athlete_user)

            # Удаляем версию и спортсмена
            db.delete(version)
            db.delete(athlete)
        else:
            # Если есть другие версии — просто удаляем эту
            db.delete(version)

        db.commit()


@app.delete("/api/v1/athletes/{athlete_id}")
def delete_athlete(athlete_id: int, current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может удалять спортсменов")

    with SessionLocal() as db:
        athlete = db.scalar(
            select(Athlete)
            .options(selectinload(Athlete.versions))
            .where(Athlete.id == athlete_id)
        )

        if athlete is None:
            raise HTTPException(
                status_code=404,
                detail="Спортсмен не найден",
            )

        photo_paths = [v.photo_path for v in athlete.versions]

        # Удаляем полностью через SQL, чтобы избежать проблем с зависимостями ORM
        db.execute(text("DELETE FROM athlete_coach_history WHERE athlete_id = :aid"), {"aid": athlete_id})
        db.execute(text("DELETE FROM accreditation_history WHERE athlete_id = :aid"), {"aid": athlete_id})
        db.execute(text("DELETE FROM athlete_deletion_requests WHERE athlete_id = :aid"), {"aid": athlete_id})
        db.execute(text("UPDATE users SET athlete_id = NULL WHERE athlete_id = :aid"), {"aid": athlete_id})
        db.execute(text("DELETE FROM competition_results WHERE version_id IN (SELECT id FROM athlete_versions WHERE athlete_id = :aid)"), {"aid": athlete_id})
        db.execute(text("DELETE FROM athlete_versions WHERE athlete_id = :aid"), {"aid": athlete_id})
        db.execute(text("DELETE FROM athletes WHERE id = :aid"), {"aid": athlete_id})

        db.commit()

        for path in photo_paths:
            if path and path.startswith("/uploads/"):
                photo_file = UPLOAD_DIR / Path(path).name
                if photo_file.exists():
                    photo_file.unlink()

        return {
            "status": "ok",
            "message": "Спортсмен удалён",
        }


@app.post(
    "/api/v1/athletes/{athlete_id}/competitions",
    response_model=CompetitionResponse,
    status_code=201,
)
def create_competition(
    athlete_id: int,
    competition_data: CompetitionCreate,
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Только админ и тренер могут добавлять результаты")

    with SessionLocal() as db:
        athlete = db.get(Athlete, athlete_id)

        if athlete is None:
            raise HTTPException(
                status_code=404,
                detail="Спортсмен не найден",
            )

        if athlete.current_version_id is None:
            raise HTTPException(
                status_code=400,
                detail="Нельзя добавить соревнование без утверждённой карточки",
            )

        competition = CompetitionResult(
            version_id=athlete.current_version_id,
            **competition_data.model_dump(),
        )

        db.add(competition)
        db.commit()
        db.refresh(competition)

        return competition


@app.put(
    "/api/v1/competitions/{competition_id}",
    response_model=CompetitionResponse,
)
def update_competition(
    competition_id: int,
    competition_data: CompetitionCreate,
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Только админ и тренер могут редактировать результаты")

    with SessionLocal() as db:
        competition = db.get(CompetitionResult, competition_id)

        if competition is None:
            raise HTTPException(
                status_code=404,
                detail="Запись о соревновании не найдена",
            )

        for field, value in competition_data.model_dump().items():
            setattr(competition, field, value)

        db.commit()
        db.refresh(competition)

        return competition


@app.delete("/api/v1/competitions/{competition_id}")
def delete_competition(competition_id: int, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Только админ и тренер могут удалять результаты")

    with SessionLocal() as db:
        competition = db.get(CompetitionResult, competition_id)

        if competition is None:
            raise HTTPException(
                status_code=404,
                detail="Запись о соревновании не найдена",
            )

        db.delete(competition)
        db.commit()

        return {
            "status": "ok",
            "message": "Запись о соревновании удалена",
        }


@app.get("/api/v1/moderation/pending", response_model=list[AthleteVersionResponse])
def list_pending_versions(current_user: User = Depends(get_current_user)):
    """Список версий на модерации (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        versions = db.scalars(
            select(AthleteVersion)
            .where(AthleteVersion.status == "pending")
            .order_by(AthleteVersion.created_at)
        ).all()
        return versions


@app.get("/api/v1/moderation/{version_id}/details")
def get_version_details(version_id: int, current_user: User = Depends(get_current_user)):
    """Получить деталь версии с информацией о тренере и текущей версией для сравнения."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        version = db.get(AthleteVersion, version_id)
        if not version:
            raise HTTPException(status_code=404, detail="Версия не найдена")

        athlete = db.get(Athlete, version.athlete_id)
        if not athlete:
            raise HTTPException(status_code=404, detail="Спортсмен не найден")

        # Получаем предыдущую версию (N-1) для сравнения
        # Для просмотра истории: предыдущая версия по номеру
        all_versions = db.scalars(
            select(AthleteVersion)
            .where(AthleteVersion.athlete_id == version.athlete_id)
            .order_by(AthleteVersion.version_number)
        ).all()

        # Находим версию с номером на 1 меньше
        prev_version = None
        for v in all_versions:
            if v.version_number == version.version_number - 1:
                prev_version = v
                break

        # Если нет предыдущей версии — используем текущую одобренную
        if prev_version is None and athlete.current_version_id and athlete.current_version_id != version.id:
            prev_version = db.get(AthleteVersion, athlete.current_version_id)

        # Получаем информацию о тренере
        coach = db.get(User, athlete.created_by_id)

        # Получаем информацию о клубе тренера
        club = None
        if coach and coach.club_id:
            club = db.get(Club, coach.club_id)

        # Получаем историю выступлений
        competitions = db.scalars(
            select(CompetitionResult).where(CompetitionResult.version_id == version.id)
        ).all()

        return {
            "new_version": AthleteVersionResponse.model_validate(version),
            "current_version": AthleteVersionResponse.model_validate(prev_version) if prev_version else None,
            "coach": {
                "id": coach.id,
                "last_name": coach.last_name,
                "first_name": coach.first_name,
                "middle_name": coach.middle_name,
                "username": coach.username,
            } if coach else None,
            "club": {
                "id": club.id,
                "name": club.name,
            } if club else None,
            "competitions": [
                {
                    "id": c.id,
                    "tournament_name": c.tournament_name,
                    "year": c.year,
                    "placement": c.placement,
                    "weight_category": c.weight_category,
                }
                for c in competitions
            ],
        }


@app.get("/api/v1/my-athlete-versions", response_model=list[AthleteVersionResponse])
def list_my_athlete_versions(current_user: User = Depends(get_current_user)):
    """Только заявки которые тренер сам отправил на модерацию (исключая скрытые)."""
    if current_user.role != "coach":
        raise HTTPException(status_code=403, detail="Только тренеры")

    with SessionLocal() as db:
        versions = db.scalars(
            select(AthleteVersion)
            .join(Athlete)
            .where(
                Athlete.created_by_id == current_user.id,
                AthleteVersion.status != "draft"
            )
            .order_by(AthleteVersion.created_at.desc())
        ).all()
        return versions


@app.get("/api/v1/moderation/history", response_model=list[AthleteVersionResponse])
def list_moderation_history(current_user: User = Depends(get_current_user)):
    """История рассмотренных версий (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        versions = db.scalars(
            select(AthleteVersion)
            .where(AthleteVersion.status.in_(["approved", "rejected"]))
            .order_by(AthleteVersion.moderated_at.desc().nullslast())
            .limit(100)
        ).all()
        return versions


@app.post("/api/v1/moderation/{version_id}", response_model=AthleteVersionResponse)
def moderate_version(
    version_id: int,
    decision: ModerationDecision,
    current_user: User = Depends(get_current_user)
):
    """Одобрить/отклонить версию (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        version = db.get(AthleteVersion, version_id)
        if not version:
            raise HTTPException(status_code=404, detail="Версия не найдена")

        if version.status != "pending":
            raise HTTPException(status_code=400, detail="Версия уже рассмотрена")

        version.status = decision.status
        version.moderation_comment = decision.comment
        version.moderated_by_id = current_user.id
        version.moderated_at = datetime.utcnow()

        # Получаем спортсмена и тренера для уведомлений
        athlete = db.get(Athlete, version.athlete_id)

        if decision.status == "approved":
            if athlete:
                athlete.current_version_id = version.id

                # Уведомление тренеру
                create_notification(
                    db,
                    athlete.created_by_id,
                    "moderation",
                    "✅ Версия карточки одобрена",
                    f"Версия #{version.version_number} спортсмена {version.last_name} {version.first_name} одобрена и теперь доступна в профиле",
                    f"/athlete/{athlete.id}"
                )
        else:  # rejected
            # Если это единственная версия (pending) - удаляем спортсмена и юзера, но оставляем версию как запись в истории
            athlete_versions = db.scalars(
                select(AthleteVersion).where(AthleteVersion.athlete_id == version.athlete_id)
            ).all()

            athlete_deleted = False
            if len(athlete_versions) == 1 and athlete_versions[0].id == version_id:
                # Отправляем уведомление тренеру перед удалением
                if athlete:
                    comment_text = f"\n\nКомментарий администратора: {decision.comment}" if decision.comment else ""
                    create_notification(
                        db,
                        athlete.created_by_id,
                        "moderation",
                        "❌ Карточка спортсмена отклонена и удалена",
                        f"Версия #{version.version_number} спортсмена {version.last_name} {version.first_name} была отклонена и удалена из системы. Это была единственная версия карточки.{comment_text}",
                        "/my-athletes"
                    )

                # Удаляем фото если есть
                if version.photo_path and version.photo_path.startswith("/uploads/"):
                    photo_file = UPLOAD_DIR / Path(version.photo_path).name
                    if photo_file.exists():
                        photo_file.unlink()

                # Удаляем User спортсмена
                athlete_user = db.scalar(
                    select(User).where(User.athlete_id == version.athlete_id)
                )
                if athlete_user:
                    db.delete(athlete_user)

                # Удаляем спортсмена (версия останется как запись об отклонении)
                if athlete:
                    db.delete(athlete)
                    athlete_deleted = True
            else:
                # Если есть другие версии - отправляем уведомление тренеру
                if athlete:
                    comment_text = f"\n\nКомментарий администратора: {decision.comment}" if decision.comment else ""
                    create_notification(
                        db,
                        athlete.created_by_id,
                        "moderation",
                        "❌ Версия карточки отклонена",
                        f"Версия #{version.version_number} спортсмена {version.last_name} {version.first_name} отклонена. Пожалуйста, исправьте данные и отправьте заново.{comment_text}",
                        f"/athlete/{athlete.id}"
                    )

        db.commit()

        # Не вызываем refresh если спортсмен был удалён
        if decision.status == "approved" or not athlete_deleted:
            db.refresh(version)

        return version


@app.delete("/api/v1/athlete-versions/{version_id}/history", status_code=204)
def delete_version_from_history(version_id: int, current_user: User = Depends(get_current_user)):
    """Удалить rejected версию из истории (только админ)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        version = db.get(AthleteVersion, version_id)
        if not version:
            raise HTTPException(status_code=404, detail="Версия не найдена")

        if version.status != "rejected":
            raise HTTPException(status_code=400, detail="Можно удалять только rejected версии")

        # Удаляем фото если есть
        if version.photo_path and version.photo_path.startswith("/uploads/"):
            photo_file = UPLOAD_DIR / Path(version.photo_path).name
            if photo_file.exists():
                photo_file.unlink()

        db.delete(version)
        db.commit()


@app.get("/api/v1/export/athletes.xlsx")
def export_athletes_xlsx(current_user: User = Depends(get_current_user)):
    """
    Выгрузка реестра спортсменов и результатов выступлений в Excel.

    Доступ: admin и coach.
    """
    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Только админ и тренер могут выгружать данные")

    with SessionLocal() as db:
        athletes = db.scalars(
            select(Athlete).options(
                selectinload(Athlete.versions).selectinload(AthleteVersion.competitions)
            )
        ).all()

        athlete_rows: list[dict] = []
        competition_rows: list[dict] = []

        for athlete in athletes:
            current_version = next(
                (v for v in athlete.versions if v.id == athlete.current_version_id),
                None,
            )
            if not current_version:
                continue

            athlete_rows.append(
                {
                    "id": athlete.id,
                    "last_name": current_version.last_name,
                    "first_name": current_version.first_name,
                    "middle_name": current_version.middle_name,
                    "birth_date": current_version.birth_date,
                    "gender": current_version.gender,
                    "sport_rank": current_version.sport_rank,
                    "belt": current_version.belt,
                    "version_number": current_version.version_number,
                    "created_at": current_version.created_at,
                }
            )

            for comp in current_version.competitions:
                competition_rows.append(
                    {
                        "last_name": current_version.last_name,
                        "first_name": current_version.first_name,
                        "tournament_name": comp.tournament_name,
                        "year": comp.year,
                        "placement": comp.placement,
                        "weight_category": comp.weight_category,
                    }
                )

    content = build_athletes_export(athlete_rows, competition_rows)

    filename = f"accreditation_{datetime.now().strftime('%Y%m%d_%H%M')}.xlsx"

    return StreamingResponse(
        content=iter([content]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(content)),
        },
    )


@app.post("/api/v1/users/change-password")
def change_password(
    request: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
):
    """Смена пароля пользователем."""
    if not verify_password(request.old_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Неверный текущий пароль")

    with SessionLocal() as db:
        user = db.get(User, current_user.id)
        if not user:
            raise HTTPException(status_code=404, detail="Пользователь не найден")

        user.password_hash = hash_password(request.new_password)
        user.plain_password = request.new_password
        db.commit()

    return {"status": "ok", "message": "Пароль успешно изменён"}


@app.post("/api/v1/password-reset-requests", response_model=PasswordResetRequestResponse, status_code=201)
def create_password_reset_request(
    request_data: PasswordResetRequestCreate,
    current_user: User = Depends(get_current_user),
):
    """Подать заявку на восстановление пароля (авторизованный пользователь)."""
    if current_user.role not in ["coach", "athlete"]:
        raise HTTPException(status_code=403, detail="Только тренеры и спортсмены могут подавать заявки")

    with SessionLocal() as db:
        existing = db.scalar(
            select(PasswordResetRequest).where(
                PasswordResetRequest.user_id == current_user.id,
                PasswordResetRequest.status == "pending"
            )
        )
        if existing:
            raise HTTPException(status_code=400, detail="У вас уже есть активная заявка")

        reset_request = PasswordResetRequest(
            user_id=current_user.id,
            message=request_data.message,
            status="pending"
        )
        db.add(reset_request)
        db.commit()
        db.refresh(reset_request)
        return reset_request


@app.post("/api/v1/password-reset-public", status_code=201)
def create_password_reset_public(request_data: dict):
    """Публичная заявка на восстановление пароля (без авторизации)."""
    username = request_data.get("username")
    last_name = request_data.get("last_name")
    first_name = request_data.get("first_name")
    middle_name = request_data.get("middle_name")
    birth_date_str = request_data.get("birth_date")
    message = request_data.get("message")

    if not username and not last_name and not first_name:
        raise HTTPException(status_code=400, detail="Укажите хотя бы логин или ФИО")

    # Преобразуем строку даты в объект date
    birth_date_obj = None
    if birth_date_str:
        try:
            birth_date_obj = datetime.strptime(birth_date_str, "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(status_code=400, detail="Неверный формат даты рождения (ожидается YYYY-MM-DD)")

    with SessionLocal() as db:
        user = None

        if username:
            # Поиск по логину (точное совпадение)
            user = db.scalar(
                select(User).where(User.username == username.strip())
            )
        else:
            # Поиск по ФИО (обязательны фамилия, имя и дата рождения)
            if not last_name or not first_name:
                raise HTTPException(status_code=400, detail="Укажите фамилию и имя")

            if not birth_date_obj:
                raise HTTPException(status_code=400, detail="Укажите дату рождения")

            # Сначала пробуем найти среди тренеров (User без birth_date)
            query = select(User).where(
                User.last_name == last_name.strip(),
                User.first_name == first_name.strip(),
                User.role == "coach"
            )

            if middle_name:
                query = query.where(User.middle_name == middle_name.strip())

            user = db.scalar(query)

            # Если не нашли тренера, ищем среди спортсменов (через таблицу AthleteVersion)
            if not user:
                version_query = select(AthleteVersion).where(
                    AthleteVersion.last_name == last_name.strip(),
                    AthleteVersion.first_name == first_name.strip(),
                    AthleteVersion.birth_date == birth_date_obj,
                    AthleteVersion.status == "approved"  # Только одобренные версии
                )

                if middle_name:
                    version_query = version_query.where(AthleteVersion.middle_name == middle_name.strip())

                athlete_version = db.scalar(version_query)

                if athlete_version:
                    # Нашли версию спортсмена — получаем athlete_id
                    athlete = db.scalar(
                        select(Athlete).where(Athlete.id == athlete_version.athlete_id)
                    )

                    if athlete:
                        # Ищем User спортсмена (athlete_id в таблице User)
                        user = db.scalar(
                            select(User).where(
                                User.role == "athlete",
                                User.athlete_id == athlete.id
                            )
                        )

        if not user:
            raise HTTPException(status_code=404, detail="Пользователь не найден")

        # Проверяем, есть ли уже активная заявка
        existing = db.scalar(
            select(PasswordResetRequest).where(
                PasswordResetRequest.user_id == user.id,
                PasswordResetRequest.status == "pending"
            )
        )
        if existing:
            raise HTTPException(status_code=400, detail="У этого пользователя уже есть активная заявка")

        # Создаём заявку
        reset_request = PasswordResetRequest(
            user_id=user.id,
            message=message or f"Заявка через публичную форму. Логин: {user.username}",
            status="pending"
        )
        db.add(reset_request)

        # Уведомляем всех админов
        admins = db.scalars(select(User).where(User.role == "admin", User.is_active == True)).all()
        for admin in admins:
            create_notification(
                db,
                admin.id,
                "request",
                "Новая заявка на сброс пароля",
                f"Пользователь {user.username} ({user.last_name} {user.first_name}) запросил восстановление пароля",
                "/password-reset-requests"
            )

        db.commit()
        db.refresh(reset_request)

        return {"status": "ok", "message": "Заявка отправлена администратору"}


@app.get("/api/v1/password-reset-requests", response_model=list[PasswordResetRequestResponse])
def list_password_reset_requests(current_user: User = Depends(get_current_user)):
    """Список заявок на восстановление (admin видит все, пользователи — только свои)."""
    with SessionLocal() as db:
        if current_user.role == "admin":
            requests = db.scalars(
                select(PasswordResetRequest).order_by(PasswordResetRequest.created_at.desc())
            ).all()
        else:
            requests = db.scalars(
                select(PasswordResetRequest)
                .where(PasswordResetRequest.user_id == current_user.id)
                .order_by(PasswordResetRequest.created_at.desc())
            ).all()
        return requests


@app.put("/api/v1/password-reset-requests/{request_id}", response_model=PasswordResetRequestResponse)
def review_password_reset_request(
    request_id: int,
    review: PasswordResetReview,
    current_user: User = Depends(get_current_user)
):
    """Рассмотреть заявку на восстановление пароля (только admin). Админ вводит новый пароль."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может рассматривать заявки")

    with SessionLocal() as db:
        request = db.get(PasswordResetRequest, request_id)
        if not request:
            raise HTTPException(status_code=404, detail="Заявка не найдена")

        if request.status != "pending":
            raise HTTPException(status_code=400, detail="Заявка уже рассмотрена")

        request.status = review.status
        request.reviewed_by_id = current_user.id
        request.reviewed_at = datetime.utcnow()

        # Сохраняем комментарий администратора (если есть)
        if review.admin_comment:
            request.admin_comment = review.admin_comment

        new_password = None
        user = db.get(User, request.user_id)

        # Пароль меняется ТОЛЬКО при одобрении заявки, используя пароль от админа
        if review.status == "approved":
            if not review.new_password or len(review.new_password) < 6:
                raise HTTPException(status_code=400, detail="Укажите новый пароль (не менее 6 символов)")

            if user:
                new_password = review.new_password
                user.password_hash = hash_password(new_password)
                user.plain_password = new_password

        # Уведомляем пользователя о решении
        if user:
            status_text = "одобрена" if review.status == "approved" else "отклонена"
            message = f"Ваша заявка на восстановление пароля была {status_text}"
            if review.status == "rejected" and review.admin_comment:
                message += f". Комментарий администратора: {review.admin_comment}"

            create_notification(
                db,
                user.id,
                "request",
                f"Заявка {status_text}",
                message,
                "/my-requests"
            )

            # Если восстанавливается пароль спортсмена, уведомляем его тренера
            if review.status == "approved" and user.role == "athlete" and new_password:
                # Находим Athlete по совпадению ФИО (нет прямой связи User.id <-> Athlete.id)
                athletes = db.scalars(
                    select(Athlete)
                    .options(selectinload(Athlete.versions))
                    .where(Athlete.is_archived == False)
                ).all()

                # Ищем спортсмена по ФИО из current_version
                matched_athlete = None
                for ath in athletes:
                    if ath.current_version_id:
                        current_version = next(
                            (v for v in ath.versions if v.id == ath.current_version_id),
                            None
                        )
                        if current_version and (
                            current_version.last_name == user.last_name and
                            current_version.first_name == user.first_name and
                            current_version.middle_name == user.middle_name
                        ):
                            matched_athlete = ath
                            break

                if matched_athlete:
                    coach = db.get(User, matched_athlete.created_by_id)
                    if coach and coach.role == "coach":
                        coach_message = (
                            f"Пароль спортсмена {user.last_name} {user.first_name} "
                            f"(логин: {user.username}) был восстановлен администратором. "
                            f"Новый пароль: {new_password}"
                        )
                        create_notification(
                            db,
                            coach.id,
                            "info",
                            "🔑 Пароль спортсмена восстановлен",
                            coach_message,
                            "/accounts"
                        )

        db.commit()
        db.refresh(request)

        # Явно загружаем все атрибуты перед выходом из сессии
        request_dict = {
            "id": request.id,
            "user_id": request.user_id,
            "status": request.status,
            "message": request.message,
            "admin_comment": request.admin_comment,
            "reviewed_by_id": request.reviewed_by_id,
            "reviewed_at": request.reviewed_at,
            "created_at": request.created_at,
        }

        if new_password:
            return {
                **request_dict,
                "new_password": new_password
            }
        return request_dict


@app.delete("/api/v1/password-reset-requests/{request_id}", status_code=204)
def delete_password_reset_request(
    request_id: int,
    current_user: User = Depends(get_current_user)
):
    """Удалить заявку на восстановление пароля (только админ, только завершённые)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может удалять заявки")

    with SessionLocal() as db:
        request = db.get(PasswordResetRequest, request_id)
        if not request:
            raise HTTPException(status_code=404, detail="Заявка не найдена")

        if request.status == "pending":
            raise HTTPException(status_code=400, detail="Нельзя удалить активную заявку")

        db.delete(request)
        db.commit()


# ==================== ПОИСК ====================

@app.get("/api/v1/search/athletes")
def search_athletes(q: str, current_user: User = Depends(get_current_user)):
    """Поиск спортсменов по имени или фамилии."""
    with SessionLocal() as db:
        query = select(Athlete).options(selectinload(Athlete.versions)).where(Athlete.is_archived.is_(False))
        athletes = db.scalars(query).all()

        result = []
        for athlete in athletes:
            current_version = next(
                (v for v in athlete.versions if v.id == athlete.current_version_id),
                None
            )
            if current_version:
                search = q.strip().lower()
                if (search in current_version.last_name.lower() or
                    search in current_version.first_name.lower() or
                    (current_version.middle_name and search in current_version.middle_name.lower())):
                    result.append({
                        "id": athlete.id,
                        "last_name": current_version.last_name,
                        "first_name": current_version.first_name,
                        "middle_name": current_version.middle_name,
                        "birth_date": current_version.birth_date.isoformat(),
                        "belt": current_version.belt,
                        "sport_rank": current_version.sport_rank,
                        "photo_path": current_version.photo_path,
                    })

        return result


@app.get("/api/v1/search/coaches")
def search_coaches(q: str, current_user: User = Depends(get_current_user)):
    """Поиск тренеров по имени или фамилии."""
    with SessionLocal() as db:
        search = q.strip().lower()
        coaches = db.scalars(
            select(User).where(
                User.role == "coach",
                User.is_active == True,
                (func.lower(User.last_name).contains(search)) |
                (func.lower(User.first_name).contains(search))
            )
        ).all()

        return [{
            "id": coach.id,
            "username": coach.username,
            "last_name": coach.last_name,
            "first_name": coach.first_name,
            "middle_name": coach.middle_name,
            "club_id": coach.club_id,
            "photo_path": coach.photo_path,
        } for coach in coaches]


# ==================== СПРАВОЧНИКИ ====================

@app.get("/api/v1/sport-ranks", response_model=list[SportRankResponse])
def list_sport_ranks():
    """Список всех спортивных разрядов."""
    with SessionLocal() as db:
        ranks = db.scalars(select(SportRank).order_by(SportRank.sort_order)).all()
        return ranks


@app.post("/api/v1/sport-ranks", response_model=SportRankResponse, status_code=201)
def create_sport_rank(rank: SportRankCreate, current_user: User = Depends(get_current_user)):
    """Создание разряда (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        new_rank = SportRank(**rank.model_dump())
        db.add(new_rank)
        db.commit()
        db.refresh(new_rank)
        return new_rank


@app.delete("/api/v1/sport-ranks/{rank_id}", status_code=204)
def delete_sport_rank(rank_id: int, current_user: User = Depends(get_current_user)):
    """Удаление разряда (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        rank = db.get(SportRank, rank_id)
        if not rank:
            raise HTTPException(status_code=404, detail="Разряд не найден")
        db.delete(rank)
        db.commit()


@app.get("/api/v1/belt-grades", response_model=list[BeltGradeResponse])
def list_belt_grades():
    """Список всех поясов."""
    with SessionLocal() as db:
        belts = db.scalars(select(BeltGrade).order_by(BeltGrade.sort_order)).all()
        return belts


@app.post("/api/v1/belt-grades", response_model=BeltGradeResponse, status_code=201)
def create_belt_grade(belt: BeltGradeCreate, current_user: User = Depends(get_current_user)):
    """Создание пояса (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        new_belt = BeltGrade(**belt.model_dump())
        db.add(new_belt)
        db.commit()
        db.refresh(new_belt)
        return new_belt


@app.delete("/api/v1/belt-grades/{belt_id}", status_code=204)
def delete_belt_grade(belt_id: int, current_user: User = Depends(get_current_user)):
    """Удаление пояса (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        belt = db.get(BeltGrade, belt_id)
        if not belt:
            raise HTTPException(status_code=404, detail="Пояс не найден")
        db.delete(belt)
        db.commit()


# ==================== ПЕРЕДАЧА СПОРТСМЕНОВ ====================

@app.post("/api/v1/athletes/{athlete_id}/transfer", response_model=AthleteCoachHistoryResponse, status_code=201)
def transfer_athlete(
    athlete_id: int,
    transfer: AthleteTransferRequest,
    current_user: User = Depends(get_current_user)
):
    """Передача спортсмена другому тренеру (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        athlete = db.get(Athlete, athlete_id)
        if not athlete:
            raise HTTPException(status_code=404, detail="Спортсмен не найден")

        new_coach = db.get(User, transfer.new_coach_id)
        if not new_coach or new_coach.role != "coach":
            raise HTTPException(status_code=400, detail="Новый тренер не найден или не является тренером")

        old_coach_id = athlete.created_by_id

        # Создаём запись истории
        history = AthleteCoachHistory(
            athlete_id=athlete_id,
            old_coach_id=old_coach_id,
            new_coach_id=transfer.new_coach_id,
            reason=transfer.reason,
            initiated_by_id=current_user.id
        )
        db.add(history)

        # Меняем тренера у спортсмена
        athlete.created_by_id = transfer.new_coach_id

        # Уведомляем обоих тренеров и спортсмена
        athlete_name = f"{athlete.versions[0].last_name} {athlete.versions[0].first_name}" if athlete.versions else "спортсмен"
        old_coach = db.get(User, old_coach_id)

        # Старому тренеру
        if old_coach:
            create_notification(
                db,
                old_coach_id,
                "transfer",
                "📤 Спортсмен передан другому тренеру",
                f"Спортсмен {athlete_name} передан тренеру {new_coach.last_name} {new_coach.first_name}",
                "/my-athletes"
            )

        # Новому тренеру
        create_notification(
            db,
            transfer.new_coach_id,
            "transfer",
            "📥 Новый спортсмен",
            f"К вам передан спортсмен {athlete_name}" + (f" (ранее занимался с тренером {old_coach.last_name} {old_coach.first_name})" if old_coach else ""),
            "/my-athletes"
        )

        # Самому спортсмену
        athlete_user = db.scalar(select(User).where(User.athlete_id == athlete_id))
        if athlete_user:
            create_notification(
                db,
                athlete_user.id,
                "transfer",
                "👨‍🏫 Смена тренера",
                f"Вас передали тренеру {new_coach.last_name} {new_coach.first_name}",
                "/profile"
            )

        db.commit()
        db.refresh(history)
        return history


@app.get("/api/v1/athletes/{athlete_id}/transfer-history", response_model=list[AthleteCoachHistoryResponse])
def get_athlete_transfer_history(athlete_id: int, current_user: User = Depends(get_current_user)):
    """История передач спортсмена."""
    if current_user.role not in ["admin", "coach"]:
        raise HTTPException(status_code=403, detail="Недостаточно прав")

    with SessionLocal() as db:
        history = db.scalars(
            select(AthleteCoachHistory)
            .where(AthleteCoachHistory.athlete_id == athlete_id)
            .order_by(AthleteCoachHistory.transferred_at.desc())
        ).all()
        return history


# ==================== АРХИВИРОВАНИЕ ====================

@app.post("/api/v1/deletion-requests", response_model=AthleteDeletionRequestResponse, status_code=201)
def create_deletion_request(
    request_data: AthleteDeletionRequestCreate,
    current_user: User = Depends(get_current_user)
):
    """Подать заявку на архивирование спортсмена (coach) или сразу заархивировать (admin)."""
    with SessionLocal() as db:
        athlete = db.get(Athlete, request_data.athlete_id)
        if not athlete:
            raise HTTPException(status_code=404, detail="Спортсмен не найден")

        # Для тренера — проверка на своего спортсмена
        if current_user.role == "coach" and athlete.created_by_id != current_user.id:
            raise HTTPException(status_code=403, detail="Вы можете архивировать только своих спортсменов")

        # Проверка на существующую заявку
        existing = db.scalar(
            select(AthleteDeletionRequest)
            .where(
                AthleteDeletionRequest.athlete_id == request_data.athlete_id,
                AthleteDeletionRequest.status == "pending"
            )
        )
        if existing:
            raise HTTPException(status_code=400, detail="Уже существует активная заявка на архивирование")

        # Создаём заявку
        deletion_request = AthleteDeletionRequest(
            athlete_id=request_data.athlete_id,
            requested_by_id=current_user.id,
            request_type="archive",
            reason=request_data.reason,
            status="pending"
        )
        db.add(deletion_request)
        db.flush()

        # Если админ — сразу одобряем
        if current_user.role == "admin":
            deletion_request.status = "approved"
            deletion_request.reviewed_by_id = current_user.id
            deletion_request.reviewed_at = datetime.utcnow()
            athlete.is_archived = True
        else:
            # Если тренер — уведомляем всех админов о новой заявке
            admins = db.scalars(select(User).where(User.role == "admin", User.is_active == True)).all()
            athlete_name = f"{athlete.versions[0].last_name} {athlete.versions[0].first_name}" if athlete.versions else "спортсмена"
            for admin in admins:
                create_notification(
                    db,
                    admin.id,
                    "request",
                    "Новая заявка на архивирование",
                    f"Тренер {current_user.last_name} {current_user.first_name} запросил архивирование спортсмена {athlete_name}",
                    "/deletion-requests"
                )

        db.commit()
        db.refresh(deletion_request)
        return deletion_request


@app.post("/api/v1/users/{user_id}/archive")
def archive_user(
    user_id: int,
    request_data: dict,
    current_user: User = Depends(get_current_user)
):
    """Архивировать пользователя (тренера) — только админ."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может архивировать пользователей")

    with SessionLocal() as db:
        user = db.get(User, user_id)
        if not user:
            raise HTTPException(status_code=404, detail="Пользователь не найден")

        # Архивируем пользователя
        user.is_active = False

        # Если это тренер, обнуляем тренера у всех его спортсменов через историю
        if user.role == "coach":
            # Находим всех спортсменов, у которых последний тренер — этот user_id
            # Для этого находим последние записи в athlete_coach_history для каждого спортсмена
            from sqlalchemy import and_

            # Находим всех спортсменов, которые были переданы этому тренеру
            coach_history_records = db.scalars(
                select(AthleteCoachHistory)
                .where(AthleteCoachHistory.new_coach_id == user_id)
                .order_by(AthleteCoachHistory.transferred_at.desc())
            ).all()

            # Для каждого спортсмена проверяем, что это последняя запись (текущий тренер)
            athlete_ids_to_update = set()
            for record in coach_history_records:
                # Проверяем, есть ли более поздняя передача этого спортсмена
                later_transfer = db.scalar(
                    select(AthleteCoachHistory)
                    .where(
                        and_(
                            AthleteCoachHistory.athlete_id == record.athlete_id,
                            AthleteCoachHistory.transferred_at > record.transferred_at
                        )
                    )
                )
                if not later_transfer:
                    athlete_ids_to_update.add(record.athlete_id)

            # Создаём записи о передаче "в никуда" (обнуление тренера)
            # Но так как в системе нет поля coach_id в Athlete, просто логируем это
            # В данной системе тренер определяется через последнюю запись в athlete_coach_history

        # Создаём запись в журнале аудита
        audit_log = AuditLog(
            user_id=current_user.id,
            action="archive_user",
            entity_type="user",
            entity_id=user_id,
            details=f"Причина: {request_data.get('reason', 'Не указана')}"
        )
        db.add(audit_log)

        db.commit()

        return {"success": True, "message": "Пользователь архивирован"}


@app.post("/api/v1/users/{user_id}/unarchive")
def unarchive_user(
    user_id: int,
    current_user: User = Depends(get_current_user)
):
    """Разархивировать пользователя (тренера) — только админ."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ может разархивировать пользователей")

    with SessionLocal() as db:
        user = db.get(User, user_id)
        if not user:
            raise HTTPException(status_code=404, detail="Пользователь не найден")

        # Разархивируем пользователя
        user.is_active = True

        # Создаём запись в журнале аудита
        audit_log = AuditLog(
            user_id=current_user.id,
            action="unarchive_user",
            entity_type="user",
            entity_id=user_id,
            details="Пользователь разархивирован"
        )
        db.add(audit_log)

        db.commit()

        return {"success": True, "message": "Пользователь разархивирован"}


@app.get("/api/v1/deletion-requests", response_model=list[AthleteDeletionRequestResponse])
def list_deletion_requests(current_user: User = Depends(get_current_user)):
    """Список заявок на архивирование (отфильтрован по скрытым элементам)."""
    with SessionLocal() as db:
        if current_user.role == "admin":
            requests = db.scalars(
                select(AthleteDeletionRequest)
                .where(AthleteDeletionRequest.hidden_for_admin == False)
                .order_by(AthleteDeletionRequest.created_at.desc())
            ).all()
        elif current_user.role == "coach":
            requests = db.scalars(
                select(AthleteDeletionRequest)
                .where(
                    AthleteDeletionRequest.requested_by_id == current_user.id,
                    AthleteDeletionRequest.hidden_for_coach == False
                )
                .order_by(AthleteDeletionRequest.created_at.desc())
            ).all()
        else:
            raise HTTPException(status_code=403, detail="Недостаточно прав")

        return requests


@app.put("/api/v1/deletion-requests/{request_id}", response_model=AthleteDeletionRequestResponse)
def review_deletion_request(
    request_id: int,
    review: DeletionRequestReview,
    current_user: User = Depends(get_current_user)
):
    """Одобрить/отклонить заявку на архивирование/разархивирование (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        request = db.get(AthleteDeletionRequest, request_id)
        if not request:
            raise HTTPException(status_code=404, detail="Заявка не найдена")

        if request.status != "pending":
            raise HTTPException(status_code=400, detail="Заявка уже рассмотрена")

        request.status = review.status
        request.admin_comment = review.admin_comment
        request.reviewed_by_id = current_user.id
        request.reviewed_at = datetime.utcnow()

        # Если одобрено — меняем статус архивирования
        athlete = db.get(Athlete, request.athlete_id)
        if review.status == "approved":
            if athlete:
                if request.request_type == "archive":
                    athlete.is_archived = True
                elif request.request_type == "unarchive":
                    athlete.is_archived = False

        # Уведомляем тренера о решении
        action = "архивирование" if request.request_type == "archive" else "разархивирование"
        status_text = "одобрено" if review.status == "approved" else "отклонено"
        message = f"Заявка на {action} спортсмена была {status_text}"
        if review.admin_comment:
            message += f". Комментарий администратора: {review.admin_comment}"

        create_notification(
            db,
            request.requested_by_id,
            "request",
            f"Заявка {status_text}",
            message,
            "/deletion-requests"
        )

        db.commit()
        db.refresh(request)
        return request


@app.delete("/api/v1/deletion-requests/{request_id}", status_code=204)
def delete_deletion_request(
    request_id: int,
    current_user: User = Depends(get_current_user)
):
    """Отозвать pending заявку (удалить полностью) или скрыть завершённую из истории."""
    with SessionLocal() as db:
        request = db.get(AthleteDeletionRequest, request_id)
        if not request:
            raise HTTPException(status_code=404, detail="Заявка не найдена")

        # Проверяем права: только создатель может отозвать свою pending заявку, админ может скрывать свои
        if current_user.role == "coach" and request.requested_by_id == current_user.id:
            # Тренер может полностью удалить только свою pending заявку
            if request.status == "pending":
                db.delete(request)
                db.commit()
                return
            else:
                # Для завершённых - скрывает из своей истории
                request.hidden_for_coach = True
        elif current_user.role == "admin":
            # Админ может скрывать из своей истории (не может удалять pending)
            if request.status == "pending":
                raise HTTPException(status_code=400, detail="Нельзя удалить активную заявку")
            request.hidden_for_admin = True
        else:
            raise HTTPException(status_code=403, detail="Нельзя удалить эту заявку")

        db.commit()


@app.post("/api/v1/athletes/{athlete_id}/unarchive", status_code=200)
def unarchive_athlete(
    athlete_id: int,
    reason: str = Form(None),
    current_user: User = Depends(get_current_user)
):
    """Разархивировать спортсмена (admin сразу, coach подаёт заявку)."""
    with SessionLocal() as db:
        athlete = db.get(Athlete, athlete_id)
        if not athlete:
            raise HTTPException(status_code=404, detail="Спортсмен не найден")

        if current_user.role == "admin":
            # Админ сразу разархивирует
            athlete.is_archived = False
            db.commit()
            return {"message": "Спортсмен разархивирован"}

        elif current_user.role == "coach":
            # Тренер может разархивировать только своего спортсмена
            if athlete.created_by_id != current_user.id:
                raise HTTPException(status_code=403, detail="Вы можете разархивировать только своих спортсменов")

            # Создаём заявку на разархивирование
            unarchive_request = AthleteDeletionRequest(
                athlete_id=athlete_id,
                requested_by_id=current_user.id,
                request_type="unarchive",
                reason=reason,
                status="pending"
            )
            db.add(unarchive_request)

            # Уведомляем всех админов
            admins = db.scalars(select(User).where(User.role == "admin", User.is_active == True)).all()
            athlete_name = f"{athlete.versions[0].last_name} {athlete.versions[0].first_name}" if athlete.versions else "спортсмена"
            for admin in admins:
                create_notification(
                    db,
                    admin.id,
                    "request",
                    "Новая заявка на разархивирование",
                    f"Тренер {current_user.last_name} {current_user.first_name} запросил разархивирование спортсмена {athlete_name}",
                    "/deletion-requests"
                )

            db.commit()
            return {"message": "Заявка на разархивирование отправлена администратору"}

        else:
            raise HTTPException(status_code=403, detail="Недостаточно прав")


@app.post("/api/v1/deletion-requests/unarchive-request", status_code=201)
def create_unarchive_request(
    request_data: AthleteDeletionRequestCreate,
    current_user: User = Depends(get_current_user)
):
    """Тренер подаёт заявку на разархивирование спортсмена."""
    if current_user.role != "coach":
        raise HTTPException(status_code=403, detail="Только тренер может подать заявку")

    with SessionLocal() as db:
        athlete = db.get(Athlete, request_data.athlete_id)
        if not athlete:
            raise HTTPException(status_code=404, detail="Спортсмен не найден")

        # Проверка: тренер может подавать заявку только на своего спортсмена
        if athlete.created_by_id != current_user.id:
            raise HTTPException(status_code=403, detail="Вы можете подавать заявки только на своих спортсменов")

        if not athlete.is_archived:
            raise HTTPException(status_code=400, detail="Спортсмен не архивирован")

        # Проверка на существующую заявку на разархивирование
        existing = db.scalar(
            select(AthleteDeletionRequest)
            .where(
                AthleteDeletionRequest.athlete_id == request_data.athlete_id,
                AthleteDeletionRequest.request_type == "unarchive",
                AthleteDeletionRequest.status == "pending"
            )
        )
        if existing:
            raise HTTPException(status_code=400, detail="Уже существует активная заявка на разархивирование")

        # Создаём заявку на разархивирование (используем ту же таблицу, но статус особый)
        unarchive_request = AthleteDeletionRequest(
            athlete_id=request_data.athlete_id,
            requested_by_id=current_user.id,
            request_type="unarchive",
            reason=request_data.reason or "Заявка на разархивирование",
            status="pending"
        )
        db.add(unarchive_request)
        db.commit()
        db.refresh(unarchive_request)

        return unarchive_request




# ==================== АККРЕДИТАЦИЯ ====================

@app.post("/api/v1/accreditation", response_model=AccreditationResponse, status_code=201)
def create_accreditation(
    accreditation: AccreditationCreate,
    current_user: User = Depends(get_current_user)
):
    """Выдать аккредитацию спортсмену (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        athlete = db.get(Athlete, accreditation.athlete_id)
        if not athlete:
            raise HTTPException(status_code=404, detail="Спортсмен не найден")

        # Проверка дублей: нельзя выдать новую активную аккредитацию, если уже есть активная
        if accreditation.status == "active":
            existing_active = db.scalar(
                select(AccreditationHistory)
                .where(
                    AccreditationHistory.athlete_id == accreditation.athlete_id,
                    AccreditationHistory.status == "active"
                )
            )
            if existing_active:
                raise HTTPException(
                    status_code=400,
                    detail="У спортсмена уже есть активная аккредитация. Сначала отзовите её или выдайте с другим статусом."
                )

        new_accreditation = AccreditationHistory(
            athlete_id=accreditation.athlete_id,
            status=accreditation.status,
            valid_from=accreditation.valid_from,
            valid_until=accreditation.valid_until,
            document_number=accreditation.document_number,
            comment=accreditation.comment,
            issued_by_id=current_user.id
        )
        db.add(new_accreditation)
        db.commit()
        db.refresh(new_accreditation)

        # Получаем имя спортсмена из текущей версии
        current_ver = db.get(AthleteVersion, athlete.current_version_id) if athlete.current_version_id else None
        if not current_ver:
            all_vers = db.scalars(select(AthleteVersion).where(AthleteVersion.athlete_id == athlete.id).order_by(AthleteVersion.id.desc())).all()
            current_ver = all_vers[0] if all_vers else None
        athlete_name = f"{current_ver.last_name} {current_ver.first_name}" if current_ver else "спортсмен"

        status_text_map = {"active": "выдана", "expired": "истекла", "revoked": "отозвана"}
        status_text = status_text_map.get(accreditation.status, "изменена")

        valid_from_str = accreditation.valid_from.strftime("%d.%m.%Y")
        valid_until_str = accreditation.valid_until.strftime("%d.%m.%Y") if accreditation.valid_until else "бессрочно"
        dates_str = f"с {valid_from_str} по {valid_until_str}" if accreditation.valid_until else f"с {valid_from_str} (бессрочно)"

        # Уведомляем тренера
        if athlete.created_by_id:
            create_notification(
                db,
                athlete.created_by_id,
                "accreditation",
                f"Аккредитация {status_text}",
                f"Спортсмен {athlete_name}: аккредитация {status_text}. Действительна {dates_str}.",
                f"/athlete/{athlete.id}"
            )

        # Уведомляем спортсмена
        athlete_user = db.scalar(select(User).where(User.athlete_id == athlete.id))
        if athlete_user:
            create_notification(
                db,
                athlete_user.id,
                "accreditation",
                f"Вам {status_text} аккредитация",
                f"Аккредитация {status_text}. Действительна {dates_str}.",
                "/my-profile"
            )

        return new_accreditation


class AccreditationUpdate(BaseModel):
    valid_until: date | None = None
    status: str | None = None


@app.put("/api/v1/accreditation/{accreditation_id}", response_model=AccreditationResponse)
def update_accreditation(
    accreditation_id: int,
    data: AccreditationUpdate,
    current_user: User = Depends(get_current_user)
):
    """Продлить (valid_until) или отозвать (status) аккредитацию. Только admin."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        acc = db.get(AccreditationHistory, accreditation_id)
        if not acc:
            raise HTTPException(status_code=404, detail="Аккредитация не найдена")

        athlete = db.get(Athlete, acc.athlete_id)
        current_ver = db.get(AthleteVersion, athlete.current_version_id) if athlete and athlete.current_version_id else None
        athlete_name = f"{current_ver.last_name} {current_ver.first_name}" if current_ver else "спортсмен"

        if data.valid_until is not None:
            acc.valid_until = data.valid_until
        if data.status is not None:
            if data.status not in ("active", "revoked"):
                raise HTTPException(status_code=400, detail="Недопустимый статус")
            acc.status = data.status
        db.commit()
        db.refresh(acc)

        # Уведомления
        valid_until_str = acc.valid_until.strftime("%d.%m.%Y") if acc.valid_until else "бессрочно"
        dates_str = f"с {acc.valid_from.strftime('%d.%m.%Y')} по {valid_until_str}"

        if data.valid_until is not None and data.status is None:
            # Продление
            if athlete and athlete.created_by_id:
                create_notification(db, athlete.created_by_id, "accreditation",
                    "Аккредитация продлена",
                    f"Спортсмен {athlete_name}: аккредитация продлена. Действительна {dates_str}.",
                    f"/athlete/{athlete.id}")
            athlete_user = db.scalar(select(User).where(User.athlete_id == acc.athlete_id))
            if athlete_user:
                create_notification(db, athlete_user.id, "accreditation",
                    "Ваша аккредитация продлена",
                    f"Аккредитация продлена. Действительна {dates_str}.", "/my-profile")
        elif data.status == "revoked":
            if athlete and athlete.created_by_id:
                create_notification(db, athlete.created_by_id, "accreditation",
                    "Аккредитация отозвана",
                    f"Спортсмен {athlete_name}: аккредитация отозвана администратором.",
                    f"/athlete/{athlete.id}")
            athlete_user = db.scalar(select(User).where(User.athlete_id == acc.athlete_id))
            if athlete_user:
                create_notification(db, athlete_user.id, "accreditation",
                    "Ваша аккредитация отозвана",
                    "Аккредитация отозвана администратором.", "/my-profile")

        return acc


@app.get("/api/v1/accreditation/{athlete_id}", response_model=list[AccreditationResponse])
def get_athlete_accreditation(athlete_id: int, current_user: User = Depends(get_current_user)):
    """История аккредитации спортсмена. Автоматически помечает истёкшие как expired."""
    with SessionLocal() as db:
        accreditations = db.scalars(
            select(AccreditationHistory)
            .where(AccreditationHistory.athlete_id == athlete_id)
            .order_by(AccreditationHistory.issued_at.desc())
        ).all()
        # Авто-обновление статуса: если valid_until < сегодня и статус active → expired
        today = date.today()
        changed = False
        for acc in accreditations:
            if acc.status == "active" and acc.valid_until and acc.valid_until < today:
                acc.status = "expired"
                changed = True
        if changed:
            db.commit()
        return accreditations


@app.get("/api/v1/accreditation", response_model=list[AccreditationResponse])
def list_all_accreditations(current_user: User = Depends(get_current_user)):
    """Список всех аккредитаций (только admin). Автоматически помечает истёкшие как expired."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")

    with SessionLocal() as db:
        accreditations = db.scalars(
            select(AccreditationHistory).order_by(AccreditationHistory.issued_at.desc())
        ).all()
        today = date.today()
        changed = False
        for acc in accreditations:
            if acc.status == "active" and acc.valid_until and acc.valid_until < today:
                acc.status = "expired"
                changed = True
        if changed:
            db.commit()
        return accreditations


# ==================== ЖУРНАЛ ДЕЙСТВИЙ ====================

@app.get("/api/v1/audit-logs", response_model=list[AuditLogResponse])
def get_audit_logs(
    limit: int = 100,
    offset: int = 0,
    current_user: User = Depends(get_current_user)
):
    """Журнал действий (только admin)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Только админ")
    
    with SessionLocal() as db:
        logs = db.scalars(
            select(AuditLog)
            .order_by(AuditLog.created_at.desc())
            .limit(limit)
            .offset(offset)
        ).all()
        return logs


# ==================== УВЕДОМЛЕНИЯ ====================

@app.get("/api/v1/notifications", response_model=list[NotificationResponse])
def get_notifications(current_user: User = Depends(get_current_user)):
    """Уведомления текущего пользователя."""
    with SessionLocal() as db:
        notifications = db.scalars(
            select(Notification)
            .where(Notification.user_id == current_user.id)
            .order_by(Notification.created_at.desc())
            .limit(50)
        ).all()
        return notifications


@app.put("/api/v1/notifications/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(notification_id: int, current_user: User = Depends(get_current_user)):
    """Отметить уведомление как прочитанное."""
    with SessionLocal() as db:
        notification = db.get(Notification, notification_id)
        if not notification:
            raise HTTPException(status_code=404, detail="Уведомление не найдено")
        
        if notification.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Недостаточно прав")
        
        notification.is_read = True
        db.commit()
        db.refresh(notification)
        return notification


@app.delete("/api/v1/notifications/{notification_id}", status_code=204)
def delete_notification(notification_id: int, current_user: User = Depends(get_current_user)):
    """Удалить уведомление."""
    with SessionLocal() as db:
        notification = db.get(Notification, notification_id)
        if not notification:
            raise HTTPException(status_code=404, detail="Уведомление не найдено")
        
        if notification.user_id != current_user.id and current_user.role != "admin":
            raise HTTPException(status_code=403, detail="Недостаточно прав")
        
        db.delete(notification)
        db.commit()


# Заполнение справочников начальными данными
def seed_references():
    """Добавить начальные данные в справочники поясов и разрядов."""
    with SessionLocal() as db:
        # Проверка, заполнены ли уже справочники
        existing_belts = db.scalar(select(func.count()).select_from(BeltGrade))
        if existing_belts > 0:
            return  # Уже заполнено
        
        # Пояса WT
        belts = [
            {"name": "Белый", "color": "#FFFFFF", "sort_order": 1},
            {"name": "Жёлтый", "color": "#FFD700", "sort_order": 2},
            {"name": "Зелёный", "color": "#32CD32", "sort_order": 3},
            {"name": "Синий", "color": "#1E90FF", "sort_order": 4},
            {"name": "Красный", "color": "#DC143C", "sort_order": 5},
            {"name": "Чёрный (1 дан)", "color": "#000000", "sort_order": 6},
            {"name": "Чёрный (2 дан)", "color": "#000000", "sort_order": 7},
            {"name": "Чёрный (3 дан)", "color": "#000000", "sort_order": 8},
        ]
        
        for belt_data in belts:
            db.add(BeltGrade(**belt_data))
        
        # Спортивные разряды
        ranks = [
            {"name": "Без разряда", "sort_order": 1},
            {"name": "3 юношеский", "sort_order": 2},
            {"name": "2 юношеский", "sort_order": 3},
            {"name": "1 юношеский", "sort_order": 4},
            {"name": "3 спортивный", "sort_order": 5},
            {"name": "2 спортивный", "sort_order": 6},
            {"name": "1 спортивный", "sort_order": 7},
            {"name": "КМС", "sort_order": 8},
            {"name": "МС", "sort_order": 9},
            {"name": "МСМК", "sort_order": 10},
        ]
        
        for rank_data in ranks:
            db.add(SportRank(**rank_data))
        
        db.commit()


# Вызов при старте приложения
@app.on_event("startup")
async def startup_event():
    seed_references()
