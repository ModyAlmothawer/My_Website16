'use strict';

const STORAGE_KEYS = {
  completed: 'shadow19_completed_v1',
  theme: 'shadow19_theme_v1',
  reduced: 'shadow19_reduce_motion_v1'
};
const DEFAULT_WEATHER = { latitude: 30.0444, longitude: 31.2357, label: 'القاهرة — موقع افتراضي' };
const CISA_KEV_URL = 'https://raw.githubusercontent.com/CISAGov/kev-data/develop/known_exploited_vulnerabilities.json';
const NASA_EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=20';
let completedLessons = loadJSON(STORAGE_KEYS.completed, []);
let currentTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'green';
let dashboardMap = null;
let worldMap = null;
let nasaEvents = [];

const curriculum = [
  {
    number: '01', title: 'المستوى الأول: أساسيات الكمبيوتر والشبكات', subtitle: 'افهم الإنترنت قبل ما تفكر في الحماية أو الاختبار.', lessons: [
      { id: 'l1', title: 'يعني إيه هاكر؟ وأنواع الهاكرز', time: '12 دقيقة', blocks: [
        ['المعنى الصحيح', 'كلمة Hacker تصف شخصًا لديه فضول ومهارة تقنية لفهم الأنظمة وحل المشكلات بطرق غير تقليدية. الكلمة وحدها لا تعني مجرمًا. الحكم يكون على الإذن والهدف والأثر.'],
        ['الأنواع الأساسية', 'مختبر الاختراق الأخلاقي يعمل بتصريح ونطاق محدد ويكتب تقريرًا يساعد صاحب النظام على الإصلاح. المدافع الأمني يراقب الأنظمة ويمنع الحوادث ويستجيب لها. الباحث الأمني يدرس الثغرات ويبلغ عنها بمسؤولية. أما المهاجم غير المصرح به فيتجاوز الإذن ويعرّض خصوصية الآخرين وبياناتهم للخطر.'],
        ['القاعدة الذهبية', 'لا تختبر موقعًا أو شبكة أو حسابًا لمجرد أنك تستطيع الوصول إليه. تحتاج إلى إذن واضح من المالك، ونطاق مكتوب، ووقت محدد، وقواعد للتعامل مع البيانات.']
      ], example: 'مثال: فحص موقع تجريبي أنشأته على جهازك مسموح. تجربة كلمات مرور على حساب شخص آخر ليست تدريبًا أخلاقيًا.' },
      { id: 'l2', title: 'ما هو السيرفر والعميل؟', time: '10 دقائق', blocks: [
        ['Client / Server', 'العميل هو البرنامج الذي يطلب خدمة، مثل متصفح الهاتف. السيرفر هو جهاز أو برنامج يستقبل الطلبات ويعالجها ويرسل استجابة. قد يكون السيرفر جهازًا فعليًا أو آلة افتراضية أو خدمة سحابية.'],
        ['مثال رحلة فتح صفحة', 'تكتب عنوان الموقع في المتصفح؛ يبحث الجهاز عن عنوان IP؛ ينشئ اتصالًا مع الخادم؛ يرسل طلب HTTP أو HTTPS؛ يعيد الخادم HTML وCSS وJavaScript والصور؛ ثم يعرض المتصفح الصفحة. هذه الرحلة تحتوي مراحل عديدة يمكن تعلم حمايتها.'],
        ['مصطلحات مهمة', 'Hosting تعني استضافة ملفات أو خدمات. Domain هو اسم سهل القراءة يشير إلى عنوان. Web server مثل Nginx أو Apache يستقبل طلبات الويب. Database تخزن البيانات وتحتاج إلى صلاحيات ونسخ احتياطي وحماية.']
      ], example: 'افتح موقعًا عاديًا: هاتفك هو العميل، والسيرفر البعيد يقدم الصفحة. لا يعني ذلك أن السيرفر متاح لك لتجربة أوامر عليه.' },
      { id: 'l3', title: 'عنوان IP و IPv4 و IPv6', time: '14 دقيقة', blocks: [
        ['ما هو IP؟', 'عنوان بروتوكول الإنترنت هو مُعرّف منطقي لواجهة على شبكة IP. يستخدم لتوجيه الحزم بين الشبكات. لا يحدد دائمًا شخصًا بعينه، وقد يتغير أو يكون مشتركًا خلف راوتر أو NAT.'],
        ['IPv4', 'يتكون IPv4 من 32 بت، ويكتب عادة أربع خانات عشرية مثل 192.168.1.10. كل خانة تتراوح من 0 إلى 255. العناوين الخاصة الشائعة تشمل 10.0.0.0/8 و172.16.0.0/12 و192.168.0.0/16.'],
        ['IPv6', 'صُمم IPv6 بعناوين 128 بت، ويكتب في مجموعات سداسية عشرية مفصولة بنقطتين. مثال توضيحي: 2001:db8::10. النطاق 2001:db8::/32 مخصص للأمثلة والتوثيق.'],
        ['عام أم خاص؟', 'العنوان العام يمكن توجيهه على الإنترنت. العنوان الخاص يستخدم داخل الشبكات المحلية ولا يوجّه مباشرة عبر الإنترنت العام. عنوان 127.0.0.1 هو loopback ويشير إلى جهازك نفسه.']
      ], example: 'جرّب في أداة CIDR عنوان 192.168.1.10/24، وشاهد كيف تحسب الشبكة ونطاق العناوين.' },
      { id: 'l4', title: 'DNS وأسماء النطاقات', time: '11 دقيقة', blocks: [
        ['وظيفة DNS', 'نظام أسماء النطاقات يحوّل أسماء مثل example.com إلى سجلات تساعد الأجهزة على معرفة أين تتصل. هو نظام موزع هرمي وليس دفترًا واحدًا على جهاز واحد.'],
        ['أشهر السجلات', 'A يربط الاسم بعنوان IPv4. AAAA يربطه بعنوان IPv6. CNAME يعرّف اسمًا مستعارًا. MX يحدد خوادم البريد. TXT يحمل نصوص تحقق وسياسات مثل SPF وعمليات تحقق الخدمات. NS يحدد خوادم الأسماء المسؤولة عن النطاق.'],
        ['نقاط حماية', 'استخدم حسابًا محميًا لدى مسجل النطاق، وفعّل المصادقة متعددة العوامل، وراجع سجلات DNS دوريًا، ولا تنشر أسرارًا داخل TXT أو مستودعات عامة. DNSSEC يضيف توقيعًا للتحقق من سلامة بيانات DNS عند دعمه وتفعيله.']
      ], example: 'اسم النطاق ليس عنوان IP نفسه. قد يتغير عنوان الموقع بينما يبقى الاسم ثابتًا.' }
    ]
  },
  {
    number: '02', title: 'المستوى الثاني: بروتوكولات وأنظمة التشغيل', subtitle: 'تعرف على حركة البيانات وأساسيات Linux والويب.', lessons: [
      { id: 'l5', title: 'المنافذ والبروتوكولات TCP و UDP', time: '14 دقيقة', blocks: [
        ['ما هو المنفذ؟', 'رقم المنفذ يحدد خدمة أو نقطة اتصال داخل الجهاز، بينما عنوان IP يحدد الواجهة أو الجهاز على الشبكة. المنفذ ليس بابًا ماديًا، وإظهاره لا يعني بالضرورة وجود ثغرة.'],
        ['TCP', 'بروتوكول نقل يعتمد على الاتصال ويوفر ترتيب البيانات وإعادة إرسال ما يفقد منها. يستخدمه الويب التقليدي والبريد وخدمات أخرى.'],
        ['UDP', 'بروتوكول أبسط لا يضمن التسليم أو الترتيب بنفس طريقة TCP. تستخدمه تطبيقات مثل DNS في حالات كثيرة، والبث والألعاب والاتصالات الفورية بحسب تصميم الخدمة.'],
        ['أمثلة منافذ شائعة', '80 لـ HTTP و443 لـ HTTPS و22 لـ SSH و53 لـ DNS و25 لـ SMTP. هذه أمثلة تعليمية وليست قائمة كاملة؛ قد تعمل الخدمات على منافذ مختلفة.']
      ], example: 'تذكر: عنوان IP + بروتوكول النقل + رقم المنفذ يصفون وجهة اتصال بشكل أدق.' },
      { id: 'l6', title: 'كيف يعمل HTTP و HTTPS؟', time: '15 دقيقة', blocks: [
        ['Request / Response', 'HTTP بروتوكول لتبادل الطلبات والاستجابات. الطلب يحتوي طريقة مثل GET أو POST، ومسارًا، ورؤوسًا، وقد يحتوي جسمًا. الاستجابة تحتوي رمز حالة ورؤوسًا ومحتوى.'],
        ['HTTPS', 'HTTPS هو HTTP داخل اتصال محمي باستخدام TLS. يوفر تشفيرًا أثناء النقل، والتحقق من هوية الخادم عبر الشهادات، وسلامة البيانات أثناء انتقالها. لا يضمن وحده أن الموقع أمين أو خالٍ من الأخطاء.'],
        ['رموز الحالات', '2xx نجاح، 3xx إعادة توجيه، 4xx مشكلة في الطلب أو الصلاحيات، 5xx مشكلة في الخادم. الرمز 404 يعني أن المورد غير موجود على المسار المطلوب، و401 يتعلق بالمصادقة، و403 يعني أن الوصول مرفوض.']
      ], example: 'وجود HTTPS علامة مهمة لحماية الاتصال، لكنه لا يثبت أن المتجر أو الرسالة أو الرابط موثوق.' },
      { id: 'l7', title: 'مقدمة Linux والطرفية', time: '16 دقيقة', blocks: [
        ['ما هو Linux؟', 'Linux نواة نظام تشغيل تستخدمها توزيعات كثيرة مثل Ubuntu وDebian وFedora. الطرفية تتيح التعامل مع الملفات والعمليات والإعدادات بأوامر نصية.'],
        ['أوامر آمنة للتعلم', 'pwd يعرض المجلد الحالي. ls يعرض الملفات. cd يغير المجلد. mkdir ينشئ مجلدًا. cp ينسخ ملفًا. mv ينقل أو يعيد تسمية. cat يعرض محتوى ملف نصي. man يفتح دليل الأمر عند توفره.'],
        ['الصلاحيات', 'كل ملف له مالك ومجموعة وصلاحيات قراءة وكتابة وتنفيذ. لا تستخدم صلاحيات المدير أو sudo إلا عند فهم الأمر ومصدره. لا تنسخ أوامر مجهولة من الإنترنت إلى جهازك مباشرة.']
      ], example: 'أنشئ مجلد تدريب باسم lab، ثم ادخل إليه وأنشئ ملف notes.txt. مارس إدارة ملفاتك أنت فقط.' },
      { id: 'l8', title: 'المصادقة والجلسات والكوكيز', time: '13 دقيقة', blocks: [
        ['Authentication و Authorization', 'المصادقة تجيب: من أنت؟ أما التفويض فيجيب: ما الذي يسمح لك بفعله؟ تسجيل الدخول لا يجب أن يمنح كل المستخدمين الصلاحيات نفسها.'],
        ['الجلسات والكوكيز', 'قد يحتفظ الموقع بمعرّف جلسة داخل Cookie حتى يتذكر تسجيل دخولك بين الطلبات. يجب ضبط خصائص Secure وHttpOnly وSameSite بالشكل المناسب، وتجديد معرّف الجلسة عند تسجيل الدخول أو تغيير الامتيازات.'],
        ['MFA', 'المصادقة متعددة العوامل تجمع أكثر من نوع دليل، مثل كلمة مرور مع تطبيق رموز أو مفتاح أمان. تفعيلها يقلل أثر سرقة كلمة المرور، لكنه لا يلغي مخاطر التصيد أو سرقة الجلسة.']
      ], example: 'لا ترسل رمز التحقق لموظف دعم أو صديق. الرمز مخصص لإثبات هويتك في العملية التي بدأتَها.' }
    ]
  },
  {
    number: '03', title: 'المستوى الثالث: مبادئ الحماية والدفاع', subtitle: 'تعلّم كيف تقلل المخاطر وتكتشف الحوادث وتتعافى منها.', lessons: [
      { id: 'l9', title: 'مثلث CIA للسرية والسلامة والتوافر', time: '10 دقائق', blocks: [
        ['Confidentiality — السرية', 'حصر الاطلاع على البيانات في الأشخاص والأنظمة المصرح لهم. أمثلة الضوابط: التشفير، التحكم في الوصول، وتقليل البيانات المعروضة.'],
        ['Integrity — السلامة', 'الحفاظ على دقة البيانات ومنع التعديل غير المصرح به أو اكتشافه. تستخدم التواقيع الرقمية وعمليات التجزئة وسجلات التدقيق بحسب الحاجة.'],
        ['Availability — التوافر', 'بقاء الخدمة متاحة عند الحاجة. النسخ الاحتياطية، التكرار، خطط التعافي، ومراقبة السعة تساعد على تحقيق ذلك.']
      ], example: 'ملف طبي مشفر يحمي السرية؛ سجل تدقيق يوضح التعديلات يدعم السلامة؛ والنسخ الاحتياطي يدعم التوافر.' },
      { id: 'l10', title: 'كلمات المرور والتخزين الآمن', time: '13 دقيقة', blocks: [
        ['كلمة مرور قوية', 'الطول الفريد أهم من تعقيد شكلي قصير. استخدم كلمات مرور مختلفة لكل خدمة ومدير كلمات مرور موثوقًا. لا تعِد استخدام كلمة مرور البريد على مواقع أخرى.'],
        ['كيف تخزن المواقع كلمات المرور؟', 'لا ينبغي تخزين كلمة المرور كنص واضح أو باستخدام SHA-256 وحده. تخزن الأنظمة السليمة مشتقًا بطيئًا مخصصًا لكلمات المرور باستخدام Argon2id أو scrypt أو bcrypt أو PBKDF2 مع salt فريد وإعدادات تكلفة مناسبة.'],
        ['التسريب', 'عند الاشتباه في تسريب، غيّر كلمة المرور من الموقع الرسمي، وأنهِ الجلسات الأخرى، وراجع وسائل الاسترداد، وفعّل MFA. لا تدخل بياناتك في مواقع فحص مجهولة.']
      ], example: 'التجزئة ليست تشفيرًا قابلًا للعكس. أداة SHA-256 هنا للتعلم عن البصمات، وليست لتخزين كلمات المرور.' },
      { id: 'l11', title: 'التشفير والتجزئة والتوقيع الرقمي', time: '15 دقيقة', blocks: [
        ['التشفير', 'يحوّل البيانات إلى صيغة لا تُقرأ دون مفتاح مناسب. التشفير المتماثل يستخدم مفتاحًا واحدًا، وغير المتماثل يستخدم زوج مفاتيح عامة وخاصة.'],
        ['Hash', 'دالة التجزئة تنتج بصمة بطول ثابت من مدخلات مختلفة الطول. يجب أن تكون مقاومة للتصادم وصعبة العكس. SHA-256 مثال شائع لبصمة عامة، لكنه ليس بديلًا لخوارزميات تخزين كلمات المرور.'],
        ['التوقيع الرقمي', 'ينشأ التوقيع بالمفتاح الخاص ويُتحقق منه بالمفتاح العام. يساعد في إثبات مصدر الرسالة وسلامتها وفق افتراضات إدارة المفاتيح والخوارزمية.']
      ], example: 'غيّر حرفًا واحدًا في النص داخل أداة SHA-256 وشاهد كيف تتغير البصمة بشكل كبير.' },
      { id: 'l12', title: 'الجدار الناري والسجلات والمراقبة', time: '14 دقيقة', blocks: [
        ['Firewall', 'الجدار الناري يطبق قواعد تسمح أو تمنع حركة الشبكة وفق المصدر والوجهة والمنفذ والبروتوكول والسياق. يجب أن تكون القواعد محددة ومراجعة، لا مفتوحة بلا داعٍ.'],
        ['Logs', 'السجلات تسجل أحداث النظام والتطبيق والمصادقة والشبكة. اجمعها مركزيًا عند الحاجة، واضبط الوقت، وحدد مدة الاحتفاظ، واحمها من التعديل والوصول غير المصرح به.'],
        ['Monitoring و SIEM', 'المراقبة تبحث عن مؤشرات سلوك غير طبيعي. أدوات SIEM تجمع أحداثًا من مصادر متعددة وتساعد على الربط والتحقيق. التنبيه الجيد يحتاج قواعد دقيقة لتقليل الإنذارات الكاذبة.']
      ], example: 'جرّب محلل السجلات في التطبيق على نص تجريبي، ثم افهم كيف يساعدك تصنيف ERROR وWARN في بدء التحقيق.' }
    ]
  },
  {
    number: '04', title: 'المستوى الرابع: اختبار الاختراق الأخلاقي', subtitle: 'منهجية قانونية تبدأ بالإذن وتنتهي بتقرير وإصلاح.', lessons: [
      { id: 'l13', title: 'الإذن والنطاق وقواعد الاشتباك', time: '12 دقيقة', blocks: [
        ['قبل أي اختبار', 'احصل على موافقة مكتوبة من مالك النظام. حدد أسماء النطاقات وعناوين الشبكة والحسابات المسموح بها، والأنشطة الممنوعة، وفترة الاختبار، وجهة الاتصال عند الطوارئ.'],
        ['Scope / Out of Scope', 'النطاق يحدد ما يجوز اختباره. أي أصل غير مدرج يعتبر خارج النطاق حتى يثبت العكس. لا تتبع روابط إلى خدمات طرف ثالث أو بنية سحابية مشتركة دون تصريح صريح.'],
        ['قواعد الاشتباك', 'اتفق على حدود معدل الطلبات، واستخدام الحسابات التجريبية، وحماية البيانات، والتوقف الفوري عند ظهور أثر على مستخدم حقيقي أو خدمة إنتاجية.']
      ], example: 'في مختبر شخصي، اكتب وثيقة نطاق قصيرة: جهاز محلي واحد، تطبيق تجريبي، حسابات وهمية، ووقت اختبار محدد.' },
      { id: 'l14', title: 'مراحل تقييم الأمن', time: '14 دقيقة', blocks: [
        ['التخطيط', 'حدد الهدف والمالك والمخاطر وخطة التواصل وقواعد الاختبار. لا تبدأ بأدوات قبل أن تفهم ما الذي تختبره ولماذا.'],
        ['الفهم والجرد', 'اجمع معلومات عن أصولك المصرح بها: إصدارات البرامج، تدفق البيانات، الأدوار، الإعدادات، ونقاط الدخول الموثقة. استخدم توثيق النظام ولوحات الإدارة وسجلاتك.'],
        ['التحقق والتحليل', 'قارن الإعدادات بالممارسات الآمنة، وراجع التحديثات والصلاحيات والتحقق من المدخلات، واستخدم ماسحات معتمدة ضمن النطاق وبمعدل آمن. تحقق يدويًا من النتائج لتقليل الإيجابيات الكاذبة.'],
        ['التقرير وإعادة الاختبار', 'اكتب الأثر والدليل والشروط والإصلاح المقترح، ثم أعد الاختبار بعد الإصلاح. الهدف هو تقليل المخاطر لا مجرد جمع أسماء ثغرات.']
      ], example: 'التقرير الجيد يشرح أثر المشكلة على العمل، ولا يكتفي بذكر اسم ثغرة أو لقطة شاشة.' },
      { id: 'l15', title: 'مقدمة OWASP وأمن تطبيقات الويب', time: '16 دقيقة', blocks: [
        ['OWASP', 'مشروع OWASP مجتمع مفتوح ينتج إرشادات ومراجع لأمن التطبيقات. قائمة OWASP Top 10 توضح فئات مخاطر مهمة، لكنها ليست بديلًا عن تقييم شامل.'],
        ['فئات أخطاء شائعة', 'ضعف التحكم في الوصول، أخطاء التشفير، حقن المدخلات، التصميم غير الآمن، إعدادات خاطئة، ومكونات قديمة أو ضعيفة. تظهر هذه المشاكل عندما تغيب الضوابط أو لا تطبق باستمرار.'],
        ['كيف تحمي؟', 'تحقق من الصلاحيات في الخادم لكل طلب، استخدم استعلامات ذات معاملات، تحقق من المدخلات وفق السياق، اهرب المخرجات، حدّث المكونات، واختبر منطق العمل والجلسات.']
      ], example: 'تجربة Shadow_19 توضح لماذا يجب عرض مدخل المستخدم كنص باستخدام textContent بدل تفسيره كـ HTML.' },
      { id: 'l16', title: 'كتابة تقرير ثغرة احترافي', time: '11 دقيقة', blocks: [
        ['عناصر التقرير', 'ملخص تنفيذي، الأصل المتأثر، الإصدار أو الإعداد، خطوات إعادة إنتاج آمنة داخل النطاق، الأثر، درجة الخطورة مع تفسيرها، الأدلة المنقحة، والحل المقترح.'],
        ['حماية البيانات', 'لا تضع كلمات مرور أو رموز جلسات أو بيانات أشخاص في التقرير. اخفِ المعلومات الحساسة، وخزن الأدلة بمكان مشفر، وشاركها مع الأشخاص المحددين فقط.'],
        ['التواصل المسؤول', 'أبلغ المالك عبر قناة متفق عليها، امنحه تفاصيل كافية للإصلاح، وتجنب النشر قبل التنسيق وفق سياسة الإفصاح.']
      ], example: 'اكتب دائمًا ما الذي اختبرته وما الذي لم تختبره؛ وضّح حدود النتيجة ولا تبالغ في أثرها.' }
    ]
  },
  {
    number: '05', title: 'المستوى الخامس: موضوعات متقدمة', subtitle: 'مفاهيم مهمة لتطوير مهارات الدفاع والتصميم الآمن.', lessons: [
      { id: 'l17', title: 'أمن واجهات API', time: '13 دقيقة', blocks: [
        ['ما هي API؟', 'واجهة برمجة التطبيقات طريقة منظمة لتبادل البيانات والوظائف بين البرامج. غالبًا تستخدم HTTP وJSON، وقد تعتمد على رموز وصول أو OAuth.'],
        ['مخاطر مهمة', 'التحكم الضعيف في الوصول إلى الكائنات، الإفراط في كشف البيانات، غياب تحديد المعدل، سوء إدارة الرموز، والتحقق غير الكافي من المدخلات.'],
        ['ضوابط دفاعية', 'تحقق من الصلاحية لكل كائن ولكل فعل على الخادم، قلل البيانات المعادة، ضع حدودًا للمعدل والحجم، استخدم TLS، دوّر الأسرار، وسجل أحداثًا مفيدة دون تسجيل الرموز السرية.']
      ], example: 'إخفاء زر في الواجهة لا يمنع المستخدم من إرسال الطلب يدويًا؛ يجب فرض الصلاحية على الخادم.' },
      { id: 'l18', title: 'أمن السحابة والنسخ الاحتياطي', time: '12 دقيقة', blocks: [
        ['المسؤولية المشتركة', 'مقدم السحابة يؤمن أجزاء من البنية، والعميل يظل مسؤولًا عن إعدادات حسابه وبياناته وهوياته وفق نموذج الخدمة. اقرأ نموذج المسؤولية لكل خدمة.'],
        ['أخطاء شائعة', 'تخزين عام دون قصد، مفاتيح وصول مكشوفة، صلاحيات واسعة، سجلات غير مفعلة، ونسخ احتياطي غير مجرّب.'],
        ['نسخ احتياطي فعال', 'احتفظ بنسخ منفصلة ومشفرة، واختبر الاستعادة دوريًا. حدد RPO وRTO، أي مقدار فقد البيانات المقبول ووقت العودة المستهدف.']
      ], example: 'وجود ملف Backup لا يضمن إمكانية الاستعادة؛ الاختبار الفعلي هو الدليل.' }
    ]
  },
  {
    number: '06', title: 'المستوى السادس: الاحتراف والمسار المهني', subtitle: 'ابنِ مختبرك، وثّق عملك، واستمر في التعلم المسؤول.', lessons: [
      { id: 'l19', title: 'بناء مختبر منزلي آمن', time: '15 دقيقة', blocks: [
        ['العزل', 'استخدم أجهزة افتراضية أو حاويات منفصلة عن شبكتك الأساسية، وخذ لقطات استعادة قبل التجارب. لا تضع خدمات التدريب على الإنترنت العام بلا حماية.'],
        ['مكونات مناسبة', 'نظام Linux للتعلم، تطبيق ضعيف عمدًا داخل بيئة تدريب، جهاز مراقبة، وشبكة افتراضية داخلية. افصل الحسابات التجريبية عن حساباتك الحقيقية.'],
        ['إدارة المخاطر', 'حدّث برامج المضيف، لا تشارك مجلدات حساسة مع الآلات الافتراضية، وتأكد من أن الشبكة الافتراضية لا تسمح بخروج غير مقصود إلى أجهزة الآخرين.']
      ], example: 'ابدأ بتطبيق محلي تدريبي مثل OWASP Juice Shop على جهازك فقط واتبع تعليماته الرسمية.' },
      { id: 'l20', title: 'المراجع والشهادات والمهارات', time: '10 دقائق', blocks: [
        ['المهارات الأساسية', 'الشبكات، أنظمة التشغيل، البرمجة الأساسية، الويب، التوثيق، التفكير التحليلي، والتواصل المهني. لا توجد أداة واحدة تجعل صاحبها خبيرًا.'],
        ['مراجع مجانية', 'راجع OWASP للتطبيقات، NIST للأطر والإرشادات، CISA للتنبيهات، MITRE ATT&CK لفهم سلوكيات الخصوم دفاعيًا، ومواد Linux الرسمية للتعلم.'],
        ['بناء ملف أعمال', 'اعرض مختبرات قانونية، تقارير منزوعة البيانات الحساسة، شروحات، ومشاريع دفاعية. لا تنشر أسرارًا أو بيانات أشخاص أو نتائج من اختبارات غير مصرح بها.']
      ], example: 'مشروع صغير موثق مع شرح للضوابط ونتائج إعادة الاختبار أقوى من قائمة طويلة بأسماء أدوات.' }
    ]
  }
];

