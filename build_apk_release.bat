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

echo === Gradle assembleRelease ===
cd /d "%~dp0frontend\android"
call ".\gradlew.bat" assembleRelease --no-daemon
if errorlevel 1 exit /b 1

echo.
echo === RELEASE APK ===
dir /b "%~dp0frontend\android\app\build\outputs\apk\release\*.apk"
echo.
echo === BUNDLE (AAB ??? Google Play) ===
call ".\gradlew.bat" bundleRelease --no-daemon
if errorlevel 1 exit /b 1
dir /b "%~dp0frontend\android\app\build\outputs\bundle\release\*.aab"
