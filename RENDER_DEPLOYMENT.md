# Deployment на Render

## Автоматический деплой (рекомендуется)

1. Открой https://render.com
2. Нажми **"New" → "Blueprint"**
3. Выбери **"Public Git repository"**
4. Введи URL репо: `https://github.com/sedler89/taekwondo-accreditation`
5. Render автоматически прочитает `render.yaml` и создаст:
   - PostgreSQL базу данных
   - FastAPI backend сервис
6. Дождись деплоя (5-10 минут)
7. Render даст тебе URL типа: `https://taekwondo-api.onrender.com`

## Ручной деплой (если Blueprint не работает)

### Шаг 1: Создай PostgreSQL

1. На Render нажми **"New" → "PostgreSQL"**
2. Дай имя: `taekwondo-db`
3. Выбери **"Starter"** план ($7/месяц)
4. Создай
5. Скопируй Internal Database URL

### Шаг 2: Создай Web Service

1. На Render нажми **"New" → "Web Service"**
2. Выбери GitHub репо: `taekwondo-accreditation`
3. Параметры:
   - Name: `taekwondo-api`
   - Runtime: `Python 3`
   - Build Command: `pip install -r backend/requirements.txt`
   - Start Command: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Нажми **"Create Web Service"**

### Шаг 3: Переменные окружения

В Web Service добавь переменные:
```
DATABASE_URL = <скопируй из PostgreSQL>
SECRET_KEY = <любое случайное значение>
CORS_ORIGINS = https://taekwondo-api.onrender.com,capacitor://localhost
ENVIRONMENT = production
```

### Шаг 4: Deploy

Render автоматически задеплоит. Дождись (может быть медленно в первый раз).

## Когда готово

После деплоя ты получишь:
- API URL: `https://taekwondo-api.onrender.com`
- PostgreSQL database
- Все работает в облаке!

**Дальше:**
1. Собери Frontend с этим API URL
2. Собери APK для Android
3. Всё готово к релизу!
