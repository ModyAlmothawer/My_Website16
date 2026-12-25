# BLACK CHAT — Modular Package

## تشغيل ورفع المشروع
- ارفع محتويات هذا المجلد إلى جذر المستودع في GitHub، وليس ملف ZIP نفسه فقط.
- ملف التشغيل الأساسي هو `index.html` ويجب أن يظل في جذر المستودع.
- فعّل GitHub Pages من إعدادات المستودع إذا كنت تريد رابط الموقع.
- ارفع المجلدات `css/` و`js/` كما هي؛ لا تغيّر أسماءها أو مساراتها.
- شغّل الموقع عبر GitHub Pages أو خادم HTTP؛ لا تعتمد على فتح `index.html` كملف محلي إذا كانت المتصفحات تمنع تحميل ES modules.

## التقسيم
- `index.html`: هيكل الواجهة ونقطة تشغيل التطبيق.
- `css/`: ملفات التصميم منفصلة، وتحافظ على ترتيبها الأصلي.
- `js/app.js`: التطبيق الأساسي كوحدة ES module واحدة؛ يحتوي تكامل Firebase والوظائف المترابطة. تم إبقاؤه ملفًا واحدًا عمدًا لتجنب كسر نطاق المتغيرات وترتيب التهيئة أثناء فصل كود متشابك إلى ملفات مستقلة بلا اختبارات تشغيل حقيقية.
- `js/global-network.js`: وحدة مستقلة لمركز الشبكة العالمية.
- `assets/`: مخصص للصور والأيقونات والملفات الثابتة مستقبلًا.

## الأمان
- لا تضع Firebase Admin credentials أو مفاتيح سرية أو GitHub tokens داخل ملفات الموقع.
- مفتاح Gemini الذي يطلبه التطبيق يبقى محليًا في المتصفح حسب منطق التطبيق؛ لا ترفعه ضمن ملفات المشروع.
- تقسيم الملفات لا يجعل كود الواجهة سريًا؛ كل ملفات HTML/CSS/JS المنشورة للمتصفح يمكن للمستخدمين قراءتها.
- حافظ على Firebase Security Rules، واختبرها قبل نشر أي تعديل.

## ملاحظة التوافق
تم نقل كتل CSS كما هي، وفصل نصوص JavaScript الموجودة في الملف الأصلي دون إعادة كتابة منطق التطبيق. لذلك هذا تقسيم بنيوي وليس إعادة هندسة داخلية لكل وظيفة.


## Chat fixes and Android install
- Own messages are aligned left; received messages right.
- Swipe horizontally in either direction on a message to reply. The existing reply metadata path is retained for private chats and groups.
- Voice messages use a compact in-app play/progress control. Recording is previewed above the composer and only uploaded after pressing Send; Delete cancels the preview.
- Private audio/video WebRTC calls and their existing Firebase signaling paths are unchanged.
- Group conference calling is not active in the existing schema; current RTDB rules only authorize the existing one-to-one call paths. A proper multi-peer signaling model and matching authenticated RTDB rules are required; this release does not fake it.
- Added PWA manifest, worker, and Android icons. On Android Chrome use the menu and choose Install app / Add to Home screen. This is installable as a web app, not a signed Play Store APK.
- Default AI switched to the recommended Gemini 3.5 Flash-Lite model; balanced/short replies use lower thinking and smaller output, while deep mode keeps higher reasoning. Previous conversation context is trimmed to reduce request time.
- The admin access code opens the local interface only. Cross-account administration still requires trusted server-side authorization.
