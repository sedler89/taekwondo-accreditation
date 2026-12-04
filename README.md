# Система аккредитации спортсменов Taekwondo WT

Полнофункциональная система учёта спортсменов, клубов и результатов выступлений с версионированием карточек и модерацией изменений.

---

## 📦 Что входит в поставку

- **Backend (FastAPI + PostgreSQL)** — API-сервер с авторизацией, версионированием карточек, модерацией и экспортом в Excel
- **Web-интерфейс** — React-приложение для работы через браузер
- **Android APK** — мобильное приложение (4 МБ)
- **Windows .exe** — десктопное приложение (установщик 138 МБ)

---

## 🚀 Быстрый старт (локальная разработка)

### 1. Backend

```bash
cd backend

# Создать виртуальное окружение
python -m venv .venv
.venv\Scripts\activate  # Windows
source .venv/bin/activate  # Linux/Mac

# Установить зависимости
pip install -r requirements.txt

# Создать базу данных PostgreSQL
createdb taekwondo_accreditation

# Настроить переменные окружения
copy .env.example .env
# Отредактировать .env: указать DATABASE_URL и SECRET_KEY

# Применить миграции
alembic upgrade head

# Запустить сервер
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Сервер будет доступен по адресу: `http://localhost:8000`

**Первый пользователь (создаётся автоматически при старте):**
- Логин: `admin`
- Пароль: `admin123`
- Роль: администратор

### 2. Web-интерфейс

```bash
cd frontend

# Установить зависимости
npm install

# Запустить dev-сервер
npm run dev

# Или собрать для production
npm run build
```

Откройте `http://localhost:5173` в браузере.

---

## 🐳 Деплой на сервере (Docker)

### Вариант 1: Docker Compose (рекомендуется)

```bash
cd backend

# Создать .env с настройками продакшена
cat > .env << EOF
DATABASE_URL=postgresql://tkd_user:STRONG_PASSWORD@db:5432/taekwondo_accreditation
SECRET_KEY=$(openssl rand -hex 32)
DB_PASSWORD=STRONG_PASSWORD
EOF

# Запустить всё (PostgreSQL + backend)
docker-compose up -d

# Применить миграции
docker-compose exec backend alembic upgrade head

# Проверить логи
docker-compose logs -f backend
```

Backend будет доступен на порту 8000.

### Вариант 2: Только backend (PostgreSQL уже есть)

```bash
cd backend

# Собрать образ
docker build -t tkd-backend .

# Запустить
docker run -d \
  --name tkd-backend \
  -p 8000:8000 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/dbname" \
  -e SECRET_KEY="your-secret-key" \
  -v $(pwd)/uploads:/app/uploads \
  tkd-backend

# Применить миграции
docker exec tkd-backend alembic upgrade head
```

---

## 📱 Установка клиентских приложений

### Android

1. Скачайте `app-debug.apk` (находится в `frontend/android/app/build/outputs/apk/debug/`)
2. Перенесите на телефон
3. Разрешите установку из неизвестных источников (Настройки → Безопасность)
4. Установите APK
5. При первом запуске укажите адрес сервера (например, `http://192.168.1.100:8000`)

### Windows

1. Запустите `Аккредитация WT Setup 0.1.0.exe` (находится в `frontend/dist-electron/`)
2. Следуйте инструкциям установщика
3. При первом запуске укажите адрес сервера через меню "Настройки"

### Web (браузер)

Откройте `http://your-server-ip:8000` и используйте встроенный frontend (если настроили раздачу статики) или разверните frontend отдельно через nginx.

---

## 🔐 Роли пользователей

- **admin** — полный доступ: управление клубами, модерация карточек, просмотр всех данных
- **coach** — создание и редактирование спортсменов своего клуба, подача заявок на присоединение к клубу
- **athlete** — просмотр собственной карточки

---

## 📊 Основные функции

### Для администратора
- Создание клубов
- Одобрение/отклонение заявок тренеров
- Модерация изменений карточек спортсменов
- Выгрузка реестра в Excel

### Для тренера
- Создание карточек спортсменов
- Редактирование карточек (с отправкой на модерацию)
- Добавление результатов соревнований
- Подача заявки на присоединение к клубу

### Для всех
- Поиск спортсменов
- Просмотр карточек и истории выступлений
- Просмотр истории версий карточки

---

## 🔧 Конфигурация

### Переменные окружения backend (.env)

```bash
# База данных
DATABASE_URL=postgresql://user:password@host:port/database

# Секретный ключ для JWT (сгенерируйте случайный)
SECRET_KEY=your-secret-key-min-32-characters

# CORS (опционально, для раздельного размещения frontend)
CORS_ORIGINS=http://localhost:5173,https://yourdomain.com
```

### Настройки клиентских приложений

При первом запуске Android/Windows-приложения откройте меню "Настройки" и укажите:
- **Адрес сервера**: `http://your-server-ip:8000`

Приложение сохранит настройку и будет использовать её для всех запросов.

---

## 📁 Структура проекта

