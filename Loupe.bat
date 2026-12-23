@echo off
setlocal
title Loupe
cd /d "%~dp0"

rem Phong khi Git hoac Node da cai nhung chua co trong PATH
set "PATH=%PATH%;%ProgramFiles%\Git\cmd;%ProgramFiles%\nodejs"

git --version >nul
if errorlevel 1 (
  echo May chua co Git. Tai tai https://git-scm.com/download/win roi chay lai.
  goto fail
)
node --version >nul
if errorlevel 1 (
  echo May chua co Node.js. Tai ban LTS tai https://nodejs.org roi chay lai.
  goto fail
)

rem Chay tu ben trong repo, hoac tu thu muc chua loupe.bundle
if exist "tools\launch.mjs" goto run
if not exist "loupe\.git" (
  echo Tao repo loupe...
  git clone --quiet loupe.bundle loupe
  if errorlevel 1 goto fail
)
cd loupe
rem Launcher cu chi lay code tu origin, khong biet loupe.bundle: gop ho no mot lan
findstr /c:"loupe.bundle" tools\launch.mjs >nul 2>nul
if not errorlevel 1 goto run
if not exist "..\loupe.bundle" goto run
git fetch --quiet ..\loupe.bundle master
if errorlevel 1 goto run
git merge --quiet --autostash -m "Gop code moi" FETCH_HEAD
if errorlevel 1 git merge --abort

:run
chcp 65001 >nul
node tools\launch.mjs %*
if errorlevel 1 goto fail
exit /b 0

:fail
echo.
pause
exit /b 1
