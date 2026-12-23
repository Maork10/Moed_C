@echo off
rem Starts the API and the site on this computer, then opens the site.
cd /d "%~dp0moed-c-backend"
if not exist .venv (py -3 -m venv .venv || python -m venv .venv) || goto :error
.venv\Scripts\python -m pip install -q -r requirements.txt || goto :error
start "Moed C API" .venv\Scripts\python -m uvicorn main:app --host 127.0.0.1 --port 8000
cd /d "%~dp0moed-c-frontend"
if not exist node_modules (call npm ci || goto :error)
start "Moed C site" cmd /k npm run dev -- --port 5173 --strictPort
timeout /t 5 >nul
start "" http://localhost:5173
exit /b 0
:error
echo The installation failed. Python 3 and Node.js must be installed.
pause
exit /b 1
