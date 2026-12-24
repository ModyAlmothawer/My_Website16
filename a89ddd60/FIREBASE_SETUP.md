# إعداد Firebase لمكتبة Shadow_19 السحابية

هذه النسخة تستخدم مشروع Firebase الحالي `black-chat-ai` الذي زوّدني صاحبه بإعدادات Web App الخاصة به. بيانات Shadow_19 منفصلة منطقيًا عن BLACK CHAT عبر المسارات التالية:

- Firestore collection: `shadow19_lessons`
- Storage prefixes: `shadow19/lessons/` للدروس و`shadow19/visuals/` للخلفيات والشعارات
- Firestore document: `shadow19_site_settings/global` لإعدادات المظهر المنشورة

**مهم:** لا تستبدل قواعد Firestore أو Storage الحالية في مشروع BLACK CHAT. أضف الكتل المحددة أدناه داخل القواعد الموجودة، واترك كل قواعد BLACK CHAT كما هي. قواعد Firebase هي الحماية الفعلية؛ رمز `RA1213` قفل واجهة تجريبي فقط.

## 1) تفعيل تسجيل دخول مدير المحتوى

1. افتح Firebase Console واختر مشروع `black-chat-ai`.
2. افتح **Authentication → Sign-in method** وفعّل **Email/Password**.
3. افتح **Authentication → Users → Add user** وأنشئ حسابًا مخصصًا لمدير Shadow_19.
4. افتح Shadow_19، ثم غرفة الإدارة، وأدخل رمز الواجهة `RA1213`.
5. في لوحة رفع Firebase، سجّل الدخول ببريد المدير وكلمة المرور.
6. ستعرض الواجهة قيمة **UID** للحساب. انسخ الـUID؛ ستحتاجه في قواعد Firestore وStorage.

لا تشارك كلمة المرور أو مفتاح API الخاص بالذكاء الاصطناعي. لا يحتاج التطبيق إلى Service Account أو مفتاح خاص من Firebase.

## 2) تجهيز Firestore

تأكد أن Firestore Database منشأة في المشروع. افتح **Firestore Database → Rules**. داخل كتلة `match /databases/{database}/documents` الحالية، أضف الدالة والـmatch blocks التالية، واستبدل `PASTE_ADMIN_UID` بالـUID الذي ظهر في لوحة الرفع:

```javascript
function isShadowAdmin() {
  return request.auth != null
    && request.auth.uid == "PASTE_ADMIN_UID";
}

match /shadow19_lessons/{lessonId} {
  allow read: if resource.data.published == true || isShadowAdmin();
  allow create: if isShadowAdmin()
    && request.resource.data.app == "SHADOW_19"
    && request.resource.data.published == false;
  allow update: if isShadowAdmin()
    && resource.data.app == "SHADOW_19"
    && request.resource.data.app == "SHADOW_19";
  allow delete: if isShadowAdmin();
}

match /shadow19_site_settings/{docId} {
  // Public clients may read only the published SHADOW_19 visual document.
  allow read: if docId == "global"
    && resource.data.app == "SHADOW_19"
    && resource.data.published == true;
  allow create: if isShadowAdmin()
    && docId == "global"
    && request.resource.data.app == "SHADOW_19";
  allow update: if isShadowAdmin()
    && resource.data.app == "SHADOW_19"
    && request.resource.data.app == "SHADOW_19";
  allow delete: if isShadowAdmin() && resource.data.app == "SHADOW_19";
}

```

إذا كانت لديك دالة باسم `isShadowAdmin` بالفعل، لا تكررها؛ استخدم اسمًا آخر أو ادمج الشرط في القواعد الحالية. لا تضع هذه المقاطع خارج `match /databases/{database}/documents`.

## 3) تجهيز Firebase Storage

تأكد أن Storage مفعّل وأن الحاوية موجودة. افتح **Storage → Rules**، وأضف الدالة وكتلة المسار التالية داخل `service firebase.storage { match /b/{bucket}/o { ... } }` الحالية، مع نفس UID:

```javascript
function isShadowAdmin() {
  return request.auth != null
    && request.auth.uid == "PASTE_ADMIN_UID";
}

match /shadow19/lessons/{lessonId}/{fileName} {
  allow read: if true;
  allow write: if isShadowAdmin()
    && request.resource != null
    && request.resource.size <= 50 * 1024 * 1024
    && request.resource.contentType.matches(
      'application/pdf|application/epub\\+zip|application/x-epub\\+zip|application/octet-stream|text/plain|audio/.*|video/mp4|video/webm'
    );
  allow delete: if isShadowAdmin();
}

match /shadow19/visuals/{fileName} {
  allow read: if true;
  allow write: if isShadowAdmin()
    && request.resource != null
    && request.resource.size <= 8 * 1024 * 1024
    && request.resource.contentType.matches('image/(jpeg|png|webp|gif)');
  allow delete: if isShadowAdmin();
}
```

هذه القاعدة تجعل الملفات في هذا المسار قابلة للقراءة بعد نشرها؛ لا تمنح الكتابة إلا لحساب UID المدير. كل ما هو خارج `shadow19/lessons/` يظل خاضعًا لقواعد BLACK CHAT الموجودة.

