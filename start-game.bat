@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title 商海浮沉 · 联机大富翁
set "PORT=8787"
set "NODE_EXE="
set "RELAY_URL="

rem 如果同目录存在 cloud-config.txt，就把第一行当作云端中转地址：
rem 房主电脑上的游戏会自动上线到云端房间一览（游戏引擎仍在本机运行）。
if exist "%~dp0cloud-config.txt" for /f "usebackq tokens=* delims=" %%A in ("%~dp0cloud-config.txt") do set "RELAY_URL=%%A"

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
echo  商海浮沉 · 联机大富翁
echo  正在启动服务，请稍候...
echo  按 Ctrl+C 可停止服务。
if defined RELAY_URL echo  云端中转已配置：%RELAY_URL%
echo.

"%NODE_EXE%" server.js
if errorlevel 1 (
  echo.
  echo 服务异常退出。请检查端口 %PORT% 是否被占用。
  pause
)
endlocal
