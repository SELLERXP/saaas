# WASSAL DZ

نسخة تطوير محلية. استعمل بيانات وهمية فقط. لتشغيل الموقع والخادم ثبّت Node.js 24 ثم نفّذ الأوامر التالية من مجلد المشروع.

```sh
npm ci
npm test
npm run build
npm start
```

افتح http://localhost:3000/register وأنشئ شركة بكلمة مرور من عشرة أحرف على الأقل. من لوحة التحكم أضف سائقًا ببريد مختلف ثم طردًا برقم هاتف جزائري. افتح الرابط الخاص في نافذة أخرى، حدد نقطة داخل الجزائر ووافق على مشاركة الموقع. ارجع للوحة الشركة واختر السائق. سجّل الخروج وادخل بحساب السائق لتجربة الملاحة والتسليم. تجنّب مشاركة روابط الزبائن علنًا.

## Local operations

Run from this directory. Use npm run dev for development. Next serves the UI on 3000 and proxies /api/v1 to Nest on loopback port 4100. Use only one instance per data directory. The default PGlite database lives in .local-db. For PostgreSQL supply DATABASE_URL in the process environment before starting. Tables are initialized from server/schema.sql. The external database path needs independent verification.

To create the first platform owner, export OWNER_EMAIL and OWNER_PASSWORD before launch, then unset them after initialization. No default admin credential is distributed. The password must be 10–128 characters. Sign in at /login and use /dashboard to see demo requests, toggle companies and set monthly parcel caps. Set SECURE_COOKIE=true behind HTTPS. Environment variables must be supplied to the API process, which does not load Next's env files.

The API test runs against a disposable database on 4141. For the UI test, use a fresh local database, start the built app, install Chromium at /usr/bin/chromium and run node check.cjs on Linux. It creates synthetic records and writes screenshots to /tmp. Do not run it against a live tenant.

## Driver client

The mobile browser supports the complete tested workflow. The Flutter source under driver/ needs Flutter stable and a configured Android toolchain. From driver/ run flutter create --platforms=android --project-name wassal_driver . in a working copy, preserving lib/main.dart and pubspec.yaml. Add android.permission.INTERNET to the main manifest, run flutter pub get and flutter analyze, then flutter run --dart-define=API_URL=https://YOUR_HOST with your HTTPS host and no trailing slash. Test on a device before distribution. No APK is included.

See PROJECT_STATUS.md and ROADMAP.md before deploying. The landing page uses an illustrative route. Live pins use Leaflet and OpenStreetMap tiles, requiring network access. Browser GPS needs localhost or HTTPS. WhatsApp sharing opens the user's own composer.
