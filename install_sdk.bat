@echo off
setlocal
set "SDK=%LOCALAPPDATA%\Android\Sdk"
set "JAVA_HOME=C:\Program Files\Microsoft\jdk-17.0.21.21-hotspot"
set "PATH=%JAVA_HOME%\bin;%SDK%\cmdline-tools\latest\bin;%PATH%"
set "ANDROID_HOME=%SDK%"
set "ANDROID_SDK_ROOT=%SDK%"

echo === Installing SDK packages ===
call "%SDK%\cmdline-tools\latest\bin\sdkmanager.bat" "platform-tools" "platforms;android-34" "build-tools;34.0.0"
echo === Exit code: %ERRORLEVEL% ===
