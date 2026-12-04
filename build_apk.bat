@echo off
setlocal
set "SDK=%LOCALAPPDATA%\Android\Sdk"
set "JAVA_HOME=C:\Program Files\Microsoft\jdk-21.0.13.21-hotspot"
set "PATH=%JAVA_HOME%\bin;%SDK%\platform-tools;%PATH%"
set "ANDROID_HOME=%SDK%"
set "ANDROID_SDK_ROOT=%SDK%"

cd /d "%~dp0frontend"

echo === Building web assets ===
call npm run build
if errorlevel 1 exit /b 1

echo === Syncing Capacitor ===
call npx cap sync android
if errorlevel 1 exit /b 1

echo === Gradle assembleDebug ===
cd /d "%~dp0frontend\android"
call ".\gradlew.bat" assembleDebug --no-daemon
if errorlevel 1 exit /b 1

echo === APK ===
echo %~dp0frontend\android\app\build\outputs\apk\debug\app-debug.apk
