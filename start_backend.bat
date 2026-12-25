@echo off
title CARE CONNECT Backend Server (Port 8000)
cd /d "%~dp0backend"
echo Running database migrations...
.\.venv\Scripts\python.exe -m alembic upgrade head
echo Starting CARE CONNECT FastAPI backend on http://127.0.0.1:8000 ...
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000