#!/bin/bash
# Скрипт быстрого развёртывания backend на Linux-сервере

set -e

echo "=== Taekwondo Accreditation Backend Deploy ==="

# Проверка зависимостей
command -v docker >/dev/null 2>&1 || { echo "Docker не установлен. Установите docker и docker-compose."; exit 1; }
command -v docker-compose >/dev/null 2>&1 || { echo "docker-compose не установлен."; exit 1; }

# Создание .env если его нет
if [ ! -f .env ]; then
    echo "Создаём .env из шаблона..."
    cp .env.example .env

    # Генерация секретного ключа
    SECRET_KEY=$(openssl rand -hex 32)
    DB_PASSWORD=$(openssl rand -hex 16)

    sed -i "s/SECRET_KEY=.*/SECRET_KEY=${SECRET_KEY}/" .env
    sed -i "s/DB_PASSWORD=.*/DB_PASSWORD=${DB_PASSWORD}/" .env

    echo "⚠️  .env создан. Проверьте настройки перед запуском:"
    echo "   - DATABASE_URL"
    echo "   - CORS_ORIGINS (если frontend на другом домене)"
    echo ""
    read -p "Продолжить? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Остановка старых контейнеров
echo "Останавливаем старые контейнеры..."
docker-compose down 2>/dev/null || true

# Сборка и запуск
echo "Собираем образ..."
docker-compose build

echo "Запускаем сервисы..."
docker-compose up -d

# Ожидание готовности БД
echo "Ждём готовности PostgreSQL..."
sleep 5

# Применение миграций
echo "Применяем миграции..."
docker-compose exec -T backend alembic upgrade head

echo ""
echo "✅ Backend запущен на порту 8000"
echo ""
echo "Первый пользователь (создаётся автоматически):"
echo "  Логин: admin"
echo "  Пароль: admin123"
echo ""
echo "Проверьте логи: docker-compose logs -f backend"
echo "Остановить: docker-compose down"
