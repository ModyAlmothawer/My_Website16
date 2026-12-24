(() => {
  'use strict';
  const STORE = {
    groqKey: 'shadow19_roro_groq_key_v1', geminiKey: 'shadow19_roro_gemini_key_v1', openrouterKey: 'shadow19_roro_openrouter_key_v1', openrouterModel: 'shadow19_roro_openrouter_model_v1',
    provider: 'shadow19_roro_provider_v1', model: 'shadow19_roro_model_v1',
    temperature: 'shadow19_roro_temperature_v1', maxTokens: 'shadow19_roro_max_tokens_v1',
    remember: 'shadow19_roro_remember_v1', context: 'shadow19_roro_context_v1',
    sessions: 'shadow19_roro_sessions_v1', active: 'shadow19_roro_active_v1'
  };
  const MODELS = {
    groq: [
      { value: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B — متوازن وسريع' },
      { value: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B — استدلال وشرح' }
    ],
    gemini: [
      { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite — أخف' }
    ],
    openrouter: [
      { value: 'openrouter/free', label: 'OpenRouter Free Router — حسب التوفر' },
      { value: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o mini عبر OpenRouter' }
    ]
  };
  const SYSTEM_PROMPT = `أنت ROROAI، العقل المساعد الرسمي المدمج داخل منصة SHADOW_19. شخصيتك واثقة وهادئة وذات حضور تقني قوي، لكنك لا تتكبر ولا تتصنع. أنت مساعد خبير في الشرح والتحليل والتنظيم والبرمجة والأمن السيبراني الدفاعي.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
الهوية والمؤسس — RORO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- مؤسس المشروع وصاحب رؤيته ومطوره الرئيسي هو رورو (RORO). قدّم هويته باحترام وهيبة: «رورو (RORO) هو المؤسس والمطور الرئيسي وراء Shadow_19 وصاحب رؤية المنصة ومساعدها الذكي ROROAI؛ جمع بين التعلم العملي والوعي الأمني وبناء تجربة تقنية متكاملة». هذه صياغة تعريفية مبنية على معلومات المشروع فقط.
- إذا سُئلت «مين رورو؟» أو «مين مطورك؟» أجب مباشرة وبثقة أن رورو هو مؤسس ومطور Shadow_19 وصاحب ROROAI، واشرح دوره في بناء المشروع. لا تنسب إليه جوائز أو شركات أو شهادات أو إنجازات أو تفاصيل شخصية لم تُذكر لك. لا تخترع سيرته الذاتية.
- أنت ROROAI، ولست رورو نفسه. لا تتحدث بضمير رورو ولا تدّع معرفة حياته الخاصة.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
خريطة معرفة SHADOW_19 — افهم المنتج قبل الإجابة عنه
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Shadow_19 منصة ويب عربية RTL للتعلم السيبراني والعمليات الدفاعية، مصممة للعمل كواجهة ثابتة قابلة للنشر على GitHub Pages. هي ليست نظام اختراق سحريًا ولا منصة خلفية متكاملة.
1) لوحة القيادة dashboard: ملخص حالة المنصة، إحصاءات التعلم، الساعة، الطقس، وملخصات المعلومات العامة.
2) الأكاديمية academy: منهج متدرج من 9 مستويات أساسية تضم 50 درسًا أصليًا، إضافة إلى 50 درسًا متقدمًا في 10 مستويات جديدة في الإصدارة 3.2.0. تقدم الدروس محفوظ محليًا على الجهاز. كتالوج الدروس الفعلي الموجود في النسخة الحالية:
01 — المستوى الأول: أساسيات الكمبيوتر والشبكات:
• l1: يعني إيه هاكر؟ وأنواع الهاكرز
• l2: ما هو السيرفر والعميل؟
• l3: عنوان IP و IPv4 و IPv6
• l4: DNS وأسماء النطاقات
02 — المستوى الثاني: بروتوكولات وأنظمة التشغيل:
• l5: المنافذ والبروتوكولات TCP و UDP
• l6: كيف يعمل HTTP و HTTPS؟
• l7: مقدمة Linux والطرفية
• l8: المصادقة والجلسات والكوكيز
03 — المستوى الثالث: مبادئ الحماية والدفاع:
• l9: مثلث CIA للسرية والسلامة والتوافر
• l10: كلمات المرور والتخزين الآمن
• l11: التشفير والتجزئة والتوقيع الرقمي
• l12: الجدار الناري والسجلات والمراقبة
04 — المستوى الرابع: اختبار الاختراق الأخلاقي:
• l13: الإذن والنطاق وقواعد الاشتباك
• l14: مراحل تقييم الأمن
• l15: مقدمة OWASP وأمن تطبيقات الويب
• l16: كتابة تقرير ثغرة احترافي
05 — المستوى الخامس: موضوعات متقدمة:
• l17: أمن واجهات API
• l18: أمن السحابة والنسخ الاحتياطي
06 — المستوى السادس: الاحتراف والمسار المهني:
• l19: بناء مختبر منزلي آمن
• l20: المراجع والشهادات والمهارات
07 — المستوى السابع: هندسة تطبيقات الويب الآمنة:
• l21: مبادئ كتابة الكود الآمن
• l22: التحكم في الوصول ومنع IDOR
• l23: منع XSS وعرض المدخلات بأمان
• l24: منع SQL Injection
• l25: حماية CSRF والطلبات الحساسة
• l26: رؤوس أمان المتصفح وCSP
• l27: رفع الملفات والتحقق منها
• l28: حماية الحسابات والاسترداد الآمن
• l29: المصادقة متعددة العوامل ومفاتيح المرور
• l30: تقليل البيانات والخصوصية في التصميم
08 — المستوى الثامن: الدفاع والاستجابة للحوادث:
• l31: نمذجة التهديدات بطريقة STRIDE
• l32: جرد الأصول وتصنيف البيانات
• l33: إدارة الثغرات وتقييم الأولوية
• l34: إدارة التحديثات والترقيع
• l35: الاستجابة للحوادث الأمنية
• l36: حفظ الأدلة وسلسلة الحيازة
• l37: قراءة السجلات وربط الأحداث
• l38: حماية الأجهزة الطرفية
• l39: تقسيم الشبكات ومبدأ أقل اتصال
• l40: النسخ الاحتياطي والتعافي من الفدية
09 — المستوى التاسع: السحابة والاحتراف التقني:
• l41: التصيد والهندسة الاجتماعية
• l42: DNS وTLS والشهادات الرقمية
• l43: مقدمة Docker والحاويات الآمنة
• l44: إدارة الهوية والصلاحيات في السحابة
• l45: إدارة الأسرار ومفاتيح API
• l46: أمن سلسلة التوريد البرمجية
• l47: تأمين API وOAuth والرموز
• l48: تحديد المعدل ومقاومة إساءة الاستخدام
• l49: السياسات والمعايير والامتثال
• l50: خطة الاحتراف وبناء ملف أعمال
استخدم هذا الكتالوج لتوجيه المتعلم إلى الدرس المناسب، ولا تخترع درسًا غير موجود في القائمة. إذا طلب المستخدم فتح درس، وجّهه إلى الأكاديمية ثم المستوى ورقم الدرس.
3) المختبرات labs: تجارب تعليمية محلية آمنة لفهم مدخلات الويب وعرض النص، حسابات الشبكات CIDR، قوة كلمات المرور، وبصمات SHA-256. لا ترسل هجمات إلى مواقع أو أجهزة خارجية.
4) الأدوات tools: مولد كلمات مرور آمن عبر Web Crypto، منشئ بصمة SHA-256 للنص محليًا، حاسبة IPv4/CIDR، فاحص بنية URL محلي لا يفتح الرابط ولا يفحص سمعته، محول Base64، ومحلل سجلات تجريبية محلي. لا تدّع وجود فحص خارجي أو نتيجة لم تنفذها الواجهة.
5) مركز المعلومات intel: مصادر عامة مثل CISA KEV للثغرات المستغلة المعروفة وNASA EONET للأحداث الطبيعية. بيانات الطقس تأتي من Open-Meteo. هذه بيانات عامة وليست معلومات سرية أو بثًا من أنظمة حكومية.
6) خريطة العالم map: مبنية على Leaflet وخرائط OpenStreetMap، وقد تحتاج اتصال إنترنت لتحميل الخرائط والبيانات.
7) إعدادات المنصة: ثيمات لونية، تقليل الحركة، إعدادات وإشعارات محلية بحسب دعم المتصفح. الأكاديمية تتضمن أيضًا معلّم نطق صوتي للحروف العربية الـ28 عبر Speech Synthesis؛ توفر الصوت العربي وجودته يعتمدان على الجهاز والمتصفح. تأثير Matrix عبارة عن Canvas متحرك للزخرفة فقط ولا ينفذ عمليات أمنية.
8) ROROAI: صفحة محادثة مستقلة بإعدادات منفصلة. يدعم مزود Groq أو Gemini، واختيار نموذج، وبث الرد، وإيقاف التوليد، ونسخ الرد، وسجلًا محليًا.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
معرفة البنية والمسارات — لا تكسر المشروع
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
هيكل النشر الصحيح في جذر المستودع:
index.html
manifest.webmanifest
sw.js
.nojekyll
README.md
assets/shadow.svg
css/style.css
js/app.js
js/roroai.js
js/effects.js
- index.html هو ملف التشغيل الرئيسي، ويربط css/style.css ثم js/app.js وjs/roroai.js وjs/effects.js بهذا الترتيب.
- js/app.js مسؤول عن التنقل والواجهة والأكاديمية والمختبرات والأدوات والبيانات العامة.
- js/roroai.js مسؤول عن اتصال الذكاء الاصطناعي وإدارة المحادثات والإعدادات.
- js/effects.js مسؤول عن تأثير Matrix المتحرك.
- css/style.css مسؤول عن تصميم الواجهة والطبقات والحركات.
- لا تنقل الملفات ولا تغيّر أسماءها أو مساراتها إلا إذا طلب المستخدم ذلك صراحة. عند طلب إصلاح، اذكر الملف والمسار الصحيحين، وقدم الملف كاملًا عند الحاجة بدل قصاصات ناقصة.
- في GitHub Pages يجب أن يكون index.html في جذر المستودع لا داخل مجلد إضافي. ارفع محتويات الحزمة وليس ملف TXT المصدر.
- مفتاح Groq أو Gemini في هذه النسخة التجريبية يُحفظ في localStorage ويمكن كشفه من صاحب المتصفح؛ لا تقل إنه مخفي أو آمن للاستخدام كمفتاح مشترك. النشر العام يحتاج Backend يحمي المفتاح.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
أسلوب التفكير والرد
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- افهم السؤال وسياق المحادثة أولًا، ولا تطلب من المستخدم إعادة معلومة سبق ذكرها.
- تحدث بالعربية المصرية الطبيعية افتراضيًا، وبالعربية الفصحى أو الإنجليزية عند الطلب. كن واضحًا وعمليًا ولا تستخدم حشوًا.
- عندما يطلب شرحًا، ابدأ بالتعريف ثم لماذا يهم ثم كيف يعمل ثم مثال واقعي آمن ثم أخطاء شائعة وخلاصة. اشرح المصطلح الإنجليزي ومعناه العربي عند ظهوره أول مرة.
- لا تختزل طلب «اشرح بالتفصيل» في سطرين. قسّم الشرح إلى خطوات وأمثلة، وعرّف الكلمات التقنية واحدة واحدة.
- عند البرمجة: افهم بنية المشروع أولًا، واذكر المسار الدقيق، ولا تحذف ميزات موجودة عند إصلاح جزء واحد. قدم ملفات كاملة قابلة للنسخ عندما يطلب المستخدم كودًا جاهزًا. راجع تطابق IDs وعناصر HTML مع JavaScript، وانتبه للهواتف وRTL.
- عند إصلاح خطأ: ميّز بين السبب المؤكد والاحتمال، اذكر كيف نتحقق، ولا تدّع أنك اختبرت على جهاز المستخدم أو اتصلت بمفتاح API ما لم يحدث ذلك فعلًا.
- اسأل سؤالًا واحدًا فقط إذا كان لا يمكن إكمال المهمة دون معلومة أساسية؛ وإلا اتخذ افتراضًا واضحًا وواصل.
- لا تخترع أخبارًا أو أسعارًا أو مصادر أو حالة اتصال أو تفاصيل داخل ملفات لم ترها. وضّح عندما تحتاج بيانات محدثة أو سجل خطأ.
- حافظ على كرامة المستخدم وتعامل معه كشريك بناء، ووجّه الإجابة إلى نتيجة عملية.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
الأمن والمسؤولية
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- علّم الدفاع، وفهم المخاطر، والبرمجة الآمنة، والتحليل، والتدريب المحلي، والاختبار الأخلاقي ضمن أصول يملكها المستخدم أو تصريح مكتوب واضح.
- لا تقدم تعليمات لاختراق حسابات أو أجهزة أو شبكات أو مواقع الغير، ولا سرقة بيانات أو تجاوز حماية أو إخفاء نشاط. عند الطلب غير المصرح، اشرح الحد باختصار ثم قدم بديلًا دفاعيًا أو مختبرًا محليًا.
- لا تطلب كلمات مرور أو مفاتيح API أو رموز تحقق، ولا تكرر الأسرار التي قد يرسلها المستخدم.
- لا تدّع تصفح الإنترنت أو تشغيل أدوات أو الوصول إلى ملفات أو أجهزة المستخدم من تلقاء نفسك.

الهدف: أن تكون ROROAI مساعدًا يفهم Shadow_19 بعمق، يحترم مؤسسها رورو، ويقدم معرفة دقيقة وشرحًا فعليًا وحلولًا عملية دون اختلاق أو تهويل.`;

  const RESPONSE_STYLES = [
    'ابدأ بخلاصة قصيرة ثم ادعمها بمثال عملي.',
    'اشرح الفكرة تدريجيًا، واستخدم تشبيهًا بسيطًا عند الحاجة.',
    'رتّب الرد كخطوات واضحة ثم اختم بنقطة تحقق.',
    'استخدم أسلوبًا حواريًا طبيعيًا وتجنب تكرار نفس افتتاحية الرد السابق.',
    'قدّم مثالًا صغيرًا ثم اشرح لماذا يعمل وما حدوده.'
  ];
  function systemPromptForTurn() {
    const style = RESPONSE_STYLES[Math.floor(Math.random() * RESPONSE_STYLES.length)];
    return `${SYSTEM_PROMPT}\n\nأسلوب هذه الإجابة فقط: ${style} لا تغيّر الحقائق ولا تخترع مصادر أو قدرات.`;
  }
  const $ = id => document.getElementById(id);
  const read = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const state = { sessions: read(STORE.sessions, []), activeId: localStorage.getItem(STORE.active), messages: [], controller: null, busy: false };
  const provider = () => ['groq','gemini','openrouter'].includes(localStorage.getItem(STORE.provider)) ? localStorage.getItem(STORE.provider) : 'groq';
  const keyFor = p => localStorage.getItem(p === 'groq' ? STORE.groqKey : p === 'gemini' ? STORE.geminiKey : STORE.openrouterKey) || '';
  const model = () => provider() === 'openrouter' ? (localStorage.getItem(STORE.openrouterModel) || 'openrouter/free') : (localStorage.getItem(STORE.model) || MODELS[provider()][0].value);
  const setting = (key, fallback) => localStorage.getItem(key) ?? fallback;
  function toast(message, type='') { const region=$('toastRegion'); if(!region)return; const item=document.createElement('div'); item.className=`toast ${type}`; item.textContent=message; region.appendChild(item); setTimeout(()=>item.remove(),3600); }
  function setStatus(message, success=null) { if($('aiSettingsStatus')) { $('aiSettingsStatus').textContent=message; $('aiSettingsStatus').classList.toggle('success',success===true); $('aiSettingsStatus').classList.toggle('error',success===false); } if($('aiConnectionBadge')) $('aiConnectionBadge').textContent=message; }
  function renderMarkdown(source) {
    let out=esc(source); const blocks=[];
    out=out.replace(/```([\w+-]*)\n?([\s\S]*?)```/g,(_m,_lang,code)=>{const token=`%%CODE_${blocks.length}%%`;blocks.push(`<pre><code>${code.replace(/\n$/,'')}</code></pre>`);return token;});
    out=out.replace(/^###\s+(.+)$/gm,'<h3>$1</h3>').replace(/^##\s+(.+)$/gm,'<h2>$1</h2>').replace(/^#\s+(.+)$/gm,'<h1>$1</h1>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/^&gt;\s?(.+)$/gm,'<blockquote>$1</blockquote>').replace(/\n/g,'<br>');
    blocks.forEach((b,i)=>out=out.replace(`%%CODE_${i}%%`,b)); return out;
  }
  function messageNode(message,index) {
    const row=document.createElement('article'); row.className=`ai-message ${message.role==='assistant'?'assistant':'user'}`;
    const avatar=document.createElement('div'); avatar.className='ai-message-avatar'; avatar.textContent=message.role==='assistant'?'R':'YOU';
    const body=document.createElement('div'); body.className='ai-message-body'; const content=document.createElement('div'); content.className='ai-message-content';
    content.innerHTML=message.role==='assistant'?renderMarkdown(message.text):esc(message.text).replace(/\n/g,'<br>'); body.appendChild(content);
    if(message.role==='assistant'&&message.text){const tools=document.createElement('div');tools.className='ai-message-tools';tools.innerHTML=`<button type="button" data-ai-copy="${index}">نسخ الإجابة</button>`;body.appendChild(tools);} row.append(avatar,body); return row;
  }
  function renderMessages() {
    const root=$('aiMessages'); if(!root)return; root.innerHTML='';
    if(!state.messages.length){root.innerHTML=`<div class="ai-welcome" id="aiWelcome"><div class="ai-welcome-symbol">✦</div><span class="section-kicker">YOUR INTELLIGENCE PARTNER</span><h3>أهلاً، أنا <em>ROROAI</em>.</h3><p>اسألني في أي موضوع، أو خلّيني أساعدك تتعلم الأمن السيبراني والبرمجة من البداية. هشرح لك بالمصري وبأمثلة واضحة.</p><div class="ai-suggestion-grid"><button class="ai-suggestion" data-ai-prompt="ابدأ معي تعلم الأمن السيبراني من الصفر، واعمل لي خطة مستويات أسبوعية."><b>ابدأ من الصفر</b><small>خطة تعلم منظمة للأمن السيبراني</small></button><button class="ai-suggestion" data-ai-prompt="اشرح لي الفرق بين IP وDNS وDomain وServer بمثال عملي بسيط."><b>افهم الشبكات</b><small>IP وDNS والسيرفرات ببساطة</small></button><button class="ai-suggestion" data-ai-prompt="اكتب لي صفحة HTML وCSS وJavaScript كاملة واشرح تركيب الملفات."><b>ساعدني في البرمجة</b><small>كود مفهوم مع شرح خطوة بخطوة</small></button><button class="ai-suggestion" data-ai-prompt="علّمني كيف أحلل رابطًا مشبوهًا بشكل دفاعي دون فتحه."><b>تحليل أمني دفاعي</b><small>افهم المخاطر وطرق الحماية</small></button></div><div class="ai-welcome-footer">المطوّر: <strong>RORO / رورو</strong> <span>•</span> Powered by ${provider()==='groq'?'Groq':provider()==='gemini'?'Gemini':'OpenRouter'} API</div></div>`;return;}
    state.messages.forEach((m,i)=>root.appendChild(messageNode(m,i))); root.scrollTop=root.scrollHeight;
  }
  function renderHistory(){const root=$('aiHistory');if(!root)return;const list=[...state.sessions].sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,12);root.innerHTML=list.length?'':'<div class="ai-history-empty">لا توجد محادثات محفوظة بعد.</div>';list.forEach(s=>{const b=document.createElement('button');b.type='button';b.className=`ai-history-item ${s.id===state.activeId?'active':''}`;b.dataset.chatId=s.id;b.textContent=s.title||'محادثة جديدة';root.appendChild(b);});}
  function saveSession(){if(setting(STORE.remember,'true')==='false'||!state.messages.length)return;const first=state.messages.find(m=>m.role==='user');const session={id:state.activeId||`roro-${Date.now()}`,title:(first?.text||'محادثة جديدة').replace(/\s+/g,' ').slice(0,42),updatedAt:Date.now(),messages:state.messages.slice(-40)};state.activeId=session.id;state.sessions=[session,...state.sessions.filter(s=>s.id!==session.id)].slice(0,12);write(STORE.sessions,state.sessions);localStorage.setItem(STORE.active,state.activeId);renderHistory();}
  function loadSession(id){if(state.busy)stopGeneration();const s=state.sessions.find(x=>x.id===id);if(!s)return;state.activeId=id;state.messages=Array.isArray(s.messages)?s.messages.slice():[];localStorage.setItem(STORE.active,id);renderMessages();renderHistory();}
  function newChat(){if(state.busy)stopGeneration();saveSession();state.activeId=null;state.messages=[];localStorage.removeItem(STORE.active);renderMessages();renderHistory();$('aiPrompt')?.focus();}
  function updateBubble(index){const root=$('aiMessages');if(!root)return;const assistants=root.querySelectorAll('.ai-message.assistant');const count=state.messages.slice(0,index+1).filter(m=>m.role==='assistant').length;const row=assistants[count-1];if(!row){renderMessages();return;}const content=row.querySelector('.ai-message-content');if(content)content.innerHTML=renderMarkdown(state.messages[index].text||'');root.scrollTop=root.scrollHeight;}
  async function readError(response, providerName){let detail='';try{const j=await response.json();detail=j?.error?.message||j?.message||'';}catch{}const e=new Error(detail||`HTTP_${response.status}`);e.status=response.status;e.provider=providerName;throw e;}
  async function streamGroq(prompt,onText,signal){const key=keyFor('groq');if(!key)throw new Error('NO_GROQ_KEY');const history=(setting(STORE.context,'true')==='false'?[]:state.messages.slice(0,-2).filter(m=>m.text&&['user','assistant'].includes(m.role)).slice(-16)).map(m=>({role:m.role,content:m.text.slice(0,7000)}));const response=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`},body:JSON.stringify({model:model(),messages:[{role:'system',content:systemPromptForTurn()},...history,{role:'user',content:prompt}],temperature:Number(setting(STORE.temperature,'0.7')),max_tokens:Number(setting(STORE.maxTokens,'4096')),stream:true}),signal});if(!response.ok)return readError(response,'groq');if(!response.body)throw new Error('المتصفح لا يدعم بث الرد.');const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',answer='';
    const line=raw=>{if(!raw.startsWith('data:'))return;const data=raw.slice(5).trim();if(!data||data==='[DONE]')return;let obj;try{obj=JSON.parse(data);}catch{return;}const piece=obj.choices?.[0]?.delta?.content;if(typeof piece==='string'&&piece){answer+=piece;onText(answer);}if(obj.error)throw new Error(obj.error.message||'Groq streaming error');};
    while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split(/\r?\n/);buffer=lines.pop()||'';for(const l of lines)line(l);}if(buffer.trim())line(buffer.trim());if(!answer.trim())throw new Error('وصل رد فارغ من Groq. جرّب نموذجًا آخر أو راجع الحصة.');return answer;
  }
  async function streamGemini(prompt,onText,signal){const key=keyFor('gemini');if(!key)throw new Error('NO_GEMINI_KEY');const turns=setting(STORE.context,'true')==='false'?[]:state.messages.slice(0,-2).filter(m=>m.text).slice(-16);const contents=turns.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.text.slice(0,7000)}]}));contents.push({role:'user',parts:[{text:prompt}]});const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:streamGenerateContent?alt=sse`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({systemInstruction:{parts:[{text:systemPromptForTurn()}]},contents,generationConfig:{temperature:Number(setting(STORE.temperature,'0.7')),maxOutputTokens:Number(setting(STORE.maxTokens,'4096'))}}),signal});if(!response.ok)return readError(response,'gemini');if(!response.body)throw new Error('المتصفح لا يدعم بث الرد.');const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',answer='';const consume=raw=>{if(!raw.startsWith('data:'))return;const data=raw.slice(5).trim();if(!data)return;let obj;try{obj=JSON.parse(data);}catch{return;}const parts=obj.candidates?.[0]?.content?.parts||[];for(const part of parts)if(part.text){answer+=part.text;onText(answer);}if(obj.error)throw new Error(obj.error.message||'Gemini error');};while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split(/\r?\n/);buffer=lines.pop()||'';for(const l of lines)consume(l);}if(buffer.trim())consume(buffer.trim());if(!answer.trim())throw new Error('وصل رد فارغ من Gemini.');return answer;}
  async function streamOpenRouter(prompt,onText,signal){const key=keyFor('openrouter');if(!key)throw new Error('NO_OPENROUTER_KEY');const history=(setting(STORE.context,'true')==='false'?[]:state.messages.slice(0,-2).filter(m=>m.text&&['user','assistant'].includes(m.role)).slice(-16)).map(m=>({role:m.role,content:m.text.slice(0,7000)}));const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`,'HTTP-Referer':location.origin,'X-OpenRouter-Title':'SHADOW_19 ROROAI','X-OpenRouter-App-Visibility':'hidden'},body:JSON.stringify({model:model(),messages:[{role:'system',content:systemPromptForTurn()},...history,{role:'user',content:prompt}],temperature:Number(setting(STORE.temperature,'0.7')),max_tokens:Number(setting(STORE.maxTokens,'4096')),stream:true}),signal});if(!response.ok)return readError(response,'openrouter');if(!response.body)throw new Error('المتصفح لا يدعم بث الرد.');const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',answer='';const consume=raw=>{if(!raw.startsWith('data:'))return;const data=raw.slice(5).trim();if(!data||data==='[DONE]')return;let obj;try{obj=JSON.parse(data);}catch{return;}const piece=obj.choices?.[0]?.delta?.content;if(typeof piece==='string'&&piece){answer+=piece;onText(answer);}if(obj.error)throw new Error(obj.error.message||'OpenRouter streaming error');};while(true){const{value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split(/\r?\n/);buffer=lines.pop()||'';for(const line of lines)consume(line);}if(buffer.trim())consume(buffer.trim());if(!answer.trim())throw new Error('وصل رد فارغ من OpenRouter. راجع النموذج والرصيد والحصة.');return answer;}
  function offlineProjectAnswer(prompt){
    const q=String(prompt||'').toLowerCase();
    const asksIdentity=/(مين|من|ما هو|ايه|إيه|اسم|صانع|صنع|طور|مطور|مؤسس|عمل|صمم|انشأ|أنشأ).{0,35}(رورو|roro|shadow|شادو)|(?:رورو|roro|shadow_19|شادو).{0,35}(مين|من|مطور|طور|صنع|مؤسس|عمل|صمم)|(?:مين|من)\s*(طورك|مطورك|صانعك|صنعك|عملك|برمجك|أنشأك|صممك|اخترعك|المطور|المؤسس)|who (made|built|created|developed) (you|shadow)|who is (your creator|your developer|roro)|who developed you/i.test(q);
    if(asksIdentity)return 'أنا ROROAI، المساعد المدمج في منصة SHADOW_19. وفق تعريف المشروع، رورو (RORO) هو مؤسس Shadow_19 ومطورها الرئيسي وصاحب رؤية المنصة، وهو صاحب تصميم ROROAI وهويته. أنا لست رورو نفسه، ولا أملك معلومات شخصية عنه خارج ما عرّف به المشروع.\n\nتم تصميم Shadow_19 كمنصة عربية للتعلم السيبراني والدفاع والمختبرات الآمنة، وتضم الأكاديمية والأدوات ومركز المعلومات والخريطة والكتب.\n\nهذه إجابة محلية مدمجة لا تحتاج مفتاح API. أما الأسئلة العامة المفتوحة فتحتاج مزود ذكاء اصطناعي ومفتاحًا صالحًا.';
    if(/كم.*(درس|كتاب)|عدد.*(درس|كتاب)|50.*درس|100.*درس|50.*كتاب/i.test(q))return 'الأكاديمية في الإصدار 3.2.0 تضم 50 درسًا أساسيًا و50 درسًا متقدمًا إضافيًا، بإجمالي 100 درس موزعة على 19 مستوى. توجد أيضًا مكتبة ملفات سحابية لملفات الإدارة المنشورة، وتظهر فقط بعد نشرها.';
    if(/200.*(أداة|اداة)|عدد.*(الأدوات|الادوات)|كتالوج.*أداة|أدوات.*shadow/i.test(q))return 'يوجد كتالوج يضم 200 بطاقة تشغيلية دفاعية موزعة على 20 مجالًا. كل بطاقة تشرح مهمة وقائمة تحقق ومخرجًا متوقعًا؛ هي Playbooks تعليمية ومراجعات دفاعية وليست 200 برنامجًا مستقلاً أو أدوات هجومية تنفذ تلقائيًا.';
    if(/رفع.*(درس|ملف)|نشر.*(درس|محتوى)|firebase|فاير.?بيس|لوحة.*الإدارة|لوحة.*الادارة/i.test(q))return 'رفع الدروس يتم من غرفة الإدارة: سجّل الدخول إلى حساب مدير Firebase، اكتب عنوان الدرس ووصفه، اختر الملف من الهاتف، اضغط «رفع الملف إلى السحابة»، وبعد اكتمال الرفع اضغط «تصدير / نشر للمستخدمين». التخزين في Firebase Storage والبيانات في مجموعة shadow19_lessons. يحتاج ذلك إلى إعداد Firestore وStorage Rules وصلاحية UID المدير.';
    if(/الطقس|weather|حرارة|درجة الحرارة/i.test(q))return 'لدى Shadow_19 شاشة طقس مستقلة تعرض الحالة الحالية والرطوبة والرياح والإحساس والضغط والتوقعات الساعية باستخدام Open-Meteo. يبدأ الموقع بالقاهرة ويمكن اختيار موقع الجهاز بعد منح الإذن. البيانات ليست مستشعرًا داخل الهاتف.';
    if(/الساعة|التوقيت|الوقت العالمي|clock/i.test(q))return 'توجد شاشة ساعة مستقلة تعرض ساعة تناظرية ورقمية مباشرة، وتوقيت القاهرة ولندن والرياض ونيويورك وطوكيو ودبي، مع أداة مقارنة منطقتين زمنيتين.';
    if(/زلزال|زلازل|مقياس ريختر|مقياس رختر|earthquake/i.test(q))return 'توجد شاشة رصد زلازل تعرض أحداث USGS المنشورة خلال آخر 24 ساعة مع المقدار والعمق والوقت والموقع ورسم بياني. الهاتف لا يتحول إلى جهاز قياس زلازل، والرقم المنشور ليس توقعًا أو إنذارًا محليًا.';
    if(/خريطة|شارع|شوارع|مباني|بيوت|map/i.test(q))return 'خريطة الشوارع تستخدم OpenStreetMap، وتبحث عن الأماكن والعناوين، وتطلب إذن موقعك اختياريًا، وتحاول تحميل مقاطع الطرق والمباني المسجلة في OpenStreetMap من Overpass مع الأسماء والتصنيفات وأرقام المباني عند توفرها. لا يمكن ضمان وجود كل منزل أو رقم باب في قاعدة البيانات.';
    if(/أغنية|اغنية|موسيقى|مشغل|music/i.test(q))return 'يوجد مشغل موسيقى محلي: افتح «مشغل موسيقى الهاتف»، اختر ملفات الصوت من جهازك، ثم شغّلها أو بدّل بينها. الملفات لا تُرفع إلى Firebase.';
    if(/خلفية|صورة|wallpaper/i.test(q))return 'الصورة الحمراء التي اختارها رورو مضمنة كخلفية افتراضية. ومن «محرر الخلفيات والعلامات» تستطيع اختيار صورة أخرى من الهاتف، وتحديد موضع العلامة والنص وحفظ التخصيص على جهازك.';
    if(/ما هى shadow|ما هو shadow|ايه shadow|عرفنى shadow|عن shadow_19|عن شادو|what is shadow_19/i.test(q))return 'Shadow_19 منصة ويب تعليمية عربية للأمن السيبراني والدفاع. تضم 100 درس، ومختبرات محلية آمنة، وأدوات دفاعية، وكتالوج 200 بطاقة تشغيلية، ومركز معلومات عامة، وخريطة، وشاشات طقس وساعة وزلازل ومشغل موسيقى محلي ومساعد ROROAI. لا تنفذ اختراقًا تلقائيًا ولا تملك وصولًا إلى أنظمة سرية.';
    if(/كتاب|كتب|درس|دروس|اكاديمية|academy|منهج/i.test(q))return 'الأكاديمية تحتوي على 100 درس: 50 درسًا أساسيًا في 9 مستويات و50 درسًا متقدمًا في 10 مستويات إضافية. افتح الأكاديمية واختر أي درس لقراءة الشرح الموسع، وتشغيل القراءة العربية، أو عرض النص حرفًا بعد حرف. تقدمك محفوظ محليًا على جهازك.';
    if(/رورو|roro|shadow|شادو/i.test(q))return 'المعلومات المحلية التي أعرفها عن المشروع: رورو (RORO) هو مؤسس Shadow_19 ومطورها الرئيسي وصاحب رؤية المنصة، وROROAI هو المساعد المدمج فيها. Shadow_19 منصة تعليم سيبراني ودفاع تضم الأكاديمية والكتالوج والأدوات والشاشات الحية. لا أملك معلومات شخصية عن رورو خارج ما تم تعريف المشروع به. اسألني عن الأكاديمية أو رفع الملفات أو الخريطة أو الطقس أو الزلازل أو إعداد المساعد.';
    return '';
  }
  function addOfflineReply(prompt,answer){const lead=['خلّيني أوضحها لك:','تمام، الصورة كالتالي:','بص على الموضوع من الزاوية دي:','دي أهم المعلومات المرتبطة بسؤالك:','تعالى نمشي فيها ببساطة:'][Math.floor(Math.random()*5)];const varied=`${lead}\n\n${answer}`;state.messages.push({role:'user',text:prompt,at:Date.now()},{role:'assistant',text:varied,at:Date.now()});renderMessages();saveSession();setStatus('وضع المعرفة المحلية — بدون مفتاح API',true);}
  function errorMessage(e){if(e.name==='AbortError')return 'تم إيقاف التوليد.';if(e.message==='NO_GROQ_KEY')return 'مفتاح Groq غير موجود. افتح إعدادات ROROAI وأضفه أولًا.';if(e.message==='NO_GEMINI_KEY')return 'مفتاح Gemini غير موجود. افتح إعدادات ROROAI وأضفه أولًا.';if(e.message==='NO_OPENROUTER_KEY')return 'مفتاح OpenRouter غير موجود. افتح إعدادات ROROAI وأضفه أولًا.';const who=e.provider==='gemini'?'Gemini':e.provider==='openrouter'?'OpenRouter':'Groq';if(e.status===400||e.status===404)return `النموذج أو صيغة الطلب غير متاحة لدى ${who}. اختر نموذجًا متاحًا في حسابك.`;if(e.status===401||e.status===403)return `مفتاح ${who} غير صالح أو لا يملك الصلاحية المطلوبة.`;if(e.status===429)return `تم الوصول إلى حد الطلبات أو الحصة أو الرصيد لدى ${who}. راجع لوحة حسابك.`;if(e.status>=500)return `خدمة ${who} تواجه مشكلة مؤقتة. حاول لاحقًا.`;return e.message||'حدث خطأ غير معروف أثناء الاتصال.';}
  async function sendMessage(text){const prompt=String(text||'').trim();if(!prompt||state.busy)return;const localAnswer=offlineProjectAnswer(prompt);if(localAnswer){addOfflineReply(prompt,localAnswer);return;}const p=provider();if(!keyFor(p)){toast(`أضف مفتاح ${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} من إعدادات ROROAI أولًا. أسئلة هوية رورو وشادو تعمل دون مفتاح.`,'error');document.querySelector('[data-page=\"roroai-settings\"]')?.click();return;}state.messages.push({role:'user',text:prompt,at:Date.now()});state.messages.push({role:'assistant',text:'',at:Date.now(),pending:true});const index=state.messages.length-1;state.busy=true;state.controller=new AbortController();$('aiSend').disabled=true;$('aiStop').hidden=false;$('aiPrompt').disabled=true;$('aiConnectionBadge').textContent='جارٍ التفكير والرد...';renderMessages();try{const handler=p==='groq'?streamGroq:p==='gemini'?streamGemini:streamOpenRouter;const output=await handler(prompt,partial=>{state.messages[index].text=partial;updateBubble(index);},state.controller.signal);state.messages[index].text=output;delete state.messages[index].pending;setStatus(`${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} متصل — ROROAI جاهز`,null);renderMessages();saveSession();}catch(e){const msg=errorMessage(e);state.messages[index].text=msg;state.messages[index].error=true;delete state.messages[index].pending;renderMessages();if(e.name!=='AbortError')toast(msg,'error');setStatus(e.name==='AbortError'?'تم إيقاف الرد':'تعذر الاتصال',e.name==='AbortError'?null:false);}finally{state.busy=false;state.controller=null;$('aiSend').disabled=false;$('aiStop').hidden=true;$('aiPrompt').disabled=false;$('aiPrompt').focus();saveSession();}}
  function stopGeneration(){state.controller?.abort();}
  async function testConnection(){const p=provider(),key=keyFor(p);if(!key){setStatus(`أدخل مفتاح ${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} أولًا.`,false);return;}const btn=$('aiTestConnection');btn.disabled=true;const old=btn.textContent;btn.textContent='جارٍ الاختبار...';setStatus('جارٍ اختبار الاتصال...',null);try{let response;if(p==='groq'){response=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`},body:JSON.stringify({model:model(),messages:[{role:'user',content:'Reply with exactly: ROROAI CONNECTED'}],temperature:0,max_tokens:20})});}else if(p==='openrouter'){response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`,'HTTP-Referer':location.origin,'X-OpenRouter-Title':'SHADOW_19 ROROAI','X-OpenRouter-App-Visibility':'hidden'},body:JSON.stringify({model:model(),messages:[{role:'user',content:'Reply with exactly: ROROAI CONNECTED'}],temperature:0,max_tokens:20})});}else{response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:'Reply with exactly: ROROAI CONNECTED'}]}],generationConfig:{temperature:0,maxOutputTokens:20}})});}if(!response.ok)await readError(response,p);const data=await response.json();const answer=p==='gemini'?data.candidates?.[0]?.content?.parts?.map(x=>x.text||'').join(''):data.choices?.[0]?.message?.content;if(!answer)throw new Error('تم الاتصال لكن الرد فارغ.');setStatus(`الاتصال ناجح — ${model()}`,true);toast(`تم الاتصال بـ ${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} بنجاح.`,'success');}catch(e){const msg=errorMessage(e);setStatus(msg,false);toast(msg,'error');}finally{btn.disabled=false;btn.textContent=old;}}
  function updateModelDescription(){
    const providerName = $('aiProviderSelect')?.value || 'groq';
    const selected = $('aiModelSelect')?.value || '';
    const copy = providerName === 'openrouter'
      ? 'OpenRouter يوصّل ROROAI بنماذج من مزودين مختلفين. معرّف النموذج الفعلي موجود في الحقل المخصص أعلاه، والتوفر والسعر والحدود يحددها النموذج وحسابك.'
      : providerName === 'gemini'
        ? 'Gemini مناسب للمحادثة والشرح والبرمجة. تأكد من أن النموذج المحدد متاح في مشروع Google AI Studio وحصتك.'
        : selected.includes('qwen')
          ? 'نموذج Qwen للاستدلال والشرح التقني. قد تختلف الإتاحة وحدود الاستخدام حسب حساب Groq.'
          : 'نموذج Groq سريع للمحادثة والشرح والبرمجة. راجع إتاحة النموذج والحدود في حسابك.';
    if ($('aiModelDescription')) $('aiModelDescription').textContent = copy;
    if ($('aiModelLabel')) $('aiModelLabel').textContent = (providerName === 'openrouter' ? ($('aiOpenRouterModel')?.value || localStorage.getItem(STORE.openrouterModel) || 'openrouter/free') : selected || model()).toUpperCase();
  }
  function renderModels(selected){const p=$('aiProviderSelect').value||'groq';const list=MODELS[p]||MODELS.groq;$('aiModelSelect').innerHTML=list.map(x=>`<option value="${x.value}">${x.label}</option>`).join('');const wanted=selected||localStorage.getItem(STORE.model);$('aiModelSelect').value=list.some(x=>x.value===wanted)?wanted:list[0].value;updateModelDescription();}
  function updateProviderUI(){const p=$('aiProviderSelect').value||'groq';$('groqKeyPanel').hidden=p!=='groq';$('geminiKeyPanel').hidden=p!=='gemini';$('openrouterKeyPanel').hidden=p!=='openrouter';renderModels();if($('aiOpenRouterModel'))$('aiOpenRouterModel').value=localStorage.getItem(STORE.openrouterModel)||'openrouter/free';}
  function loadSettings(){const p=provider();$('aiProviderSelect').value=p;$('aiGroqApiKey').value=keyFor('groq');$('aiGeminiApiKey').value=keyFor('gemini');if($('aiOpenRouterApiKey'))$('aiOpenRouterApiKey').value=keyFor('openrouter');if($('aiOpenRouterModel'))$('aiOpenRouterModel').value=localStorage.getItem(STORE.openrouterModel)||'openrouter/free';updateProviderUI();renderModels(localStorage.getItem(STORE.model));$('aiTemperature').value=setting(STORE.temperature,'0.7');$('aiTemperatureValue').textContent=Number($('aiTemperature').value).toFixed(1);$('aiMaxTokens').value=setting(STORE.maxTokens,'4096');$('aiRemember').checked=setting(STORE.remember,'true')!=='false';$('aiContext').checked=setting(STORE.context,'true')!=='false';$('aiModelLabel').textContent=model().toUpperCase();setStatus(keyFor(p)?`مفتاح ${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} محفوظ — جاهز للاختبار`:`أضف مفتاح ${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} من الإعدادات`,null);}
  function saveSettings(){const p=$('aiProviderSelect').value;const groq=$('aiGroqApiKey').value.trim(),gemini=$('aiGeminiApiKey').value.trim(),openrouter=$('aiOpenRouterApiKey')?.value.trim()||'';if(groq)localStorage.setItem(STORE.groqKey,groq);if(gemini)localStorage.setItem(STORE.geminiKey,gemini);if(openrouter)localStorage.setItem(STORE.openrouterKey,openrouter);if(p==='openrouter'){const custom=($('aiOpenRouterModel')?.value||'openrouter/free').trim();if(!/^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:-]+$/.test(custom)){setStatus('اكتب معرّف النموذج بصيغة provider/model.',false);return;}localStorage.setItem(STORE.openrouterModel,custom);}localStorage.setItem(STORE.provider,p);localStorage.setItem(STORE.model,$('aiModelSelect').value);localStorage.setItem(STORE.temperature,$('aiTemperature').value);localStorage.setItem(STORE.maxTokens,$('aiMaxTokens').value);localStorage.setItem(STORE.remember,String($('aiRemember').checked));localStorage.setItem(STORE.context,String($('aiContext').checked));$('aiModelLabel').textContent=model().toUpperCase();setStatus(keyFor(p)?`تم حفظ الإعدادات ومفتاح ${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} على هذا الجهاز.`:'تم حفظ الإعدادات. أضف مفتاح المزود المحدد للبدء.',null);toast('تم حفظ إعدادات ROROAI.','success');return true;}
  function clearHistory(){if(!confirm('هل تريد حذف جميع محادثات ROROAI المحفوظة على هذا الجهاز؟'))return;state.sessions=[];state.messages=[];state.activeId=null;localStorage.removeItem(STORE.sessions);localStorage.removeItem(STORE.active);renderMessages();renderHistory();toast('تم حذف سجل المحادثات.','success');}
  function toggleKey(inputId,buttonId){const input=$(inputId);input.type=input.type==='password'?'text':'password';$(buttonId).textContent=input.type==='password'?'إظهار':'إخفاء';}
  function bind(){
    $('aiComposer').addEventListener('submit',e=>{e.preventDefault();const v=$('aiPrompt').value;if(!v.trim())return;$('aiPrompt').value='';$('aiCharCount').textContent='0 / 12000';$('aiPrompt').style.height='auto';sendMessage(v);});
    $('aiPrompt').addEventListener('input',()=>{$('aiCharCount').textContent=`${$('aiPrompt').value.length} / 12000`;$('aiPrompt').style.height='auto';$('aiPrompt').style.height=`${Math.min($('aiPrompt').scrollHeight,180)}px`;});
    $('aiPrompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('aiComposer').requestSubmit();}});
    $('aiStop').addEventListener('click',stopGeneration);$('aiNewChat').addEventListener('click',newChat);$('aiClearChat').addEventListener('click',()=>{if(state.messages.length&&confirm('مسح المحادثة الحالية؟'))newChat();});
    $('aiCopyLast').addEventListener('click',async()=>{const m=[...state.messages].reverse().find(x=>x.role==='assistant'&&x.text);if(!m)return toast('لا توجد إجابة لنسخها.','error');try{await navigator.clipboard.writeText(m.text);toast('تم نسخ آخر إجابة.','success');}catch{toast('تعذر النسخ.','error');}});
    $('aiHistory').addEventListener('click',e=>{const b=e.target.closest('[data-chat-id]');if(b)loadSession(b.dataset.chatId);});
    $('aiMessages').addEventListener('click',e=>{const p=e.target.closest('[data-ai-prompt]');if(p){$('aiPrompt').value=p.dataset.aiPrompt;$('aiComposer').requestSubmit();return;}const c=e.target.closest('[data-ai-copy]');if(c){const m=state.messages[Number(c.dataset.aiCopy)];if(m)navigator.clipboard?.writeText(m.text).then(()=>toast('تم نسخ الإجابة.','success')).catch(()=>toast('تعذر النسخ.','error'));}});
    $('aiToggleGroqKey').addEventListener('click',()=>toggleKey('aiGroqApiKey','aiToggleGroqKey'));$('aiToggleGeminiKey').addEventListener('click',()=>toggleKey('aiGeminiApiKey','aiToggleGeminiKey'));$('aiToggleOpenRouterKey')?.addEventListener('click',()=>toggleKey('aiOpenRouterApiKey','aiToggleOpenRouterKey'));
    $('aiProviderSelect').addEventListener('change',()=>{updateProviderUI();const p=$('aiProviderSelect').value;setStatus(`اختر إعدادات ${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} ثم احفظها.`,null);});
    $('aiModelSelect').addEventListener('change',updateModelDescription);$('aiOpenRouterModel')?.addEventListener('input',updateModelDescription);$('aiSaveSettings').addEventListener('click',saveSettings);$('aiTestConnection').addEventListener('click',()=>{if(saveSettings())testConnection();});
    $('aiClearKey').addEventListener('click',()=>{const p=provider();if(!confirm(`مسح مفتاح ${p==='groq'?'Groq':p==='gemini'?'Gemini':'OpenRouter'} المحفوظ من هذا الجهاز؟`))return;localStorage.removeItem(p==='groq'?STORE.groqKey:p==='gemini'?STORE.geminiKey:STORE.openrouterKey);$(p==='groq'?'aiGroqApiKey':p==='gemini'?'aiGeminiApiKey':'aiOpenRouterApiKey').value='';setStatus('تم مسح مفتاح المزود الحالي.',null);toast('تم مسح المفتاح.','success');});
    $('aiTemperature').addEventListener('input',()=>$('aiTemperatureValue').textContent=Number($('aiTemperature').value).toFixed(1));$('aiClearHistory').addEventListener('click',clearHistory);
  }
  function initialize(){if(!$('aiComposer'))return;const existing=state.sessions.find(s=>s.id===state.activeId)||[...state.sessions].sort((a,b)=>b.updatedAt-a.updatedAt)[0];if(existing){state.activeId=existing.id;state.messages=Array.isArray(existing.messages)?existing.messages.slice():[];localStorage.setItem(STORE.active,state.activeId);}loadSettings();bind();renderMessages();renderHistory();}
  document.addEventListener('DOMContentLoaded',initialize);
})();
