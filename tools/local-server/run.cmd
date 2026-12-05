@echo off
rem Local preview of the Windows/IIS build: http://localhost:8090/demo/
rem Uses the real ASP.NET runtime that ships with Windows. Local data lives in react-site\local-site\data.
setlocal
set ROOT=%~dp0..\..
set SITE=%ROOT%\local-site
set FW=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319
robocopy "%ROOT%\deploy-iis" "%SITE%" /E /XD data /NFL /NDL /NJH /NJS /NP >nul
if not exist "%SITE%\data" mkdir "%SITE%\data"
copy /Y "%ROOT%\deploy-iis\data\content.default.json" "%SITE%\data\" >nul
if not exist "%SITE%\app-config.config" copy "%SITE%\app-config.sample.config" "%SITE%\app-config.config" >nul
if not exist "%SITE%\bin" mkdir "%SITE%\bin"
"%FW%\csc.exe" -nologo -out:"%SITE%\bin\tmsg-local-server.exe" -r:"%FW%\System.Web.dll" -r:System.Core.dll "%~dp0Server.cs" || exit /b 1
"%SITE%\bin\tmsg-local-server.exe" "%SITE%" 8090