function loadJSON(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key) || 'null'); return value ?? fallback; }
  catch { return fallback; }
}
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function toast(message, type = '') {
  const region = document.getElementById('toastRegion');
  const item = document.createElement('div');
  item.className = `toast ${type}`;
  item.textContent = message;
  region.appendChild(item);
  window.setTimeout(() => item.remove(), 3600);
}
function setPage(pageName) {
  const target = document.getElementById(`page-${pageName}`);
  if (!target) return;
  document.querySelectorAll('.page').forEach((page) => page.classList.toggle('active', page === target));
  document.querySelectorAll('.nav-link').forEach((button) => button.classList.toggle('active', button.dataset.page === pageName));
  const activeLink = document.querySelector(`.nav-link[data-page="${pageName}"]`);
  document.getElementById('pageTitle').textContent = activeLink ? activeLink.textContent.trim() : 'Shadow_19';
  document.getElementById('sidebar').classList.remove('open');
  if (pageName === 'map') {
    window.setTimeout(() => { initWorldMap(); if (worldMap) worldMap.invalidateSize(); }, 80);
  }
  if (pageName === 'dashboard') window.setTimeout(() => { if (dashboardMap) dashboardMap.invalidateSize(); }, 80);
}
function openModal(title, content, kicker = 'SHADOW_19 MODULE') {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalKicker').textContent = kicker;
  document.getElementById('modalContent').innerHTML = content;
  document.getElementById('modalBackdrop').hidden = false;
  document.getElementById('closeModal').focus();
}
function closeModal() { document.getElementById('modalBackdrop').hidden = true; }

