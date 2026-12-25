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


## Message reliability update
- The long-press menu is rendered in a fixed viewport layer, so it stays inside the phone screen. It includes eight reactions, reply/copy, and a delete menu.
- `لدي فقط` hides a message in a per-user path (`hiddenMessages/<uid>/<type>_<conversationId>/<messageId>`) and also caches the selection on this device. Cross-device sync needs the updated rules below.
- `لدى الجميع` is shown only for messages authored by the signed-in user. The RTDB rules allow deletion only when `senderId` equals the authenticated UID and the UID is a chat participant/group member.
- Previous messages load in 25-message pages automatically when scrolling to the top; the manual older-messages button remains available.
- A per-conversation text-send lock prevents overlapping button/Enter sends. Pending bubbles reconcile against matching Firebase events to avoid showing the same sent message twice.
- Only one voice-recording handler remains. It records, previews, and lets the user retry or discard before upload. Cloudinary receives audio through its `video/upload` resource type, while the stored app message type stays `audio`.
- The service worker cache key was incremented so installed PWA clients refresh the updated files.

## Firebase rules required for delete actions
The file `firebase/database.rules.json` is based on the latest Firebase rules snapshot saved with this project. It contains two limited changes:
1. A sender may delete their own message record in `messages` or `groupMessages` (never another user's message).
2. A user may read/write their own `hiddenMessages` records only.

Before publishing, compare this file with the rules currently deployed in Firebase. If you have changed live rules since the saved snapshot, merge the two message `.write` expressions and the `hiddenMessages` section into your live rules instead of replacing your current rules blindly. In Firebase Console, open Realtime Database → Rules, make the merge, then Publish. Existing `.read` boundaries and unrelated rules should remain unchanged.

## Capability checks and limits
- BLACK HUB: 89 original tools + 411 standalone tools = 500 tool entries.
- BLACK PLUS: 100 base + 100 extra free + 200 premium + 200 additional premium = 600 feature entries (200 free and 400 paid).
- BLACK AI requires the user's own Gemini API key and an available Google quota; the package can be syntax-checked but a live model request cannot be certified without that key.
- Private WebRTC call functions and their existing Firebase signaling paths were not modified by this message-reliability patch. Real calls still require two logged-in devices and deployed Firebase rules to be tested live.
- This is an installable PWA for Android Chrome, not a signed Android APK.
