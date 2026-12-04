# PROJECT_STATUS.md — Фактическое состояние проекта

**Дата последнего обновления:** 2026-12-02

---

## Общее состояние

~100% MVP реализован. Идёт комплексное тестирование + доработка UX.

---

## Запуск

```powershell
# 1. БД
docker compose up -d db

# 2. Backend (E:\tkd\taekwondo_accreditation_starter\backend)
.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload

# 3. Frontend (E:\tkd\taekwondo_accreditation_starter\frontend)
npm run dev
```

- API: http://localhost:8000 | Docs: http://localhost:8000/docs | UI: http://localhost:5173
- **Тестовые аккаунты:** admin/admin123, coach1/coach123, athlete1/athlete123

---

## Платформы

| Платформа | Команда | Статус |
|---|---|---|
| Web | `npm run dev` | ✅ |
| Windows EXE | `npm run electron:build` | ✅ |
| Android APK | `build_apk_release.bat` | ✅ |

---

## Структура файлов (что где)

### Backend (`backend/app/`)

| Файл | Содержимое |
|---|---|
| `main.py` | ВСЕ ~3000+ строк API. Единственный файл с эндпоинтами. |
| `models.py` | 15 SQLAlchemy-моделей |
| `schemas.py` | Pydantic-схемы запросов/ответов |
| `database.py` | Settings (DATABASE_URL, RESTORE_SECRET), engine, get_db |
| `auth.py` | hash_password, verify_password, create_access_token |
| `export.py` | Excel экспорт спортсменов |

### Frontend (`frontend/src/`)

| Файл | Что делает |
|---|---|
| `api.ts` | getBaseUrl, authHeaders, apiGet/apiSend/apiUpload, fileUrl |
| `style.css` | Единый светлый стиль. Классы: .competition-card, .form-grid, .add-button, .edit-button, .delete-button, .secondary-button, .search-box, .empty-state |
| `App.tsx` | Маршруты приложения |
| `Dashboard.tsx` | Главная: список спортсменов, форма создания/редактирования, история выступлений с чипами |
| `CropPhoto.tsx` | Кроппер фото (800×800 JPEG); `allowZoomOut` для логотипов клубов |
| `contexts/AuthContext.tsx` | useAuth() — user, logout |
| `contexts/NotificationContext.tsx` | useNotifications() — unreadNotifications |
| `contexts/ToastContext.tsx` | useToast() — `showToast(message)` — ОДИН аргумент! |

### Компоненты (`frontend/src/components/`)

| Компонент | Назначение |
|---|---|
| `TopBar.tsx` | Верхняя панель; гамбургер-меню для спортсмена |
| `Paginated.tsx` | Универсальная пагинация + поиск в модалке (тёмная тема в модалке — не менять) |
| `Accreditation.tsx` | Вся вкладка аккредитации (живая форма выдачи + история с поиском/пагинацией) |
| `AthleteProfile.tsx` | Карточка спортсмена (для себя) + блок аккредитации |
| `PublicAthleteProfile.tsx` | Карточка спортсмена (из поиска/публичная) + блок аккредитации |
| `Moderation.tsx` | Список модерации + история (кликабельна → view-only) |
| `ModerationCompare.tsx` | Сравнение версий; view-only по URL `/moderation/{id}/view` |
| `Notifications.tsx` | Центр уведомлений; «Перейти» — button onClick (не <a>) |
| `Settings.tsx` | Настройки: резервное копирование + ссылка на /restore |
| `Restore.tsx` | Страница /restore (без авторизации), загрузка .json + секрет |
| `Accounts.tsx` | Учётные записи с паролями + поиск + пагинация |
| `ClubDetail.tsx` | Страница клуба: большое лого без кропа, описание textarea |
| `Clubs.tsx` | Список клубов (только название, без описания) |
| `MyRequests.tsx` | Мои заявки: отзыв pending, без заголовка «Восстановление пароля» |
| `DeletionRequests.tsx` | Архив/разархивирование спортсменов |
| `Search.tsx` | Поиск (спортсмены + тренеры) |
| `PublicCoachProfile.tsx` | Профиль тренера из поиска: счётчик спортсменов + список |
| `AuditLogs.tsx` | Журнал действий (только admin) |
| `References.tsx` | Справочники поясов и разрядов |
| `AthleteTransfer.tsx` | Передача спортсменов (admin) |
| `PasswordResetRequests.tsx` | Заявки на восстановление пароля |

---

## База данных

**Alembic head:** `2dd215c0efb5` (athletes.created_by_id сделан nullable)

### Таблицы (15 активных)

`users`, `clubs`, `coach_requests`, `athletes`, `athlete_versions`, `competition_results`, `password_reset_requests`, `sport_ranks`, `belt_grades`, `athlete_coach_history`, `athlete_deletion_requests`, `accreditation_history`, `audit_logs`, `notifications`

