# Backend — правила работы

## Структура файлов

- **main.py** — ВСЕ эндпоинты API (~3000+ строк)
- **models.py** — 15 SQLAlchemy-моделей
- **schemas.py** — Pydantic-схемы
- **auth.py** — JWT, хеширование паролей
- **database.py** — настройки БД, get_db
- **export.py** — Excel экспорт

## Ключевые эндпоинты

| Метод | URL | Кто | Что |
|-------|-----|-----|-----|
| POST | /api/v1/auth/login | все | Вход |
| GET | /api/v1/athletes | все | Список |
| POST | /api/v1/athletes | coach/admin | Создать (pending) |
| PUT | /api/v1/athletes/{id} | coach(свои)/admin | Изменить (pending) |
| PUT | /api/v1/moderation/{version_id} | admin | Одобрить/отклонить |
| DELETE | /api/v1/athlete-versions/{id}/history | admin | Удалить rejected |

## Безопасность

- Пароли — **только** Argon2id
- `plain_password` — разрешён для восстановления паролей (согласовано)
- JWT-токены 7 дней
- Проверка прав на каждом эндпоинте

## База данных

- **Не удалять данные** — только мягкие удаления (hidden_for_* флаги)
- **Сброс БД** — только по прямому разрешению
- Alembic миграции — через `alembic upgrade head`

## Дизайн

- Светлая тема
- Тёмные цвета — только в модалках