function renderAcademy() {
  const root = document.getElementById('academyLevels');
  root.innerHTML = curriculum.map((level) => {
    const done = level.lessons.filter((lesson) => completedLessons.includes(lesson.id)).length;
    return `<article class="level-card"><div class="level-head"><div class="level-no">${level.number}</div><div><h3>${escapeHTML(level.title)}</h3><p>${escapeHTML(level.subtitle)}</p></div><div class="level-progress">${done}/${level.lessons.length}</div></div><div class="lesson-list">${level.lessons.map((lesson, index) => {
      const isDone = completedLessons.includes(lesson.id);
      return `<button class="lesson-row ${isDone ? 'done' : ''}" data-lesson="${lesson.id}"><span class="lesson-index">${String(index + 1).padStart(2, '0')}</span><span class="lesson-title">${escapeHTML(lesson.title)}</span><span class="lesson-state">${isDone ? '✓ مكتمل' : lesson.time}</span></button>`;
    }).join('')}</div></article>`;
  }).join('');
  updateProgress();
}
function updateProgress() {
  const lessons = curriculum.flatMap((level) => level.lessons);
  const completed = lessons.filter((lesson) => completedLessons.includes(lesson.id)).length;
  const percent = Math.round((completed / lessons.length) * 100);
  document.getElementById('academyProgressText').textContent = `${percent}%`;
  document.getElementById('academyProgressBar').style.width = `${percent}%`;
  document.getElementById('statLessons').textContent = String(completed);
  document.getElementById('statLevel').textContent = String(Math.min(6, 1 + Math.floor(completed / 4))).padStart(2, '0');
  const next = lessons.find((lesson) => !completedLessons.includes(lesson.id)) || lessons[0];
  const box = document.getElementById('continueLearning');
  if (box) box.innerHTML = `<div><h4>${completed === lessons.length ? 'أكملت المسار الحالي!' : escapeHTML(next.title)}</h4><p>${completed === lessons.length ? 'راجع الدروس أو أعد التدريب.' : `الخطوة التالية • ${escapeHTML(next.time)}`}</p></div><button class="btn btn-secondary" data-lesson="${next.id}">${completed === lessons.length ? 'مراجعة' : 'متابعة'} ←</button>`;
}
function findLesson(id) {
  for (const level of curriculum) {
    const lesson = level.lessons.find((item) => item.id === id);
    if (lesson) return { level, lesson };
  }
  return null;
}
function openLesson(id) {
  const found = findLesson(id);
  if (!found) return;
  const { level, lesson } = found;
  const html = `<div class="lesson-meta"><span>LEVEL ${level.number}</span><span>${escapeHTML(lesson.time)}</span><span>${completedLessons.includes(id) ? 'COMPLETED' : 'IN PROGRESS'}</span></div>${lesson.blocks.map(([heading, body]) => `<h3>${escapeHTML(heading)}</h3><p>${escapeHTML(body)}</p>`).join('')}<div class="lesson-callout"><p><b>مثال عملي:</b> ${escapeHTML(lesson.example)}</p></div><p class="external-note">ملاحظة: هذا درس تعليمي. راجع توثيق الأدوات والمصادر الرسمية قبل تطبيق أي إعداد في بيئة فعلية.</p><div class="modal-actions"><button class="btn btn-primary" id="completeLesson" data-id="${id}">${completedLessons.includes(id) ? 'إلغاء علامة الاكتمال' : '✓ تعليم الدرس كمكتمل'}</button><button class="btn btn-ghost" id="closeLesson">إغلاق الدرس</button></div>`;
  openModal(lesson.title, html, `ACADEMY / LEVEL ${level.number}`);
  document.getElementById('completeLesson').addEventListener('click', () => {
    if (completedLessons.includes(id)) completedLessons = completedLessons.filter((item) => item !== id);
    else completedLessons.push(id);
    localStorage.setItem(STORAGE_KEYS.completed, JSON.stringify(completedLessons));
    renderAcademy();
    openLesson(id);
    toast('تم حفظ تقدمك على هذا الجهاز.', 'success');
  });
  document.getElementById('closeLesson').addEventListener('click', closeModal);
}

