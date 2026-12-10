@echo off
cd /d "%~dp0"
title FestaView Step 2 - Flask Server
echo ==============================================================
echo   [Step 2] FestaView Flask Server Starting...
echo   Keep this window open during demo!
echo ==============================================================
echo.
start "" /b cmd /c "timeout /t 2 /nobreak > nul && start http://127.0.0.1:5000/api/health && start http://127.0.0.1:5000/api/projects/PRJ_REAL_01/compare"
python app.py
pause
