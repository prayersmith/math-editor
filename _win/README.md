# برنامج ويندوز (Electron) وحزمة المتجر

## ما في هذا المجلد
- `shell/app/`: كود غلاف البرنامج (`main.js`, `content.js` للتحديث التلقائي للمحتوى، `updater.js` لتحديث المثبّت، `preload.js`) و`content.json`. وفي `shell/` ملف `package.json` لهذا الكود.
- `shell/installer.nsi`: سكربت مثبّت NSIS (يُبنى بـ `makensis` على لينكس). `shell/word/`: ربط Word (`setup-word.vbs` يدعم Word 2007 بإصدار 12.0).
- `store/pack_msix.py`: مُجمّع MSIX بسيط (ملفات ثم assets ثم `AppxManifest.xml` ثم `AppxBlockMap.xml` ثم `[Content_Types].xml`، وأحجام الكتل المضغوطة بلا الكتلة الفارغة الأخيرة). `store/AppxManifest.xml` و`store/assets/`.

## ما ليس هنا (حجمه كبير)
شجرة التثبيت (Electron 33 + `app.asar` + `resources/word`) تُستخرج من مثبّت الإصدار على GitHub (release v1.6.1، الملف `ArabicMathEditor-Setup.exe`)، بـ `7z-wasm` (npm) لأن `7za` القديم لا يفتح NSIS 3 Unicode. ثم يُفكّ `app.asar` بـ `@electron/asar`، وتُعدَّل ملفاته، ويُعاد حزمه. تعديل إصدار الـexe بـ `resedit`.

## الإصدار والتحديث
- المحتوى (صفحة المحرر): يُنشر في `desktop/index.html` + `desktop/version.json` `{c,sha256,size,minShell}`. البرنامج يُنزّله بصمت عند الفتح ويستعمله **في الفتحة التالية**، لذلك يلزم إغلاقه وفتحه مرتين. نسخة المتجر لا تحدّث المحتوى (التحديث من المتجر فقط).
- المثبّت الجديد: إصدار GitHub جديد (v1.6.x) يحوي `ArabicMathEditor-Setup.exe`؛ `updater.js` يقارنه برقم إصدار البرنامج.
- المتجر: `.github/workflows/store-publish.yml` يرفع `.msix` من إصدار GitHub عند نشره (أو تشغيل يدوي بـ `workflow_dispatch`).
- الجلسة لا تستطيع إنشاء إصدار GitHub مباشرة: نستعمل فرعًا يحوي أجزاء الملفات + workflow يجمعها وينشئ الإصدار (راجع فرع `release-161`).
- لم يُختبر المثبّت ولا الحزمة على ويندوز حقيقي من لينكس؛ الاختبار الفعلي عند المستخدم.
