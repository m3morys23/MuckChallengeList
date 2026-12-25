@echo off
set "PW=%LOCALAPPDATA%\Python\bin\pythonw.exe"
if not exist "%PW%" set "PW=pythonw"
start "" "%PW%" "%~dp0add_level.pyw"
