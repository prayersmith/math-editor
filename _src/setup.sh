#!/bin/sh
# يجهّز مجلد العمل كما تتوقعه سكربتات البناء (المسارات ثابتة داخلها):
#   /home/claude/work/arabic-math-editor.html           المصدر الموحّد المقروء
#   /home/claude/work/build/webprotect/*                 أدوات البناء + guard.js
#   /home/claude/work/build/site/sw.js                   نسخة sw.js الحالية من المستودع
set -e
REPO="$(cd "$(dirname "$0")/.." && pwd)"
W=/home/claude/work
mkdir -p $W/build/webprotect $W/build/site $W/build/rev/review-67ba23uj
cp "$REPO/_src/arabic-math-editor.html" $W/
cp "$REPO/_src/build/"*.py "$REPO/_src/build/guard.js" "$REPO/_src/build/package.json" $W/build/webprotect/
cp "$REPO/sw.js" $W/build/site/sw.js
cp "$REPO/_src/tests/"*.py $W/ 2>/dev/null || true
(cd $W/build/webprotect && npm install --no-audit --no-fund)
echo "جاهز. البناء: python3 $W/build/webprotect/build_all.py   ثم   python3 $REPO/_src/build/mkdesk.py"
