# مصدر المحرر وأدوات البناء

**المصدر الوحيد المعتمد للمحرر:** `_src/arabic-math-editor.html` (ملف مقروء غير مشوَّش). أي تعديل يبدأ هنا، ثم يُبنى. ملفات `index.html` و`review-67ba23uj/index.html` و`desktop/index.html` مُخرجات مشوَّشة، ولا تُحرَّر باليد.
آخر دمج: 1 ديسمبر 2026 (خط مثار، الضغط الطويل على لوحة الهاتف، `window.__hwApi`، أزرار تحديد عنصر/حذف/سطر جديد، خط Mathar).

## البناء
1. `sh _src/setup.sh` (ينسخ المصدر والأدوات إلى `/home/claude/work` ويثبّت `javascript-obfuscator`).
2. `python3 /home/claude/work/build/webprotect/build_all.py` ← يُنتج `build/site/index.html` (العام) و`build/rev/review-67ba23uj/index.html` (المراجعة) و`build/web-protected.html` (رابط Claude).
3. `python3 _src/build/mkdesk.py` ← يُنتج `/tmp/desk_final.html` لنسخة ويندوز (يضمّن خط Mathar، ويحمّل زر «بخط اليد» من الموقع، ويضيف زر السبورة).
4. انسخ المُخرجات إلى المستودع، وارفع `sw.js` VERSION للعام، وفي ويندوز ارفع `c` في `desktop/version.json` واحسب sha256 وحجم الملف.

## تحذيرات تعلّمناها
- المصدر كان يضيع بين المحادثات: اطلب دائمًا `git pull` وقراءة هذا الملف قبل أي بناء.
- `window.__hwApi` يجب أن يبقى في المصدر (يُدخل معادلة القلم). حذفه يكسر «إدراج في المحرر».
- `guard.js` يجب ألا يحجب المحرر المدمج المخفي داخل السبورة (فحص `frameElement`).
- لا تنشر قبل تشغيل قائمة الفحص في `_docs/CHECKLIST.md`.
- السبورة (`board/index.html`) مبنية ومشوَّشة، ومصدرها المقروء في مشروع «وايت بورد» وليس هنا.

## الاختبارات (`_src/tests`)
سكربتات Playwright: `ft_hwapi*.py` (الربط والإدراج)، `ft_board_dock_guard.py` و`ft_board_public.py` (السبورة والحارس)، `ft_delete_select.py` و`ft_newline_font.py` (الأزرار والخط)، `ft_engine.py` (محرك التعرف)، `hosts2.py` (اختبار المضيفين المسموح والغريب)، `t_lp*.py` (الضغط الطويل باللمس). تحتاج تعديل المسارات المحلية (`/tmp/...`) حسب الجلسة.
