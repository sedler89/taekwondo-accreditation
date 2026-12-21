from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


class ClubCreate(BaseModel):
    name: str
    description: str | None = None


class ClubUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


class ClubResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    photo_path: str | None = None
    created_at: datetime


class CoachRequestCreate(BaseModel):
    club_id: int
    message: str | None = None


class CoachRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    club_id: int
    status: str
    message: str | None
    admin_comment: str | None
    reviewed_by_id: int | None
    reviewed_at: datetime | None
    created_at: datetime


class CoachRequestReview(BaseModel):
    status: str
    admin_comment: str | None = None


# Password reset requests
class PasswordResetRequestCreate(BaseModel):
    message: str | None = None


class PasswordResetRequestResponse(BaseModel):
    id: int
    user_id: int
    status: str
    message: str | None
    admin_comment: str | None
    reviewed_by_id: int | None
    reviewed_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PasswordResetReview(BaseModel):
    status: str  # approved или rejected
    new_password: str | None = None  # Новый пароль при одобрении
    admin_comment: str | None = None  # Комментарий администратора (при отклонении)


class PasswordChangeRequest(BaseModel):
    old_password: str
    new_password: str


class UserLogin(BaseModel):
    username: str
    password: str


class UserCreate(BaseModel):
    username: str
    password: str
    role: str
    last_name: str
    first_name: str
    middle_name: str | None = None
    athlete_id: int | None = None


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: str
    last_name: str
    first_name: str
    middle_name: str | None
    photo_path: str | None
    birth_date: date | None = None
    gender: str | None = None
    belt: str | None = None
    sport_rank: str | None = None
    description: str | None = None
    is_active: bool
    club_id: int | None
    athlete_id: int | None
    created_at: datetime
    updated_at: datetime


class UserWithPassword(UserResponse):
    """Для админа и тренера - включает открытый пароль"""
    plain_password: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


class AthleteCreate(BaseModel):
    last_name: str
    first_name: str
    middle_name: str | None = None

    birth_date: date
    gender: str

    sport_rank: str | None = None
    belt: str


class AthleteVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    athlete_id: int
    version_number: int
    status: str
    last_name: str
    first_name: str
    middle_name: str | None
    birth_date: date
    gender: str
    sport_rank: str | None
    belt: str
    photo_path: str
    moderation_comment: str | None
    moderated_by_id: int | None
    moderated_at: datetime | None
    created_at: datetime


class AthleteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    current_version_id: int | None
    created_at: datetime
    updated_at: datetime
    is_archived: bool = False
    created_by_id: int | None = None
    coach_name: str | None = None

    # Поля из текущей версии (заполняются вручную)
    last_name: str | None = None
    first_name: str | None = None
    middle_name: str | None = None
    birth_date: date | None = None
    gender: str | None = None
    sport_rank: str | None = None
    belt: str | None = None
    photo_path: str | None = None


class ModerationDecision(BaseModel):
    status: str  # approved или rejected
    comment: str | None = None

class CompetitionCreate(BaseModel):
    tournament_name: str
    year: int
    placement: str | None = None
    weight_category: str | None = None


class CompetitionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tournament_name: str
    year: int
    placement: str | None
    weight_category: str | None


# Справочники
class SportRankCreate(BaseModel):
    name: str
    sort_order: int


class SportRankResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    sort_order: int


class BeltGradeCreate(BaseModel):
    name: str
    color: str | None = None
    sort_order: int


class BeltGradeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    color: str | None
    sort_order: int


# Передача спортсменов
class AthleteTransferRequest(BaseModel):
    new_coach_id: int
    reason: str | None = None


class AthleteCoachHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    athlete_id: int
    old_coach_id: int | None
    new_coach_id: int
    reason: str | None
    initiated_by_id: int
    transferred_at: datetime


# Запросы на архивирование
class AthleteDeletionRequestCreate(BaseModel):
    athlete_id: int
    reason: str | None = None


class AthleteDeletionRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    athlete_id: int
    requested_by_id: int
    request_type: str
    reason: str | None
    status: str
    admin_comment: str | None
    reviewed_by_id: int | None
    reviewed_at: datetime | None
    created_at: datetime


class DeletionRequestReview(BaseModel):
    status: str  # approved или rejected
    admin_comment: str | None = None


# Аккредитация
class AccreditationCreate(BaseModel):
    athlete_id: int
    status: str
    valid_from: date
    valid_until: date | None = None
    document_number: str | None = None
    comment: str | None = None


class AccreditationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    athlete_id: int
    status: str
    valid_from: date
    valid_until: date | None
    document_number: str | None
    comment: str | None
    issued_by_id: int
    issued_at: datetime


class AccreditationEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    accreditation_id: int
    action_type: str
    action_date: date
    valid_from: date
    valid_until: date | None
    document_number: str | None
    comment: str | None
    created_at: datetime


# Журнал действий
class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int | None
    action: str
    entity_type: str | None
    entity_id: int | None
    details: str | None
    ip_address: str | None
    created_at: datetime


# Уведомления
class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    type: str
    title: str
    message: str | None
    link: str | None
    is_read: bool
    created_at: datetime
    read_at: datetime | None