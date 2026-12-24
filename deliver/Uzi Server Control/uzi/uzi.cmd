@echo off
rem uzi.cmd - runs uzi.ps1: uzi up [-Local] ^| stop ^| down ^| status ^| open ^| admin-password
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0uzi.ps1" %*
