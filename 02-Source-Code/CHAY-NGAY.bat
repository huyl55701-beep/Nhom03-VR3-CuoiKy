@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 22.13 or newer first.
 pause
 exit /b 1
)
choice /C YN /M "Download and synchronize permitted vehicle images before starting"
if errorlevel 2 goto start
node download-photos.js --all
node download-photos.js --studio
:start
call "%~dp0START-V4.bat"