```
taekwondo_accreditation_starter/
├── backend/
│   ├── app/
│   │   ├── main.py          # Основное API
│   │   ├── models.py        # Модели БД
│   │   ├── schemas.py       # Pydantic-схемы
│   │   ├── auth.py          # Авторизация (JWT)
│   │   ├── export.py        # Экспорт в Excel
│   │   └── database.py      # Подключение к БД
│   ├── alembic/             # Миграции
│   ├── uploads/             # Загруженные фото
│   ├── Dockerfile
│   ├── docker-compose.yml
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── Dashboard.tsx    # Главный экран
│   │   ├── components/      # Компоненты (Moderation, Clubs, Settings)
│   │   ├── contexts/        # AuthContext
│   │   ├── api.ts           # Единый API-слой
│   │   └── App.tsx
│   ├── android/             # Android-проект (Capacitor)
│   ├── dist/                # Web-сборка
│   ├── dist-electron/       # Windows .exe
│   ├── electron.cjs         # Electron main process
│   └── capacitor.config.ts
└── README.md
```

---

## 🗄️ База данных

### Таблицы

- `users` — пользователи (admin/coach/athlete)
- `clubs` — клубы
- `coach_requests` — заявки тренеров на присоединение к клубам
- `athletes` — спортсмены (ссылка на текущую версию)
- `athlete_versions` — версии карточек (версионирование + модерация)
- `competition_results` — результаты выступлений (привязаны к версиям)

### Миграции

Все миграции в `backend/alembic/versions/`. Применяются командой:

```bash
alembic upgrade head
```

---

## 🌐 API эндпоинты

### Авторизация
- `POST /api/v1/auth/login` — вход (получение JWT)
- `POST /api/v1/auth/register` — регистрация (только для admin)
- `GET /api/v1/users/me` — текущий пользователь

### Спортсмены
- `GET /api/v1/athletes` — список (с поиском)
- `GET /api/v1/athletes/{id}` — карточка спортсмена
- `POST /api/v1/athletes` — создать (multipart/form-data)
- `PUT /api/v1/athletes/{id}` — редактировать (создаёт новую pending-версию)
- `DELETE /api/v1/athletes/{id}` — удалить
- `GET /api/v1/athletes/{id}/versions` — история версий

### Клубы
- `GET /api/v1/clubs` — список клубов
- `POST /api/v1/clubs` — создать клуб (admin)

### Заявки тренеров
- `GET /api/v1/coach-requests` — список заявок
- `POST /api/v1/coach-requests` — подать заявку (coach)
- `PUT /api/v1/coach-requests/{id}` — рассмотреть (admin)

### Модерация
- `GET /api/v1/moderation/pending` — версии на модерации
- `GET /api/v1/moderation/history` — история рассмотрения
- `POST /api/v1/moderation/{version_id}` — одобрить/отклонить

### Соревнования
- `POST /api/v1/athletes/{id}/competitions` — добавить результат
- `PUT /api/v1/competitions/{id}` — редактировать
- `DELETE /api/v1/competitions/{id}` — удалить

### Экспорт
- `GET /api/v1/export/athletes.xlsx` — выгрузить реестр в Excel

---

## 🛠️ Разработка

### Пересборка клиентских приложений

**Android APK:**
```bash
cd frontend
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

**Windows .exe:**
```bash
cd frontend
npm run electron:build
# Установщик: dist-electron/Аккредитация WT Setup 0.1.0.exe
```

**Web:**
```bash
cd frontend
npm run build
# Статика: dist/
```

### Изменение адреса backend по умолчанию

Отредактируйте `frontend/src/api.ts`, функцию `getBaseUrl()`:

```typescript
const fallback = "http://127.0.0.1:8000"; // <- измените здесь
```

Пересоберите клиенты.

---

## ❓ Частые вопросы

**1. Как сменить пароль admin?**

Зайдите в БД и выполните:

```sql
UPDATE users SET password_hash = '<новый_хеш>', plain_password = '<новый_пароль>' WHERE username = 'admin';
```

Хеш можно сгенерировать через Python:

```python
from passlib.hash import argon2
print(argon2.hash("новый_пароль"))
```

**2. Как добавить нового администратора?**

Используйте эндпоинт `POST /api/v1/auth/register` с токеном существующего admin.

**3. Как настроить SSL (HTTPS)?**

Разместите backend за nginx с SSL-сертификатом (Let's Encrypt). Пример конфига nginx:

```nginx
server {
    listen 443 ssl;
    server_name yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

**4. Можно ли удалить JDK и Android SDK после сборки?**

Да, если не планируете пересобирать APK. Установщик .exe и APK работают независимо.

---

## 📞 Поддержка

- Backend: FastAPI 0.162, Python 3.11+
- Frontend: React 19, TypeScript, Vite 8
- База данных: PostgreSQL 15+
- Android: API 34 (Android 14+)
- Windows: 10/11

---

## 📝 Лицензия

Проект создан для внутреннего использования. При необходимости добавьте лицензию (MIT, GPL и т.д.).

---

## 🎯 Roadmap

- [ ] Подпись release-версии APK для Google Play
- [ ] Иконка приложения (сейчас дефолтная)
- [ ] Push-уведомления (Capacitor Push Notifications)
- [ ] Экспорт в PDF
- [ ] Фильтры и сортировка в списке спортсменов
- [ ] Массовый импорт через Excel
