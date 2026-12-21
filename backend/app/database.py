from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Settings(BaseSettings):
    DATABASE_URL: str
    APP_ENV: str = "development"
    RESTORE_SECRET: str = "change_me_restore_secret"
    SECRET_KEY: str | None = None

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8",
    )


settings = Settings()

engine = create_engine(
    settings.DATABASE_URL,
    pool_size=20,          # 20 постоянных соединений в пуле
    max_overflow=10,       # +10 временных соединений в пиковые моменты
    pool_pre_ping=True,    # проверяем соединение перед использованием
    pool_recycle=3600      # переинициализируем соединения каждый час
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()