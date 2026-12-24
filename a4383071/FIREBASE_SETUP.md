# إعداد Firebase لمكتبة Shadow_19 السحابية

هذه النسخة تستخدم مشروع Firebase الحالي `black-chat-ai` الذي زوّدني صاحبه بإعدادات Web App الخاصة به. بيانات Shadow_19 منفصلة منطقيًا عن BLACK CHAT عبر المسارات التالية:

- Firestore collection: `shadow19_lessons`
- Firestore collection: `shadow19_updates`
- Storage prefix: `shadow19/lessons/`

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

match /shadow19_updates/{updateId} {
  allow read: if resource.data.published == true || isShadowAdmin();
  allow create: if isShadowAdmin()
    && request.resource.data.app == "SHADOW_19";
  allow update: if isShadowAdmin()
    && resource.data.app == "SHADOW_19"
    && request.resource.data.app == "SHADOW_19";
  allow delete: if isShadowAdmin();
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

## 5) إشعار التحديث الاختياري

في لوحة إدارة الإصدار، اكتب رقمًا أحدث من الإصدار الحالي `3.1.0` (النسخة الافتراضية المقترحة `3.1.1`)، واكتب العنوان وملاحظات التحديث، ثم اضغط **نشر إشعار التحديث للمستخدمين**. سيظهر للمستخدم خيار **تحديث الآن** أو **لاحقًا**.

هذا الزر ينشر **إشعارًا** إلى Firestore. تحديث كود الموقع نفسه يحتاج أولًا رفع ملفات الإصدار الجديد إلى GitHub Pages أو الاستضافة. بعد نشر الملفات، يساعد زر «تحديث الآن» على مسح ذاكرة التطبيق القديمة وإعادة تحميل الموقع. Firebase لا يحوّل رسالة الإشعار وحدها إلى إصدار جديد من ملفات HTML/JS.

## ملاحظات تشغيلية

- قد تتطلب تهيئة Firestore أو Storage إكمال إعداد الفوترة أو اختيار خطة مناسبة وفق حالة مشروعك وسياسات Firebase الحالية.
- إذا ظهر `auth/operation-not-allowed`، فعّل Email/Password في Authentication.
- إذا ظهر `permission-denied` أو `storage/unauthorized`، راجع UID الذي وضعته في القواعد وتأكد أنك سجلت الدخول بالحساب نفسه.
- لا تنشر قواعد تسمح بالكتابة العامة (`allow write: if true`).
- لأن المشروع مشترك مع BLACK CHAT، راجع القواعد بعد الدمج وتأكد أن كل match block القديم ما زال موجودًا.
