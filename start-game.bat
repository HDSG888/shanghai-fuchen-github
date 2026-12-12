@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title 商海浮沉 · 局域网大富翁
set "PORT=8787"
set "NODE_EXE="

if exist "%~dp0runtime\node.exe" set "NODE_EXE=%~dp0runtime\node.exe"
if not defined NODE_EXE for %%I in (node.exe) do set "NODE_EXE=%%~$PATH:I"
if not defined NODE_EXE if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_EXE=%LOCALAPPDATA%\Programs\nodejs\node.exe"
if not defined NODE_EXE if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE_EXE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE_EXE if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" set "NODE_EXE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"

if not defined NODE_EXE (
  echo.
  echo 未找到 Node.js。请安装 Node.js 18 或更高版本后重试：
  echo   https://nodejs.org/
  echo.
  pause
  exit /b 1
)

echo.
echo  商海浮沉 · 局域网大富翁
echo  正在启动服务，请稍候...
echo  按 Ctrl+C 可停止服务。
echo.

"%NODE_EXE%" server.js
if errorlevel 1 (
  echo.
  echo 服务异常退出。请检查端口 %PORT% 是否被占用。
  pause
)
endlocal