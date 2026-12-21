# Frontend — правила работы

## Структура

- **App.tsx** — маршруты
- **Dashboard.tsx** — главная страница
- **api.ts** — унифицированный API слой
- **contexts/** — AuthContext, NotificationContext, ToastContext
- **components/** — все UI компоненты

## Дизайн-правила (ОБЯЗАТЕЛЬНО)

1. **Светлая тема** — все вкладки приложения, поля ввода белые
2. **Тёмные цвета** — ТОЛЬКО в Restore.tsx и модальных окнах Paginated
3. **Кнопки:**
   - `.add-button` — зелёный (#23784d)
   - `.edit-button` — светло-зелёный
   - `.delete-button` — красный (#a82032)
   - `.secondary-button` — серый
4. **showToast(message)** — ТОЛЬКО ОДИН аргумент!
5. **Текст:** белый на тёмном, чёрный на светлом

## Компоненты

| Компонент | Назначение |
|-----------|------------|
| TopBar.tsx | Верхняя панель, гамбургер-меню для спортсмена |
| Paginated.tsx | Пагинация + поиск в модалке (тёмная тема) |
| CropPhoto.tsx | Кроппер фото (800×800 JPEG) |
| Accreditation.tsx | Вкладка аккредитации |
| Moderation.tsx | Список модерации + история |
| Notifications.tsx | Центр уведомлений |

## Стили

- `.competition-card` — карточка выступления
- `.form-grid` — сетка форм
- `.add-button`, `.edit-button`, `.delete-button`, `.secondary-button`
- `.search-box`, `.empty-state`
