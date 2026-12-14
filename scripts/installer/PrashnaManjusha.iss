; PrashnaManjusha Windows Installer (Inno Setup 6)
; Compiles the staged win-x64 release bundle into a clean per-user Windows Setup .exe
; User data lives in %LOCALAPPDATA%\PrashnaManjusha and is NEVER touched by upgrades or uninstalls.

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppId={{8E7B42A1-4B8F-4A21-9A0E-PRASHNAMANJUSHA}}
AppName=PrashnaManjusha
AppVersion={#AppVersion}
AppPublisher=PrashnaManjusha Educational Software
DefaultDirName={localappdata}\Programs\PrashnaManjusha
DefaultGroupName=PrashnaManjusha
PrivilegesRequired=lowest
OutputDir=..\..\release
OutputBaseFilename=PrashnaManjusha-Setup-v{#AppVersion}-win-x64
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
DisableProgramGroupPage=yes

[Files]
Source: "..\..\.build-cache\staging\PrashnaManjusha-v{#AppVersion}-win-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\PrashnaManjusha"; Filename: "wscript.exe"; Parameters: """{app}\PrashnaManjusha.vbs"""; WorkingDir: "{app}"
Name: "{autodesktop}\PrashnaManjusha"; Filename: "wscript.exe"; Parameters: """{app}\PrashnaManjusha.vbs"""; WorkingDir: "{app}"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "Create a &Desktop shortcut"; GroupDescription: "Additional shortcuts:"

[Run]
Filename: "wscript.exe"; Parameters: """{app}\PrashnaManjusha.vbs"""; Description: "Launch PrashnaManjusha now"; Flags: nowait postinstall skipifsilent
