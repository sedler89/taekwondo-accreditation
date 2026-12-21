# Quick Check — быстрая проверка изменений

Используй этот Skill перед любыми изменениями, чтобы проверить:

1. Запускается ли backend без ошибок?
2. Работает ли frontend?
3. Есть ли TypeScript ошибки?
4. Проходят ли ключевые тесты?

## Команды для проверки

```powershell
# Backend - проверка синтаксиса
python -m py_compile app/main.py app/models.py app/schemas.py

# Frontend - проверка TypeScript
npx tsc --noEmit

# Backend - запуск
uvicorn app.main:app --reload

# Frontend - запуск
npm run dev
```

## Когда использовать

- Перед коммитом
- После изменений в backend
- После изменений в frontend
- Перед деплоем