## 4) طريقة النشر من التطبيق

1. افتح غرفة الإدارة.
2. سجّل الدخول إلى Firebase.
3. اكتب عنوان الدرس ووصفه، واختر ملف PDF أو EPUB أو TXT أو MP3 أو WAV أو M4A أو MP4 أو WebM (حتى 50MB).
4. اضغط **رفع الملف إلى السحابة** وانتظر وصول التقدم إلى 100%.
5. بعد نجاح الرفع فقط، اضغط **تصدير / نشر للمستخدمين**.
6. يظهر الملف في مكتبة الدروس المنشورة للمستخدمين المتصلين بالإنترنت.

الرفع ينشئ مسودة أولًا؛ لذلك لن تظهر للمستخدمين قبل ضغط زر النشر. إذا فشل حفظ بيانات الملف في Firestore، يحاول التطبيق حذف ملف Storage الذي رُفع حتى لا يترك ملفًا يتيمًا.

## 5) إشعار تحديث كود التطبيق

إشعار إصدار كود الموقع لا يُنشر عبر Firestore. من غرفة الإدارة افتح لوحة إصدار الموقع، واكتب رقمًا أحدث من `3.3.0`، وعنوانًا ورسالة، ثم اضغط **تنزيل ملف updates.json**. ارفع الملف الناتج مع **كل ملفات الإصدار الجديد** إلى جذر GitHub Pages أو الاستضافة. يفحص التطبيق هذا الملف عند التشغيل وكل دقيقتين أثناء فتحه ويعرض للمستخدم زر **تحديث الآن** أو **لاحقًا**. عند الضغط على «تحديث الآن» يطلب من Service Worker تفعيل النسخة الأحدث وإعادة تحميل ملفات الاستضافة. إشعار نظام الجهاز يظهر عند منح إذن الإشعارات. الإشعارات أثناء إغلاق التطبيق تحتاج إعداد Firebase Cloud Messaging (Web Push/VAPID) وخادم إرسال موثوق؛ هذا الإصدار لا يدّعي أن Push المغلق مفعّل.

رفع ملف ZIP إلى Firebase Storage لا يغيّر كود HTML أو JavaScript المنشور. Firebase مخصص لملفات الدروس الإضافية؛ تحديث كود التطبيق يتم من الاستضافة.

## ملاحظات تشغيلية

- قد تتطلب تهيئة Firestore أو Storage إكمال إعداد الفوترة أو اختيار خطة مناسبة وفق حالة مشروعك وسياسات Firebase الحالية.
- إذا ظهر `auth/operation-not-allowed`، فعّل Email/Password في Authentication.
- إذا ظهر `permission-denied` أو `storage/unauthorized`، راجع UID الذي وضعته في القواعد وتأكد أنك سجلت الدخول بالحساب نفسه.
- لا تنشر قواعد تسمح بالكتابة العامة (`allow write: if true`).
- لأن المشروع مشترك مع BLACK CHAT، راجع القواعد بعد الدمج وتأكد أن كل match block القديم ما زال موجودًا.


## 6) نشر الخلفيات والشعارات لكل المستخدمين

1. افتح محرر المظهر واختر الصورة مباشرة من الهاتف؛ لا يلزم كتابة رابط.
2. اضغط **حفظ كل التعديلات على جهازي** للاحتفاظ بها محليًا داخل IndexedDB بدل وضع Base64 كبير في LocalStorage.
3. لعرضها على كل الأجهزة، سجّل دخول Firebase بحساب المدير من لوحة رفع المحتوى، ثم اضغط **نشر الخلفية لجميع المستخدمين**.
4. الصورة تُضغط في المتصفح ثم تُرفع إلى `shadow19/visuals/`، ويُحفظ رابطها في `shadow19_site_settings/global`.
5. يجب إضافة قاعدتي Firestore وStorage أعلاه؛ من دون صلاحية قراءة المستند المنشور لن تتمكن أجهزة المستخدمين من جلب الخلفية.

اختيار صورة وحفظها محليًا لا يحتاج تسجيل دخول. النشر السحابي يحتاج حساب مدير Firebase. قفل `RA1213` وحده ليس حماية حسابات ولا يمنح صلاحية رفع إلى Firebase.

## 7) حدود التحديثات والإشعارات

- تحديث الدروس والإعدادات المنشورة في Firebase يصل للمستخدمين من مسارات البيانات السحابية دون استبدال ملفات الواجهة.
- تحديث HTML/CSS/JavaScript يتطلب رفع ملفات الإصدار الجديدة إلى جذر GitHub Pages/الاستضافة، وليس مجرد رفع ZIP إلى Storage. بعد رفع `updates.json` برقم أعلى يظهر التنبيه للمستخدمين عند فتح التطبيق أو أثناء بقائه مفتوحًا.
- إشعار النظام أثناء تشغيل الصفحة مدعوم بعد منح الإذن؛ الإشعار عندما يكون التطبيق مغلقًا يتطلب FCM Web Push مع VAPID وCloud Function أو خادم إرسال.
