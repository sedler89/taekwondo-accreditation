@echo off
REM Скрипт для создания резервной копии БД PostgreSQL
REM Использует pg_dump для оптимизированного экспорта

setlocal enabledelayedexpansion

REM Параметры подключения
set DB_HOST=localhost
set DB_PORT=5432
set DB_USER=taekwondo
set DB_PASSWORD=change_me_locally
set DB_NAME=taekwondo

REM Дата и время для имени файла
for /f "tokens=2-4 delims=/ " %%a in ('date /t') do (set mydate=%%c%%a%%b)
for /f "tokens=1-2 delims=/:" %%a in ('time /t') do (set mytime=%%a%%b)
set TIMESTAMP=%mydate%_%mytime%

REM Директория для бэкапов
if not exist "backups" mkdir backups
set BACKUP_FILE=backups\backup_%TIMESTAMP%.sql.gz

REM Проверяем наличие pg_dump
where pg_dump >nul 2>nul
if errorlevel 1 (
    echo Ошибка: pg_dump не найден. Установите PostgreSQL с утилитами командной строки.
    pause
    exit /b 1
)

REM Создаём бэкап с архивацией
echo Создаём резервную копию БД: %DB_NAME%
echo Файл: %BACKUP_FILE%
echo.

set PGPASSWORD=%DB_PASSWORD%
pg_dump -h %DB_HOST% -p %DB_PORT% -U %DB_USER% --format=plain %DB_NAME% | gzip > %BACKUP_FILE%

if errorlevel 1 (
    echo.
    echo Ошибка при создании бэкапа!
    pause
    exit /b 1
)

echo.
echo Бэкап успешно создан: %BACKUP_FILE%
echo Размер:
dir /s %BACKUP_FILE% | find ".sql.gz"
echo.
pause
