@echo off
rem cyn.bat - joins a Uzi server, then launches the singularity
rem usage: run cyn.bat [made-in-heaven | epitaph | c-moon | holy-diver]
rem no server named: the kubelet picks one. Kubelet offline: no server at all.
echo CYN // singularity drive online
connect %1
start singularity
