# CLOUDFLARE TUNNEL SETUP ИНСТРУКЦИЯ

## Шаг 1: Подготовка

✅ cloudflared.exe уже скачан (E:\cloudflared.exe)

## Шаг 2: Создаём Cloudflare Tunnel

Открой PowerShell и выполни:

```powershell
E:\cloudflared.exe tunnel login
```

Это откроет браузер и попросит залогиниться в Cloudflare (или создать акк если нет).

**Если нет аккаунта:** Просто создай (бесплатно, только email нужен)

## Шаг 3: Авторизация

После логина в браузере там будет кнопка "Authorize" - нажми.

PowerShell покажет что-то вроде:

```
Your credentials have been saved to: C:\Users\PC-47\.cloudflared\cert.pem
```

## Шаг 4: Создаём туннель

Выполни в PowerShell:

```powershell
E:\cloudflared.exe tunnel create taekwondo-app
```

Это создаст туннель с именем "taekwondo-app".

Вывод будет примерно:

```
Tunnel credentials written to C:\Users\PC-47\.cloudflared\taekwondo-app.json
Tunnel taekwondo-app created with ID: xxxxx
```

## Шаг 5: Создаём конфиг

Создай файл `C:\Users\PC-47\.cloudflared\config.yml`:

```yaml
tunnel: taekwondo-app
credentials-file: C:\Users\PC-47\.cloudflared\taekwondo-app.json

ingress:
  - hostname: taekwondo-app.your-domain.com
    service: http://localhost:8000
  - service: http_status:404
```

(Домен можно будет настроить после, пока оставь как есть)

## Шаг 6: Запускаем туннель

```powershell
E:\cloudflared.exe tunnel run taekwondo-app
```

Это должно показать:

```
INF Starting tunnel taekwondo-app
INF Tunnel credentials loaded successfully from...
INF Connected to LAX
```

Если видишь это - туннель работает! ✅

---

**Дальше мне:**
1. Скажи есть ли Cloudflare акк или нужно создать
2. Пройди шаги 1-6
3. Пришли мне вывод из PowerShell (особенно ID туннеля и URL)

Я потом это всё интегрирую с backend и frontend.
