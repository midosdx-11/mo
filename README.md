# هب مسابقات Game Of Fantasy (مبني على نسخة 8)

## Apps Script (مشروع نسخة 8)
Code.gs (نسخة 8 "ليغ بتكتبه في الواجهة") + Extra.gs زي ما هم، وضيف ملفين جداد: `Api.gs` و `Hub.gs`.
في Hub.gs غيّر `HUB_ADMIN_KEY` لكلمة سر الإدارة. بعدين Deploy ← New version (Anyone).
الشيتين "المسابقات" و "فرق المسابقات" بيتعملوا لوحدهم.

## GitHub Pages
ارفع كل الملفات اللي برّه مجلد gs (index.html, compare.html, config.js, gas-bridge.js, manifest, sw.js, الأيقونات).
حط رابط /exec في config.js. اتأكد إن Hub.gs متنشر قبل ما تفتح الموقع.
