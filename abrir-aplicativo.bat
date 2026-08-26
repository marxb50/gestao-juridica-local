@echo off
setlocal

set "ROOT=%~dp0"
set "PORTABLE=%ROOT%exe\gestao-juridica-local.exe"
set "LEGACY_PORTABLE=%ROOT%release\Gestao-Juridica-Local-Portable-0.4.0-x64.exe"
set "UNPACKED=%ROOT%release\win-unpacked\Gestão Jurídica Local.exe"

if exist "%PORTABLE%" (
  start "Gestão Jurídica Local" "%PORTABLE%"
  exit /b 0
)

if exist "%LEGACY_PORTABLE%" (
  start "Gestão Jurídica Local" "%LEGACY_PORTABLE%"
  exit /b 0
)

if exist "%UNPACKED%" (
  start "Gestão Jurídica Local" "%UNPACKED%"
  exit /b 0
)

where pnpm >nul 2>nul
if %errorlevel% equ 0 (
  pushd "%ROOT%"
  pnpm dev
  set "DEV_EXIT=%errorlevel%"
  popd
  exit /b %DEV_EXIT%
)

echo Gestao Juridica Local nao foi encontrado.
echo Gere o pacote com: pnpm package:win
pause
exit /b 1
