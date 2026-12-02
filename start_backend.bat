@echo off
title SARAVANAN RICE MILL - FASTAPI BACKEND
cd /d "%~dp0backend"
echo ========================================================
echo   STARTING SARAVANAN RICE MILL BACKEND (FASTAPI)
echo ========================================================
echo.
if exist venv\Scripts\python.exe (
    set PYTHON_EXEC=venv\Scripts\python.exe
) else (
    set PYTHON_EXEC=python
)

echo Starting server on port 8000 (local and LAN access) ...
echo Local website: http://127.0.0.1:8000
echo API docs: http://127.0.0.1:8000/docs
echo.
%PYTHON_EXEC% -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
pause