function showPasswordTool() {
  openModal('مولّد كلمات المرور', `<p class="result-note">يتم إنشاء كلمة المرور على جهازك باستخدام crypto.getRandomValues. لا تُرسل إلى أي خادم.</p><div class="tool-form"><label><span class="field-label">الطول: <b id="passLengthLabel">20</b></span><input class="text-field" id="passLength" type="range" min="12" max="64" value="20" style="direction:rtl;padding:0"></label><div class="tool-row"><label><span class="field-label">حروف كبيرة وصغيرة</span><select class="select-field" id="passLetters"><option value="all">كلاهما</option><option value="lower">صغيرة فقط</option><option value="upper">كبيرة فقط</option></select></label><label><span class="field-label">رموز وأرقام</span><select class="select-field" id="passExtras"><option value="both">أرقام ورموز</option><option value="numbers">أرقام فقط</option><option value="symbols">رموز فقط</option><option value="none">بدون</option></select></label></div><button class="btn btn-primary" id="generatePass">إنشاء كلمة مرور</button><div class="result-box" id="passwordResult">اضغط إنشاء</div><button class="btn btn-secondary" id="copyPass">نسخ</button></div>`, 'DEFENSIVE TOOL / PASSWORD');
  const length = document.getElementById('passLength');
  length.addEventListener('input', () => document.getElementById('passLengthLabel').textContent = length.value);
  document.getElementById('generatePass').addEventListener('click', () => {
    const sets = { lower: 'abcdefghijkmnopqrstuvwxyz', upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', numbers: '23456789', symbols: '!@#$%^&*()-_=+[]{}?' };
    const letters = document.getElementById('passLetters').value;
    const extras = document.getElementById('passExtras').value;
    let chars = letters === 'all' ? sets.lower + sets.upper : sets[letters];
    if (extras === 'both' || extras === 'numbers') chars += sets.numbers;
    if (extras === 'both' || extras === 'symbols') chars += sets.symbols;
    const random = new Uint32Array(Number(length.value));
    crypto.getRandomValues(random);
    const result = Array.from(random, (value) => chars[value % chars.length]).join('');
    document.getElementById('passwordResult').textContent = result;
  });
  document.getElementById('copyPass').addEventListener('click', () => copyText(document.getElementById('passwordResult').textContent));
}
function showHashTool() {
  openModal('أداة SHA-256', `<p class="result-note">تُحسب البصمة محليًا باستخدام واجهة Web Crypto. لا تستخدم SHA-256 وحده لتخزين كلمات المرور.</p><div class="tool-form"><label><span class="field-label">النص المراد تجزئته</span><textarea class="text-area" id="hashInput" placeholder="اكتب نصًا تجريبيًا هنا..."></textarea></label><button class="btn btn-primary" id="makeHash">حساب SHA-256</button><label><span class="field-label">البصمة الناتجة</span><div class="result-box" id="hashOutput">ستظهر البصمة هنا</div></label><button class="btn btn-secondary" id="copyHash">نسخ البصمة</button></div>`, 'DEFENSIVE TOOL / CRYPTO');
  document.getElementById('makeHash').addEventListener('click', async () => {
    const input = document.getElementById('hashInput').value;
    try {
      const bytes = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const result = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
      document.getElementById('hashOutput').textContent = result;
    } catch { toast('تعذر إنشاء البصمة. افتح الموقع عبر HTTPS أو localhost.', 'error'); }
  });
  document.getElementById('copyHash').addEventListener('click', () => copyText(document.getElementById('hashOutput').textContent));
}
function ipToInt(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) throw new Error('أدخل IPv4 صحيحًا مثل 192.168.1.10');
  return parts.reduce((value, part) => ((value << 8) | Number(part)) >>> 0, 0);
}
function intToIP(value) { return [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join('.'); }
function showSubnetTool() {
  openModal('محلل IPv4 / CIDR', `<p class="result-note">أداة حساب محلية لا تفحص الشبكة ولا ترسل أي طلبات.</p><div class="tool-form"><label><span class="field-label">عنوان IP مع Prefix</span><input class="text-field" id="cidrInput" value="192.168.1.10/24" placeholder="192.168.1.10/24"></label><button class="btn btn-primary" id="calcSubnet">احسب الشبكة</button><div class="result-box" id="subnetOutput">ستظهر النتائج هنا</div></div>`, 'NETWORK TOOL / IPV4');
  document.getElementById('calcSubnet').addEventListener('click', () => {
    try {
      const [ip, prefixText] = document.getElementById('cidrInput').value.trim().split('/');
      if (prefixText === undefined || !/^\d{1,2}$/.test(prefixText)) throw new Error('اكتب CIDR مثل /24');
      const prefix = Number(prefixText);
      if (prefix < 0 || prefix > 32) throw new Error('قيمة Prefix يجب أن تكون بين 0 و32');
      const address = ipToInt(ip);
      const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
      const network = (address & mask) >>> 0;
      const broadcast = (network | (~mask >>> 0)) >>> 0;
      const total = 2 ** (32 - prefix);
      const usable = prefix >= 31 ? total : Math.max(0, total - 2);
      const first = prefix >= 31 ? network : (network + 1) >>> 0;
      const last = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;
      const lines = [
        `Network:   ${intToIP(network)}/${prefix}`,
        `Netmask:   ${intToIP(mask)}`,
        `Broadcast: ${intToIP(broadcast)}`,
        `First IP:  ${intToIP(first)}`,
        `Last IP:   ${intToIP(last)}`,
        `Addresses: ${total.toLocaleString('en-US')}`,
        `Usable:    ${usable.toLocaleString('en-US')}`
      ];
      document.getElementById('subnetOutput').textContent = lines.join('\n');
    } catch (error) { document.getElementById('subnetOutput').textContent = error.message; }
  });
}
function showURLTool() {
  openModal('فاحص بنية الرابط', `<p class="result-note">الفحص محلي ولا يزور الرابط ولا يتحقق من سمعة النطاق. النتائج مؤشرات أولية وليست حكمًا بأن الرابط آمن.</p><div class="tool-form"><label><span class="field-label">الرابط المراد تحليله</span><input class="text-field" id="urlInput" placeholder="https://example.com/path"></label><button class="btn btn-primary" id="analyzeURL">تحليل الرابط</button><div class="result-box" id="urlOutput">أدخل رابطًا ثم اضغط تحليل</div></div>`, 'DEFENSIVE TOOL / URL');
  document.getElementById('analyzeURL').addEventListener('click', () => {
    const value = document.getElementById('urlInput').value.trim();
    try {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('يُقبل رابط HTTP أو HTTPS فقط.');
      const flags = [];
      if (url.protocol !== 'https:') flags.push('تحذير: الاتصال ليس HTTPS.');
      if (url.username || url.password) flags.push('تحذير: يحتوي الرابط على بيانات دخول مضمنة.');
      if (url.hostname.startsWith('xn--')) flags.push('ملاحظة: اسم النطاق بصيغة Punycode؛ افحص الأحرف المتشابهة بعناية.');
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname)) flags.push('ملاحظة: الوجهة عنوان IPv4 مباشر وليست اسم نطاق.');
      if (/(login|verify|account|wallet|password|update|secure)/i.test(url.pathname + url.search)) flags.push('ملاحظة: كلمات في المسار قد تظهر في روابط التصيد أيضًا، لكنها لا تثبت الخبث.');
      if (url.href.length > 180) flags.push('ملاحظة: الرابط طويل؛ افحصه قبل فتحه.');
      const output = [
        `Protocol: ${url.protocol}`,
        `Hostname: ${url.hostname}`,
        `Port: ${url.port || '(default)'}`,
        `Path: ${url.pathname}`,
        `Query parameters: ${Array.from(url.searchParams.keys()).length}`,
        `Fragment: ${url.hash || '(none)'}`,
        '',
        flags.length ? flags.join('\n') : 'لم تظهر المؤشرات البسيطة المحددة في هذه الأداة.'
      ];
      document.getElementById('urlOutput').textContent = output.join('\n');
    } catch (error) { document.getElementById('urlOutput').textContent = error.message || 'الرابط غير صالح.'; }
  });
}
function showBase64Tool() {
  openModal('Base64 Encoder / Decoder', `<p class="result-note">Base64 ترميز تمثيلي وليس تشفيرًا؛ لا تستخدمه لإخفاء كلمات المرور أو الأسرار.</p><div class="tool-form"><label><span class="field-label">النص</span><textarea class="text-area" id="b64Input" placeholder="اكتب النص هنا"></textarea></label><div class="tool-row"><button class="btn btn-primary" id="b64Encode">Encode</button><button class="btn btn-secondary" id="b64Decode">Decode</button></div><div class="result-box" id="b64Output">النتيجة</div><button class="btn btn-secondary" id="copyB64">نسخ النتيجة</button></div>`, 'UTILITY / BASE64');
  document.getElementById('b64Encode').addEventListener('click', () => {
    try { const bytes = new TextEncoder().encode(document.getElementById('b64Input').value); let binary = ''; bytes.forEach((byte) => binary += String.fromCharCode(byte)); document.getElementById('b64Output').textContent = btoa(binary); }
    catch { document.getElementById('b64Output').textContent = 'تعذر الترميز.'; }
  });
  document.getElementById('b64Decode').addEventListener('click', () => {
    try { const binary = atob(document.getElementById('b64Input').value.trim()); const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0)); document.getElementById('b64Output').textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { document.getElementById('b64Output').textContent = 'النص ليس Base64 صالحًا أو لا يمثل UTF-8.'; }
  });
  document.getElementById('copyB64').addEventListener('click', () => copyText(document.getElementById('b64Output').textContent));
}
function showLogTool() {
  openModal('محلل السجلات البسيط', `<p class="result-note">الصق سجلات تجريبية أو سجلات تملك حق الاطلاع عليها. عالج أو احذف أي بيانات شخصية أو رموز وصول قبل المشاركة.</p><div class="tool-form"><label><span class="field-label">نص السجلات</span><textarea class="text-area" id="logInput" placeholder="2026-12-24 INFO app started\n2026-12-24 WARN retry requested\n2026-12-24 ERROR database unavailable"></textarea></label><button class="btn btn-primary" id="analyzeLogs">تحليل السجلات</button><div class="result-box" id="logOutput">ستظهر الإحصائيات هنا</div></div>`, 'DEFENSIVE TOOL / LOGS');
  document.getElementById('analyzeLogs').addEventListener('click', () => {
    const lines = document.getElementById('logInput').value.split(/\r?\n/).filter((line) => line.trim());
    const count = (pattern) => lines.filter((line) => pattern.test(line)).length;
    document.getElementById('logOutput').textContent = [
      `Total lines: ${lines.length}`,
      `ERROR / CRITICAL: ${count(/\b(error|critical|fatal)\b/i)}`,
      `WARNING: ${count(/\b(warn|warning)\b/i)}`,
      `INFO: ${count(/\b(info|notice)\b/i)}`,
      `AUTH FAILURE: ${count(/(failed login|authentication failed|invalid password|unauthorized)/i)}`,
      `HTTP 4xx / 5xx: ${count(/\b[45]\d\d\b/)}`
    ].join('\n');
  });
}
function copyText(text) {
  if (!text || text === 'ستظهر النتيجة هنا' || text === 'ستظهر البصمة هنا') return toast('لا توجد نتيجة لنسخها.', 'error');
  navigator.clipboard?.writeText(text).then(() => toast('تم النسخ.', 'success')).catch(() => toast('تعذر النسخ؛ حدد النص وانسخه يدويًا.', 'error'));
}
function openTool(name) {
  const tools = { password: showPasswordTool, hash: showHashTool, subnet: showSubnetTool, url: showURLTool, base64: showBase64Tool, logs: showLogTool };
  if (tools[name]) tools[name]();
}
function openLab(name) {
  if (name === 'password') return showPasswordTool();
  if (name === 'hash') return showHashTool();
  if (name === 'subnet') return showSubnetTool();
  if (name === 'xss') {
    openModal('مختبر التعامل الآمن مع مدخلات الويب', `<p class="result-note">اكتب نصًا تجريبيًا. ستعرضه الأداة كنص حرفي باستخدام textContent، ولن تفسره كـ HTML أو تنفذ JavaScript.</p><div class="tool-form"><label><span class="field-label">مدخل المستخدم</span><textarea class="text-area" id="safeInput" placeholder="اكتب أي نص أو وسم HTML للتجربة"></textarea></label><button class="btn btn-primary" id="renderSafe">عرض آمن</button><div><span class="field-label">النتيجة (Text Only)</span><div class="result-box" id="safePreview" style="font-family:var(--arabic);direction:rtl;text-align:right"></div></div><div class="lesson-callout"><p>في تطبيق ويب حقيقي: استخدم واجهات آمنة مثل textContent للنصوص، ووسائل ترميز مناسبة للسياق، وسياسة CSP مدروسة. لا تعتمد على فلتر كلمات بسيط.</p></div></div>`, 'LOCAL WEB LAB / SAFE OUTPUT');
    document.getElementById('renderSafe').addEventListener('click', () => { document.getElementById('safePreview').textContent = document.getElementById('safeInput').value; });
    return;
  }
}

