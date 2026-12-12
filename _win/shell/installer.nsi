; محرر المعادلات العربي — per-user installer (no administrator rights needed)
Unicode true
!include "MUI2.nsh"

!define APPNAME "محرر المعادلات العربي"
!define APPEXE  "ArabicMathEditor.exe"
!define VERSION "1.6.1"
!define UNKEY   "Software\Microsoft\Windows\CurrentVersion\Uninstall\ArabicMathEditor"

Name "$(LS_NAME)"
Caption "$(LS_CAPTION)"
OutFile "dist\ArabicMathEditor-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\ArabicMathEditor"
InstallDirRegKey HKCU "Software\ArabicMathEditor" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "$(LS_BRAND)"

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1033 "ProductName" "Arabic Math Editor"
VIAddVersionKey /LANG=1033 "FileDescription" "Arabic Math Editor Setup"
VIAddVersionKey /LANG=1033 "CompanyName" "Mohammed Hassan Al-Metwally"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Mohammed Hassan Al-Metwally"
VIAddVersionKey /LANG=1033 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${VERSION}"

!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "$(LS_WTITLE)"
!define MUI_WELCOMEPAGE_TEXT "$(LS_WTEXT)"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APPEXE}"
!define MUI_FINISHPAGE_RUN_TEXT "$(LS_RUN)"
!define MUI_FINISHPAGE_TEXT_LARGE
!define MUI_FINISHPAGE_TEXT "$(LS_FTEXT)"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "$(LS_DESK)"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION MakeDesktopShortcut

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Arabic"
!insertmacro MUI_LANGUAGE "English"
; the installer speaks Arabic, or English on a non-Arabic Windows
LangString LS_NAME    ${LANG_ARABIC}  "${APPNAME}"
LangString LS_NAME    ${LANG_ENGLISH} "Arabic Math Editor"
LangString LS_CAPTION ${LANG_ARABIC}  "${APPNAME} ${VERSION} — إعداد: أ. محمد حسن المتولي"
LangString LS_CAPTION ${LANG_ENGLISH} "Arabic Math Editor ${VERSION} — by Mohammed Hassan Al-Metwally"
LangString LS_BRAND   ${LANG_ARABIC}  "إعداد: أ. محمد حسن المتولي — الإصدار ${VERSION}"
LangString LS_BRAND   ${LANG_ENGLISH} "By Mohammed Hassan Al-Metwally — version ${VERSION}"
LangString LS_WTITLE  ${LANG_ARABIC}  "تثبيت ${APPNAME} — الإصدار ${VERSION}"
LangString LS_WTITLE  ${LANG_ENGLISH} "Install Arabic Math Editor ${VERSION}"
LangString LS_WTEXT   ${LANG_ARABIC}  "إعداد: أ. محمد حسن المتولي$\r$\n$\r$\nسيُثبَّت البرنامج في حسابك على هذا الجهاز، ولا يحتاج صلاحيات مدير الجهاز.$\r$\n$\r$\nوفي آخر التثبيت يُربط المحرر بـ Word تلقائيًا، فأغلق Word قبل المتابعة.$\r$\n$\r$\nاضغط «التالي» للمتابعة."
LangString LS_WTEXT   ${LANG_ENGLISH} "By Mohammed Hassan Al-Metwally$\r$\n$\r$\nThe program is installed for your account on this computer and needs no administrator rights.$\r$\n$\r$\nAt the end, the editor is linked to Word automatically, so close Word before you continue.$\r$\n$\r$\nClick Next to continue."
LangString LS_RUN     ${LANG_ARABIC}  "تشغيل البرنامج الآن"
LangString LS_RUN     ${LANG_ENGLISH} "Run the program now"
LangString LS_FTEXT   ${LANG_ARABIC}  "اكتمل تثبيت الإصدار ${VERSION}. إعداد: أ. محمد حسن المتولي$\r$\n$\r$\nعند أول تشغيل تعرض عليك جولة قصيرة أهم ما في المحرر.$\r$\n$\r$\nللتثبيت في شريط المهام: شغّل البرنامج، ثم انقر بالزر الأيمن على أيقونته في شريط المهام واختر «تثبيت في شريط المهام»."
LangString LS_FTEXT   ${LANG_ENGLISH} "Version ${VERSION} is installed. By Mohammed Hassan Al-Metwally$\r$\n$\r$\nThe first time it runs, a short tour shows you the main features.$\r$\n$\r$\nTo pin it to the taskbar: run the program, right-click its taskbar icon and choose Pin to taskbar."
LangString LS_DESK    ${LANG_ARABIC}  "إضافة اختصار على سطح المكتب"
LangString LS_DESK    ${LANG_ENGLISH} "Add a desktop shortcut"
LangString LS_LINKING ${LANG_ARABIC}  "ربط المحرر بـ Word…"
LangString LS_LINKING ${LANG_ENGLISH} "Linking the editor to Word…"

Function MakeDesktopShortcut
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${APPEXE}"
FunctionEnd

Section "Install"
  ; close a running copy so its files can be replaced, and give Windows time to release them
  nsExec::Exec 'taskkill /IM ${APPEXE} /F /T'
  Sleep 1500
  nsExec::Exec 'taskkill /IM ${APPEXE} /F /T'
  Sleep 1000
  SetOutPath "$INSTDIR"
  File /r "stage\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\ArabicMathEditor" "InstallDir" "$INSTDIR"

  CreateShortcut "$SMPROGRAMS\${APPNAME}.lnk" "$INSTDIR\${APPEXE}"
  CreateShortcut "$SMPROGRAMS\ملفات ربط Word - محرر المعادلات.lnk" "$INSTDIR\resources\word"
  CreateShortcut "$SMPROGRAMS\ربط المحرر بـ Word.lnk" "$SYSDIR\wscript.exe" '//nologo "$INSTDIR\resources\word\setup-word.vbs"' "$INSTDIR\${APPEXE}" 0
  CreateShortcut "$SMPROGRAMS\طريقة ربط المحرر بـ Word.lnk" "$INSTDIR\resources\word\Word-Setup-Guide.html"

  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "أ. محمد حسن المتولي"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\${APPEXE}"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1

  ; link the editor to Word (Word builds the add-in itself; nothing happens if Word or scripts are unavailable)
  DetailPrint "$(LS_LINKING)"
  ExecWait '"$SYSDIR\wscript.exe" //nologo "$INSTDIR\resources\word\setup-word.vbs"'
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM ${APPEXE} /F'
  ExecWait '"$SYSDIR\wscript.exe" //nologo "$INSTDIR\resources\word\setup-word.vbs" /remove'
  Delete "$SMPROGRAMS\ربط المحرر بـ Word.lnk"
  Delete "$SMPROGRAMS\طريقة ربط المحرر بـ Word.lnk"
  Delete "$SMPROGRAMS\${APPNAME}.lnk"
  Delete "$SMPROGRAMS\ملفات ربط Word - محرر المعادلات.lnk"
  Delete "$DESKTOP\${APPNAME}.lnk"
  System::Call 'user32::SendMessageTimeoutW(i 0xffff, i 0x1D, i 0, i 0, i 2, i 3000, *i .r0)'
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
  DeleteRegKey HKCU "Software\ArabicMathEditor"
SectionEnd
