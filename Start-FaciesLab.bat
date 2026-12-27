@echo off
cd /d "%~dp0"
py -m pip install -r requirements-app.txt
if errorlevel 1 goto failed
py -m workbench.prepare
if errorlevel 1 goto failed
echo Browse http://127.0.0.1:7860
py -m uvicorn workbench.api:app --port 7860
goto end
:failed
echo Setup failed. Review the error above.
:end
pause