function applyTheme(theme) {
  const valid = ['green', 'blue', 'red', 'amber'].includes(theme) ? theme : 'green';
  currentTheme = valid;
  document.documentElement.dataset.theme = valid;
  localStorage.setItem(STORAGE_KEYS.theme, valid);
  document.querySelectorAll('.theme-choice').forEach((button) => button.classList.toggle('selected', button.dataset.theme === valid));
}
function updateClock() {
  const now = new Date();
  document.getElementById('clock').textContent = now.toLocaleTimeString('en-GB', { hour12: false });
  document.getElementById('dateLine').textContent = now.toLocaleDateString('ar-EG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function weatherDescription(code) {
  if (code === 0) return ['سماء صافية', '☀'];
  if ([1, 2].includes(code)) return ['غائم جزئيًا', '⛅'];
  if (code === 3) return ['غائم', '☁'];
  if ([45, 48].includes(code)) return ['شبورة / ضباب', '≋'];
  if ([51, 53, 55, 56, 57].includes(code)) return ['رذاذ', '☂'];
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ['أمطار', '☂'];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ['ثلوج', '❄'];
  if ([95, 96, 99].includes(code)) return ['عواصف رعدية', 'ϟ'];
  return ['حالة جوية متغيرة', '☁'];
}
async function loadWeather(latitude = DEFAULT_WEATHER.latitude, longitude = DEFAULT_WEATHER.longitude, label = DEFAULT_WEATHER.label) {
  document.getElementById('weatherLocation').textContent = label;
  document.getElementById('weatherCondition').textContent = 'جارٍ تحديث البيانات...';
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`;
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Weather API unavailable');
    const data = await response.json();
    const current = data.current;
    const [description, icon] = weatherDescription(current.weather_code);
    document.getElementById('weatherTemp').textContent = `${Math.round(current.temperature_2m)}°`;
    document.getElementById('weatherCondition').textContent = description;
    document.getElementById('weatherIcon').textContent = icon;
    document.getElementById('weatherHumidity').textContent = `${current.relative_humidity_2m}%`;
    document.getElementById('weatherWind').textContent = `${Math.round(current.wind_speed_10m)} km/h`;
    document.getElementById('weatherFeels').textContent = `${Math.round(current.apparent_temperature)}°`;
    document.getElementById('weatherUpdated').textContent = `تحديث: ${new Date(current.time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`;
  } catch {
    document.getElementById('weatherCondition').textContent = 'تعذر تحميل الطقس؛ تحقق من الاتصال.';
    document.getElementById('weatherUpdated').textContent = 'لا توجد بيانات حالية';
  }
}
function locateWeather() {
  if (!navigator.geolocation) return toast('المتصفح لا يدعم تحديد الموقع.', 'error');
  toast('بانتظار إذن الموقع من المتصفح...');
  navigator.geolocation.getCurrentPosition(
    (position) => loadWeather(position.coords.latitude, position.coords.longitude, 'موقعك الحالي'),
    () => toast('لم يتم الحصول على الموقع. استمر باستخدام الموقع الافتراضي.', 'error'),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
}
function initLeafletMap(containerId, options = {}) {
  if (!window.L) {
    const container = document.getElementById(containerId);
    if (container) container.innerHTML = '<div class="empty-state">تعذر تحميل مكتبة الخريطة. تحقق من الاتصال بالإنترنت.</div>';
    return null;
  }
  const map = L.map(containerId, { scrollWheelZoom: false, worldCopyJump: true }).setView([22, 15], options.zoom || 2);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);
  return map;
}
function initDashboardMap() {
  if (dashboardMap) return;
  dashboardMap = initLeafletMap('dashboardMap', { zoom: 1.5 });
  if (dashboardMap) addNASAEventsToMap(dashboardMap, true);
}
function initWorldMap() {
  if (worldMap) return;
  worldMap = initLeafletMap('worldMap', { zoom: 2 });
  if (worldMap) addNASAEventsToMap(worldMap, false);
}
function firstCoordinate(value) {
  if (!Array.isArray(value)) return null;
  if (value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') return [value[1], value[0]];
  for (const child of value) { const found = firstCoordinate(child); if (found) return found; }
  return null;
}
function eventCoordinate(event) {
  const geometry = Array.isArray(event.geometry) ? event.geometry[event.geometry.length - 1] : null;
  if (!geometry) return null;
  return firstCoordinate(geometry.coordinates);
}
function addNASAEventsToMap(map, compact) {
  if (!map || !nasaEvents.length) return;
  map.eachLayer((layer) => { if (layer instanceof L.CircleMarker) map.removeLayer(layer); });
  nasaEvents.forEach((event) => {
    const coords = eventCoordinate(event);
    if (!coords) return;
    const category = event.categories?.[0]?.title || 'حدث طبيعي';
    const date = event.geometry?.at(-1)?.date || '';
    const marker = L.circleMarker(coords, { radius: compact ? 5 : 7, color: '#ffbc67', weight: 1, fillColor: '#ffbc67', fillOpacity: .85 });
    marker.bindPopup(`<b>${escapeHTML(event.title)}</b><br>${escapeHTML(category)}<br>${escapeHTML(date ? new Date(date).toLocaleDateString('ar-EG') : 'تاريخ غير متاح')}<br><a href="${escapeHTML(event.link || 'https://eonet.gsfc.nasa.gov/') }" target="_blank" rel="noopener">تفاصيل المصدر ↗</a>`);
    marker.addTo(map);
  });
}
async function loadNASAEvents() {
  const statusNodes = ['worldMapStatus', 'mapEventCount'].map((id) => document.getElementById(id)).filter(Boolean);
  statusNodes.forEach((node) => node.textContent = 'جارٍ جلب بيانات NASA...');
  try {
    const response = await fetch(NASA_EONET_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error('NASA EONET unavailable');
    const data = await response.json();
    nasaEvents = Array.isArray(data.events) ? data.events : [];
    ['dashboardMap', 'worldMap'].forEach((id) => {
      const map = id === 'dashboardMap' ? dashboardMap : worldMap;
      if (map) addNASAEventsToMap(map, id === 'dashboardMap');
    });
    const pointCount = nasaEvents.filter(eventCoordinate).length;
    if (document.getElementById('mapEventCount')) document.getElementById('mapEventCount').textContent = `${nasaEvents.length} حدث مفتوح • ${pointCount} موقع على الخريطة`;
    if (document.getElementById('worldMapStatus')) document.getElementById('worldMapStatus').textContent = `${nasaEvents.length} حدث من NASA EONET`;
    renderNASAFeed();
  } catch {
    statusNodes.forEach((node) => node.textContent = 'تعذر تحميل بيانات NASA.');
    const nasaFeed = document.getElementById('nasaFeed');
    if (nasaFeed) nasaFeed.innerHTML = '<div class="empty-state">لا يمكن الوصول إلى مصدر NASA الآن. حاول التحديث لاحقًا.</div>';
  }
}
function renderNASAFeed() {
  const root = document.getElementById('nasaFeed');
  if (!root) return;
  const list = nasaEvents.slice(0, 6);
  root.innerHTML = list.length ? list.map((event) => {
    const category = event.categories?.[0]?.title || 'حدث طبيعي';
    const date = event.geometry?.at(-1)?.date || '';
    return `<article class="feed-item"><strong>${escapeHTML(event.title)}</strong><small>${escapeHTML(category)}${date ? ` • ${escapeHTML(new Date(date).toLocaleDateString('ar-EG'))}` : ''}</small><a href="${escapeHTML(event.link || 'https://eonet.gsfc.nasa.gov/') }" target="_blank" rel="noopener noreferrer">عرض الحدث ↗</a></article>`;
  }).join('') : '<div class="empty-state">لا توجد أحداث مفتوحة في الاستجابة الحالية.</div>';
}
async function loadKEV() {
  const targets = ['kevFeed', 'dashboardThreats'].map((id) => document.getElementById(id)).filter(Boolean);
  try {
    const response = await fetch(CISA_KEV_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error('CISA KEV unavailable');
    const data = await response.json();
    const vulnerabilities = Array.isArray(data.vulnerabilities) ? data.vulnerabilities : [];
    renderKEV(vulnerabilities);
  } catch {
    targets.forEach((node) => node.innerHTML = '<div class="empty-state">تعذر تحميل كتالوج CISA. يمكنك فتح المصدر الرسمي مباشرة.</div><a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noopener">كتالوج CISA الرسمي ↗</a>');
  }
}
function renderKEV(vulnerabilities) {
  const sorted = [...vulnerabilities].sort((a, b) => String(b.dateAdded || '').localeCompare(String(a.dateAdded || '')));
  const makeItems = (items) => items.length ? items.map((item) => `<article class="feed-item"><strong>${escapeHTML(item.cveID || 'CVE غير محدد')} — ${escapeHTML(item.vulnerabilityName || item.product || 'ثغرة مسجلة')}</strong><small>${escapeHTML(item.vendorProject || '')}${item.product ? ` • ${escapeHTML(item.product)}` : ''} • ${escapeHTML(item.dateAdded || '')}</small><small>${escapeHTML(item.shortDescription || '')}</small><a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noopener noreferrer">راجع سجل CISA ↗</a></article>`).join('') : '<div class="empty-state">لا توجد عناصر متاحة.</div>';
  const kevRoot = document.getElementById('kevFeed');
  const dashRoot = document.getElementById('dashboardThreats');
  if (kevRoot) kevRoot.innerHTML = makeItems(sorted.slice(0, 10));
  if (dashRoot) dashRoot.innerHTML = makeItems(sorted.slice(0, 3));
}
async function refreshFeeds() {
  await Promise.all([loadKEV(), loadNASAEvents()]);
  toast('تم طلب تحديث المصادر العامة.', 'success');
}
async function enableNotifications() {
  if (!('Notification' in window)) return toast('المتصفح لا يدعم إشعارات الويب.', 'error');
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    new Notification('Shadow_19', { body: 'تم تفعيل الإشعارات على هذا الجهاز.' });
    toast('تم تفعيل الإشعارات.', 'success');
  } else toast('لم يتم منح إذن الإشعارات.', 'error');
}
function resetProgress() {
  if (!window.confirm('هل تريد إعادة ضبط الدروس المكتملة على هذا الجهاز؟')) return;
  completedLessons = [];
  localStorage.removeItem(STORAGE_KEYS.completed);
  renderAcademy();
  toast('تمت إعادة ضبط التقدم.', 'success');
}
function wireEvents() {
  document.addEventListener('click', (event) => {
    const pageButton = event.target.closest('[data-page]');
    if (pageButton) return setPage(pageButton.dataset.page);
    const gotoButton = event.target.closest('[data-goto]');
    if (gotoButton) return setPage(gotoButton.dataset.goto);
    const lessonButton = event.target.closest('[data-lesson]');
    if (lessonButton) return openLesson(lessonButton.dataset.lesson);
    const toolButton = event.target.closest('[data-tool]');
    if (toolButton) return openTool(toolButton.dataset.tool);
    const labButton = event.target.closest('[data-lab]');
    if (labButton) return openLab(labButton.dataset.lab);
    const themeButton = event.target.closest('[data-theme]');
    if (themeButton) return applyTheme(themeButton.dataset.theme);
  });
  document.getElementById('menuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('closeModal').addEventListener('click', closeModal);
  document.getElementById('modalBackdrop').addEventListener('click', (event) => { if (event.target.id === 'modalBackdrop') closeModal(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeModal(); });
  document.getElementById('locateWeather').addEventListener('click', locateWeather);
  document.getElementById('refreshFeeds').addEventListener('click', refreshFeeds);
  document.getElementById('refreshMap').addEventListener('click', loadNASAEvents);
  document.getElementById('notifyBtn').addEventListener('click', enableNotifications);
  document.getElementById('enableNotifications').addEventListener('click', enableNotifications);
  document.getElementById('themeQuickBtn').addEventListener('click', () => {
    const themes = ['green', 'blue', 'red', 'amber'];
    applyTheme(themes[(themes.indexOf(currentTheme) + 1) % themes.length]);
    toast('تم تغيير الثيم.', 'success');
  });
  document.getElementById('reduceMotion').addEventListener('change', (event) => {
    document.body.classList.toggle('reduce-motion', event.target.checked);
    localStorage.setItem(STORAGE_KEYS.reduced, String(event.target.checked));
  });
  document.getElementById('resetProgress').addEventListener('click', resetProgress);
}
function initialize() {
  applyTheme(currentTheme);
  const reduced = localStorage.getItem(STORAGE_KEYS.reduced) === 'true';
  document.getElementById('reduceMotion').checked = reduced;
  document.body.classList.toggle('reduce-motion', reduced);
  wireEvents();
  renderAcademy();
  updateClock();
  window.setInterval(updateClock, 1000);
  loadWeather();
  initDashboardMap();
  loadNASAEvents();
  loadKEV();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => console.info('Service worker registration unavailable.'));
  }
}

document.addEventListener('DOMContentLoaded', initialize);
