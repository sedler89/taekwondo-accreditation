# Deployment — инструкции

## Подготовка

1. Установить Python 3.11+
2. Установить Node.js 18+
3. Установить Docker Desktop
4. Настроить `.env` в `backend/`

## Настройка .env

```env
DATABASE_URL=postgresql://user:password@db:5432/taekwondo_accreditation
SECRET_KEY=<random-32-chars>
RESTORE_SECRET=<random-secret>
```

## Dev-режим

```powershell
# База
docker compose up -d db

# Backend
cd backend
.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload

# Frontend
cd frontend
npm run dev
```

## Prod-режим

1. Собрать frontend: `npm run build`
2. Настроить Nginx:
   - `/api` → proxy к backend:8000
   - `/` → статика frontend
3. HTTPS через Let's Encrypt
4. Backend через Gunicorn + Uvicorn workers

## Миграции

```powershell
# Проверка
alembic current

# Применение
alembic upgrade head

# Создание новой миграции
alembic revision -m "message"
```

## Резервное копирование

```powershell
# Экспорт JSON
curl http://localhost:8000/api/v1/backup -o backup.json

# Импорт (без авторизации)
curl -X POST http://localhost:8000/api/v1/restore \
  -F "data=@backup.json" \
  -F "secret=<RESTORE_SECRET>"
```
