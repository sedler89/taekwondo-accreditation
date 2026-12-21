@echo off
REM Скрипт для восстановления БД из резервной копии PostgreSQL

setlocal enabledelayedexpansion

REM Параметры подключения
set DB_HOST=localhost
set DB_PORT=5432
set DB_USER=taekwondo
set DB_PASSWORD=change_me_locally
set DB_NAME=taekwondo

REM Поиск последнего бэкапа
if "%1"=="" (
    echo Использование: restore.bat [путь_к_файлу_бэкапа]
    echo.
    echo Последние бэкапы:
    if exist backups (
        dir /b /o-d backups\*.sql.gz 2>nul | findstr /c:".sql.gz" >nul
        if errorlevel 1 (
            echo Бэкапы не найдены в директории backups\
        ) else (
            dir /b /o-d backups\*.sql.gz | more +0
        )
    ) else (
        echo Директория backups\ не найдена
    )
    pause
    exit /b 1
)

set BACKUP_FILE=%1

REM Проверяем существование файла
if not exist "%BACKUP_FILE%" (
    echo Ошибка: файл не найден: %BACKUP_FILE%
    pause
    exit /b 1
)

REM Проверяем наличие psql и gunzip
where psql >nul 2>nul
if errorlevel 1 (
    echo Ошибка: psql не найден. Установите PostgreSQL с утилитами командной строки.
    pause
    exit /b 1
)

echo.
echo ============================================
echo ВНИМАНИЕ! Восстановление бэкапа
echo ============================================
echo Это действие перезапишет все данные в БД: %DB_NAME%
echo Файл: %BACKUP_FILE%
echo.
set /p CONFIRM="Продолжить? (y/n): "
if /i not "%CONFIRM%"=="y" (
    echo Отменено.
    exit /b 0
)

echo.
echo Восстанавливаем БД...

set PGPASSWORD=%DB_PASSWORD%

REM Восстанавливаем из gz файла
gunzip -c "%BACKUP_FILE%" | psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME%

if errorlevel 1 (
    echo.
    echo Ошибка при восстановлении бэкапа!
    pause
    exit /b 1
)

echo.
echo Бэкап успешно восстановлен!
echo БД %DB_NAME% переведена в состояние из бэкапа.
echo.
pause
