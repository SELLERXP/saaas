# WASSAL DZ
[Wassal Driver DZ 0.4.0 · حساب سائق على wassal-dz.onrender.com](https://raw.githubusercontent.com/SELLERXP/saaas/wassal-core/releases/Wassal-Driver-DZ.apk)

[نشر نسخة تجريبية على Render](https://render.com/deploy?repo=https://github.com/SELLERXP/saaas/tree/wassal-core) · قاعدة البيانات المجانية تنتهي بعد 30 يوماً. استعمل بيانات وهمية فقط.


[تحميل تطبيق السائق التجريبي لأندرويد](https://raw.githubusercontent.com/SELLERXP/saaas/wassal-core/releases/Wassal-Driver.apk) · [إعداد الخادم والرسائل](DEPLOYMENT.md)

[لوحة المالك](docs/owner.png) · [لوحة الشركة](docs/company.png) · [لوحة السائق](docs/driver.png) — صور من الاختبارات ببيانات وهمية.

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

The mobile browser supports the complete tested workflow. The Flutter source under driver/ needs Flutter stable and a configured Android toolchain. From driver/ run flutter create --platforms=android --project-name wassal_driver . in a working copy, preserving lib/main.dart and pubspec.yaml. Add android.permission.INTERNET to the main manifest, run flutter pub get and flutter analyze, then flutter run --dart-define=API_URL=https://YOUR_HOST with your HTTPS host and no trailing slash. Test on a device before distribution. The included pilot APK is built separately from android-driver in Java.

See PROJECT_STATUS.md and ROADMAP.md before deploying. The landing page uses an illustrative route. Live pins use Leaflet and OpenStreetMap tiles, requiring network access. Browser GPS needs localhost or HTTPS. WhatsApp sharing opens the user's own composer.

## رفع الطلبات من Excel أو CSV

من حساب الشركة افتح «استيراد Excel / API». نزّل نموذج CSV أو اختر ملفك الخاص. السطر الأول للعناوين. تُقرأ الورقة الأولى من XLSX أو CSV بترميز UTF-8. الحد 500 طرد و2 ميغابايت. اربط أعمدة الاسم والهاتف والبلدية والمبلغ بالدينار الصحيح (اكتب 0 عند عدم التحصيل). العنوان ورقم الطلب الخارجي اختياريان. استعمل رقماً فريداً محفوظاً كنص لكل طلب، خصوصاً عند تكرار بيانات العميل. بدون رقم، تتعامل المنصة مع السطور المتطابقة بعد التنظيف كطلب واحد.

اضغط «معاينة والتحقق» ثم «استيراد السطور الصالحة». السطور الخاطئة والمكررة والمتجاوزة للحصة لا تُضاف. حمّل ملف الروابط فوراً قبل تبديل التبويب. الروابط خاصة وتستعمل مرة واحدة خلال 48 ساعة. أعد إصدار الرابط من بطاقة الطرد عند الحاجة. لا ترسل روابط localhost للزبائن، فهي تعمل على الجهاز المحلي فقط. استعمل رابط HTTPS منشوراً للتشغيل الخارجي.

البحث يرسل نص العنوان عند الضغط على بحث لخدمة Photon العامة. راجع التغطية والخصوصية قبل استعمال عناوين حقيقية. لا توجد معالجة جغرافية جماعية عبر هذه الخدمة. اختر اقتراحاً في صفحة المستلم، عدّل النقطة ثم وافق على الإرسال. تعرض خريطة الشركة النقاط المؤكدة فقط.

## Server-to-server import

Create a company key under Import Excel / API. Keep the one-time secret on the sending server. Rotation or revocation invalidates the old key. Send HTTPS POST /api/v1/parcels/import with Authorization: Bearer YOUR_KEY and Content-Type: application/json. Example body for a dry run

```json
{"preview":true,"orders":[{"externalId":"ORD-123","customer":"Test","phone":"0555555555","city":"Oran","address":"Centre","amount":1500}]}
```

Set preview to false to create. Each API order requires a stable externalId unique per company. Replays skip existing IDs, including changed payloads. Read results by zero-based index even on HTTP 200. Errors contain invalid field names, duplicate or quota. Successful rows return id, ref and a private link path. Prefix it with the public HTTPS origin. Delivery of links by SMS or WhatsApp requires configuring a provider per DEPLOYMENT.md. A local installation needs a reachable endpoint before an outside system can call it.

## تشغيل اللوحات الثلاث على Windows

أوقف الخادم القديم من PowerShell بواسطة Ctrl+C. شغّل الأمر التالي من المجلد القديم الذي يحتوي على package.json إذا أردت نسخ بياناته عند أول تحديث. يحتاج إلى Node.js 24 واتصال بالإنترنت.

```powershell
Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/SELLERXP/saaas/wassal-core/update.cjs' -OutFile "$env:TEMP\wassal-update.cjs" -ErrorAction Stop; node "$env:TEMP\wassal-update.cjs"
```

ينزّل هذا الأمر كود الفرع ويشغله محلياً. راجع update.cjs قبل تشغيله. لا تستخدمه مع قاعدة PostgreSQL خارجية. يحفظ الإصدارات تحت مجلد WASSAL-DZ في حساب Windows. ينشئ مجلد data مستقلاً وينسخ إليه .local-db من مجلد التشغيل عند أول تثبيت فقط إن وجدها. إذا لم يجدها يبدأ بقاعدة فارغة ولا يغيّر القديمة. لا يدمج قواعد مختلفة. احتفظ بنسخة احتياطية مستقلة. شغّل START.cmd داخل مجلد WASSAL-DZ لفتح الإصدار المثبت لاحقاً.

- عند تشغيل التطوير افتح http://127.0.0.1:3000/demo لتجربة المالك والشركة والسائق والمستلم. لكل دور جلسة تجريبية مستقلة. البيانات مشتركة بين أدوار التجربة وتختفي عند إيقاف الخادم. لا تستخدم بيانات حقيقية في التجربة.
- لحساباتك المحلية افتح /login. يحدد الخادم الصلاحيات. المالك على /super-admin، الشركة على /dashboard، والسائق على /driver. حساب المالك يُنشأ بالمتغيرات الموضحة أعلاه عند أول تهيئة. لا تمنح صفحة التجربة أي صلاحيات على قاعدة الحسابات الفعلية.
- في لوحة الشركة اكتب البلديات مفصولة بفاصلة إنجليزية في قسم السائقين. اترك الحقل فارغاً لتغطية كل البلديات. اختر التوزيع لتعيين الطرود المؤكدة وترتيب التوقفات. تعتمد المطابقة على اسم البلدية وترتيب تقريبي بالمسافة الجغرافية، دون معلومات حركة المرور. يظهر ترتيب التوقفات في الجولات.
- الباقة تضبط سقف الطلبات عند اختيارها. تغيير سعرها يؤثر على الفواتير الجديدة. الدفع تأكيد يدوي لوصول الأموال. سجّل فاتورة الشهر مرة واحدة لكل شركة. لا تجمع المنصة المال عبر بوابة دفع.
- أوامر التطوير تشغّل الخادم المحلي على 4100 وخادماً تجريبياً بقاعدة مؤقتة على 4101. لا يبدأ خادم التجربة في npm start. اختبارات الواجهة المحلية من جذر المشروع هي node check-demo.cjs وnode check.cjs بمتصفح Chromium على Linux.