**Ключевые поля, которые менялись:**
- `Athlete.created_by_id` — NULLABLE (миграция 2dd215c0efb5); при удалении тренера = NULL, спортсмены остаются
- `AthleteDeletionRequest.hidden_for_coach` / `hidden_for_admin` — мягкое удаление из истории
- `AthleteDeletionRequest.request_type` — `archive` или `unarchive`

### Отсутствующие таблицы (не критично для MVP)
`coach_profiles`, `athlete_photos`, `athlete_achievements`, `moderation_events`

---

## API — ключевые эндпоинты

| Метод | URL | Кто | Что |
|---|---|---|---|
| POST | /api/v1/auth/login | все | Вход |
| GET | /api/v1/athletes | все | Список (не архивированные) |
| POST | /api/v1/athletes | coach/admin | Создать (pending на модерацию) |
| PUT | /api/v1/athletes/{id} | coach(только свои)/admin | Изменить (pending на модерацию) |
| DELETE | /api/v1/athletes/{id} | admin | Удалить (raw SQL, все FK) |
| DELETE | /api/v1/users/{id} | admin | Удалить тренера (raw SQL, спортсмены остаются) |
| GET | /api/v1/moderation/pending | admin | Очередь модерации |
| PUT | /api/v1/moderation/{version_id} | admin | Одобрить/отклонить |
| DELETE | /api/v1/athlete-versions/{id}/history | admin | Удалить rejected версию из истории |
| POST | /api/v1/accreditation | admin | Выдать (запрет дублей active) |
| PUT | /api/v1/accreditation/{id} | admin | Продлить/отозвать (AccreditationUpdate) |
| GET | /api/v1/accreditation/{athlete_id} | все | История; авто active→expired |
| GET | /api/v1/accreditation | admin | Все аккредитации; авто active→expired |
| GET | /api/v1/backup | admin | Скачать JSON-бэкап |
| POST | /api/v1/restore | без авторизации | Восстановить из JSON + RESTORE_SECRET |
| GET | /api/v1/clubs/{id}/members | все | Только активные тренеры + не архивированные спортсмены |

---

## Дизайн-правила (ВАЖНО — пользователь жёстко требует)

1. **Светлая тема** во всех вкладках приложения. Поля ввода белые (.form-grid input). Кнопки: .add-button зелёный, .edit-button светло-зелёный, .delete-button красный, .secondary-button серый.
2. **Тёмные стили** (`#0F172A`, `#1E293B`, `#334155`) — ТОЛЬКО в Restore.tsx и модальных окнах Paginated. Нигде больше.
3. Статусы аккредитации/заявок: active → зелёный (#23784d/#e8f1e9), expired → оранжевый (#b55a00/#fdf3e8), revoked/rejected → красный (#a82032/#fae9eb).
4. `showToast(message)` — один аргумент, второго нет.
5. Текст на тёмном фоне — белый. На светлом — чёрный.

---

## Что работает ✅

- Авторизация и роли (admin, coach, athlete)
- Лендинг (/)
- Клубы: создание, редактирование, лого без кропа, список участников (только активные)
- Спортсмены: CRUD, кроппинг фото, история выступлений с чипами + пагинация + поиск
- Версии карточек и модерация (draft→pending→approved/rejected), нумерация от текущей версии
- История модерации кликабельна (view-only режим)
- Тренер редактирует только СВОИХ спортсменов (backend + frontend)
- Передача спортсменов между тренерами
- Архивирование/разархивирование с заявками
- Аккредитация: живая форма (3 режима), авто-истечение, продление/отзыв, уведомления тренеру+спортсмену
- Блок аккредитации на карточках спортсменов
- Восстановление пароля (заявки)
- Резервное копирование (GET бэкап + POST восстановление)
- Уведомления (правильные ссылки, кнопка Перейти)
- Журнал действий (audit log)
- Экспорт Excel
- Удаление тренера без потери спортсменов (created_by_id → NULL)
- Гамбургер-меню у спортсмена
- Поиск (спортсмены + тренеры, счётчик спортсменов тренера)

---

## Что НЕ сделано ❌

- WebSocket-синхронизация (структура готова, не настроена)
- athlete_photos, coach_profiles, athlete_achievements, moderation_events
- Автоматический бэкап по расписанию (пользователь спрашивал)
- Деплой: Nginx, HTTPS, домен — следующий этап после тестирования

---

## Известные TS-ошибки (старые, не мои)

`npx tsc --noEmit` всегда exit 1 из-за старых ошибок в Dashboard.tsx, MyRequests.tsx, Search.tsx, AdminUsers.tsx и др. При проверке своих изменений использовать `Select-String "ИмяМоегоФайла"` в выводе tsc.
