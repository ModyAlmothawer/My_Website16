(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEYS = {
    notes: 'shadow19_notes_v1', bookmarks: 'shadow19_bookmarks_v1', log: 'shadow19_study_log_v1',
    goal: 'shadow19_daily_goal_v1', prefs: 'shadow19_reader_prefs_v1', lastFlash: 'shadow19_flash_index_v1'
  };
  const safeParse = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } };
  const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let lessons = [];
  let timer = null;
  let secondsLeft = 25 * 60;
  let flashIndex = Number(safeParse(KEYS.lastFlash, 0)) || 0;
  let flashRevealed = false;
  const glossary = [
    ['IP','عنوان منطقي يعرّف واجهة على شبكة IP.'],['DNS','نظام يحوّل أسماء النطاقات إلى سجلات وعناوين.'],['HTTP','بروتوكول طلب واستجابة لنقل موارد الويب.'],['HTTPS','HTTP محمي باتصال TLS.'],['TLS','بروتوكول يوفر التشفير والتحقق وسلامة البيانات أثناء النقل.'],['TCP','بروتوكول نقل قائم على الاتصال ويوفر ترتيبًا وإعادة إرسال.'],['UDP','بروتوكول نقل خفيف لا يضمن التسليم أو الترتيب.'],['Hash','بصمة ثابتة الطول لمدخلات مختلفة الطول.'],['MFA','مصادقة تستخدم أكثر من عامل مستقل.'],['API','واجهة منظمة تسمح للبرامج بالتواصل.'],['CSP','سياسة تحدد المصادر المسموح للمتصفح تحميلها.'],['XSS','ضعف يجعل محتوى غير موثوق يُفسر كتعليمات داخل الصفحة.'],['CSRF','إرسال طلب غير مرغوب باستخدام سياق مصادقة المتصفح.'],['IDOR','ضعف في التحقق من ملكية مورد أو صلاحية الوصول إليه.'],['SIEM','منصة تجمع الأحداث الأمنية وتربطها وتساعد على التحقيق.'],['SOC','فريق وعمليات وتقنيات لمراقبة الأمن والاستجابة.'],['CVE','معرّف عام موحد لثغرة أو تعرض أمني معروف.'],['CVSS','نظام لتقدير شدة الثغرات، ويحتاج إلى سياق الأصل.'],['Rate Limiting','تحديد عدد الطلبات المسموح بها ضمن نافذة زمنية.'],['Zero Trust','نهج لا يمنح الثقة تلقائيًا ويعيد التحقق من السياق والصلاحية.']
  ];

  function loadLessons() { lessons = window.Shadow19Academy?.getLessons?.() || []; return lessons; }
  function stats() {
    loadLessons();
    const passed = new Set(window.Shadow19Academy?.getPassedIds?.() || []);
    const count = lessons.filter((x) => passed.has(x.lesson.id)).length;
    const levels = [...new Map(lessons.map((x) => [x.level.number, x.level])).values()];
    const completedLevels = levels.filter((level) => level.lessons.length > 0 && level.lessons.every((lesson) => passed.has(lesson.id))).length;
    const total = lessons.length;
    const xp = count * 25 + completedLevels * 100;
    const log = safeParse(KEYS.log, {});
    const days = Object.keys(log).filter((d) => Number(log[d]) > 0).sort();
    let streak = 0;
    const cursor = new Date();
    const today = cursor.toISOString().slice(0,10);
    if (!log[today]) cursor.setDate(cursor.getDate() - 1);
    while (log[cursor.toISOString().slice(0,10)]) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
    const rank = xp >= 2500 ? 'قائد العمليات' : xp >= 1200 ? 'خبير دفاع' : xp >= 500 ? 'محلل متقدم' : xp >= 150 ? 'متدرّب نشط' : 'مستكشف جديد';
    return { count, total, xp, streak, days: days.length, rank, percent: Math.round(count / Math.max(1,total) * 100) };
  }
  function render() {
    const nav = document.querySelector('.side-nav');
    if (!nav || $('page-student-hub')) return;
    const page = document.createElement('section');
    page.className = 'page'; page.id = 'page-student-hub';
    page.innerHTML = `
      <div class="page-intro"><div><span class="section-kicker">STUDENT COMMAND / PERSONAL PROGRESS</span><h2>مركز المتعلّم</h2><p>20 ميزة تساعدك تتعلم وتراجع وتتابع تقدمك من غير ما تفصل عن رحلة SHADOW_19.</p></div></div>
      <section class="student-stats-grid" id="hubStats"></section>
      <div class="student-hub-grid">
        <section class="panel hub-panel hub-wide"><div class="panel-head"><div><span class="section-kicker">01 / SMART SEARCH</span><h3>ابحث داخل الكتب والدروس</h3></div><span class="mini-badge">FEATURE 06</span></div><input id="hubSearch" class="studio-input" placeholder="اكتب اسم درس أو كلمة من الشرح…"><div id="hubSearchResults" class="hub-results"><p class="empty-state">ابدأ البحث في محتوى الأكاديمية.</p></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">02 / DAILY QUEST</span><h3>مهمة اليوم</h3></div><span>🎯</span></div><p id="hubDailyQuest">جارٍ تجهيز مهمتك…</p><button id="hubContinue" class="btn btn-primary btn-wide">ابدأ المهمة</button></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">03 / BADGES</span><h3>إنجازاتك</h3></div><span>🏅</span></div><div id="hubBadges" class="hub-badges"></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">04 / BOOKMARKS</span><h3>الدروس المحفوظة</h3></div><span>★</span></div><div id="hubBookmarks" class="hub-list"></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">05 / NOTES</span><h3>دفتر ملاحظاتك</h3></div><span>✎</span></div><div id="hubNotes" class="hub-list"></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">06 / FLASH CARDS</span><h3>بطاقات المراجعة</h3></div><span>🃏</span></div><div id="hubFlashCard" class="hub-flash-card">اضغط «اعرض الإجابة» لبدء المراجعة.</div><div class="hub-inline-actions"><button id="hubFlashReveal" class="btn btn-secondary">اعرض الإجابة</button><button id="hubFlashNext" class="btn btn-ghost">بطاقة تالية</button></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">07 / GLOSSARY</span><h3>قاموس المصطلحات</h3></div><span>⌕</span></div><input id="hubGlossarySearch" class="studio-input" placeholder="ابحث عن مصطلح…"><div id="hubGlossary" class="hub-glossary"></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">08 / STUDY TIMER</span><h3>مؤقت التركيز</h3></div><span>◷</span></div><div class="hub-timer" id="hubTimer">25:00</div><div class="hub-inline-actions"><button id="hubTimerStart" class="btn btn-primary">ابدأ</button><button id="hubTimerPause" class="btn btn-ghost">إيقاف مؤقت</button><button id="hubTimerReset" class="btn btn-secondary">إعادة</button></div><small class="studio-hint">كل جلسة مكتملة تضيف 25 دقيقة إلى سجل الدراسة على هذا الجهاز.</small></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">09 / WEEKLY TARGET</span><h3>هدفك الأسبوعي</h3></div><span>📈</span></div><label class="studio-label" for="hubGoal">عدد الدروس المستهدف أسبوعيًا: <b id="hubGoalValue">5</b></label><input id="hubGoal" class="studio-range" type="range" min="1" max="20" value="5"><p id="hubGoalStatus" class="panel-desc"></p></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">10 / ACTIVITY</span><h3>سجل النشاط</h3></div><span>▤</span></div><div id="hubActivity" class="hub-list"></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">11 / REVIEW QUEUE</span><h3>قائمة المراجعة</h3></div><span>↻</span></div><div id="hubReviewQueue" class="hub-list"></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">12 / STUDY PLAN</span><h3>خطة التعلم التالية</h3></div><span>🧭</span></div><p id="hubPlan"></p><button class="btn btn-secondary btn-wide" id="hubOpenAcademy">افتح الأكاديمية</button></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">13 / REMINDERS</span><h3>تنبيهات المذاكرة</h3></div><span>🔔</span></div><p class="panel-desc">فعّل إشعارات المتصفح لتلقي تنبيه عند انتهاء جلسة التركيز أو ظهور دعم التحديثات أثناء فتح التطبيق.</p><button class="btn btn-secondary btn-wide" id="hubEnableNotify">تفعيل الإشعارات</button><small id="hubNotifyStatus" class="studio-hint"></small></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">14 / READING MODE</span><h3>وضع القراءة</h3></div><span>Aa</span></div><label class="studio-label" for="hubFontSize">حجم نص الدرس: <b id="hubFontSizeLabel">15</b>px</label><input id="hubFontSize" class="studio-range" type="range" min="13" max="22" value="15"><p class="panel-desc">يُحفظ الاختيار على جهازك ويطبّق على نافذة قراءة الدروس.</p></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">15 / AUDIO CONTROL</span><h3>سرعة القراءة الصوتية</h3></div><span>♫</span></div><select id="hubAudioRate" class="studio-input"><option value="0.85">هادئة 0.85×</option><option value="1" selected>طبيعية 1×</option><option value="1.15">سريعة 1.15×</option><option value="1.3">سريعة جدًا 1.3×</option></select><p class="panel-desc">يتم اختيار السرعة من نافذة كل درس تلقائيًا.</p></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">16 / COLOR IDENTITY</span><h3>مظهر المنصة</h3></div><span>◐</span></div><div class="hub-inline-actions"><button class="btn btn-secondary" data-theme="green">أخضر</button><button class="btn btn-secondary" data-theme="red">أحمر</button><button class="btn btn-secondary" data-theme="blue">أزرق</button><button class="btn btn-secondary" data-theme="amber">ذهبي</button></div></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">17 / QUIZ RECORD</span><h3>سجل الاختبارات</h3></div><span>✓</span></div><p id="hubQuizRecord"></p></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">18 / BACKUP</span><h3>نسخة احتياطية للتقدم</h3></div><span>⬇</span></div><button id="hubExport" class="btn btn-secondary btn-wide">تصدير تقدمي وملاحظاتي</button><label class="studio-label" for="hubImport">استيراد نسخة احتياطية</label><input id="hubImport" class="studio-file" type="file" accept="application/json,.json"><small class="studio-hint">يستورد الملاحظات والمحفوظات والإعدادات فقط؛ لا ينقل اجتياز الاختبارات حتى لا يمكن تخطي الدروس بملف جاهز.</small></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">19 / CERTIFICATE</span><h3>شهادة الإنجاز</h3></div><span>🏆</span></div><p id="hubCertificateText"></p><button id="hubCertificate" class="btn btn-primary btn-wide">عرض وطباعة الشهادة</button></section>
        <section class="panel hub-panel"><div class="panel-head"><div><span class="section-kicker">20 / PERSONAL PROFILE</span><h3>ملف المتعلّم</h3></div><span>◉</span></div><label class="studio-label" for="hubNickname">اسم العرض المحلي</label><input id="hubNickname" class="studio-input" maxlength="32" placeholder="اكتب اسمك"><button id="hubSaveProfile" class="btn btn-secondary btn-wide">حفظ الملف الشخصي</button><small class="studio-hint">الاسم محلي على جهازك ولا ينشر للعامة.</small></section>
      </div>`;
    const footer = document.querySelector('.app-footer');
    document.querySelector('.main-area').insertBefore(page, footer);
    bind(); refresh();
  }
  function lessonRow(entry, suffix = '') {
    return `<button type="button" class="hub-row" data-hub-open="${esc(entry.lesson.id)}"><span>${esc(entry.lesson.title)}</span><small>${suffix || esc(entry.level.title)}</small></button>`;
  }
  function refresh() {
    const s = stats();
    $('hubStats').innerHTML = [
      ['الدروس المجتازة',`${s.count}/${s.total}`,'▤'],['نقاط الخبرة',`${s.xp} XP`,'⭐'],['الرتبة الحالية',s.rank,'♛'],['سلسلة التعلم',`${s.streak} يوم`,'🔥']
    ].map(([label,value,icon])=>`<article class="hub-stat"><span>${icon}</span><small>${label}</small><b>${esc(value)}</b></article>`).join('');
    const passed = new Set(window.Shadow19Academy?.getPassedIds?.() || []);
    const next = lessons.find((x) => !passed.has(x.lesson.id));
    $('hubDailyQuest').textContent = next ? `مهمتك: اقرأ «${next.lesson.title}» واجتز اختبار الأسئلة العشرة.` : 'أنهيت كل الدروس! راجع المحفوظات أو أعد الاختبارات لرفع مستواك.';
    $('hubContinue').disabled = !next;
    $('hubContinue').dataset.lesson = next?.lesson.id || '';
    const badgeItems = [
      ['🧭','بداية الرحلة',s.count>=1],['🛡️','أول 5 اختبارات',s.count>=5],['🔍','10 دروس',s.count>=10],['⚙️','25 درسًا',s.count>=25],['🏅','إكمال نصف المسار',s.percent>=50],['👑','إكمال الأكاديمية',s.count===s.total]
    ];
    $('hubBadges').innerHTML = badgeItems.map(([icon,name,ok])=>`<div class="hub-badge ${ok?'earned':''}"><b>${icon}</b><small>${name}</small><i>${ok?'مكتسبة':'مقفولة'}</i></div>`).join('');
    const bookmarks = new Set(safeParse(KEYS.bookmarks, []));
    $('hubBookmarks').innerHTML = lessons.filter((x)=>bookmarks.has(x.lesson.id)).map((x)=>lessonRow(x,'محفوظ للمراجعة')).join('') || '<p class="empty-state">لم تحفظ أي درس بعد. افتح درسًا واضغط «حفظ للمراجعة».</p>';
    const notes = safeParse(KEYS.notes, {});
    $('hubNotes').innerHTML = Object.entries(notes).map(([id,note])=>{ const entry=lessons.find(x=>x.lesson.id===id); return entry ? `<article class="hub-note"><b>${esc(entry.lesson.title)}</b><p>${esc(note).slice(0,180)}</p>${lessonRow(entry,'فتح الدرس')}</article>` : ''; }).join('') || '<p class="empty-state">ملاحظاتك المحفوظة ستظهر هنا.</p>';
    $('hubActivity').innerHTML = Object.entries(safeParse(KEYS.log,{})).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,7).map(([day,count])=>`<div class="hub-activity-row"><span>${esc(day)}</span><b>${Number(count)||0} نشاط</b></div>`).join('') || '<p class="empty-state">ابدأ أول اختبار لتسجيل نشاطك.</p>';
    const queue = lessons.filter((x)=>bookmarks.has(x.lesson.id) || passed.has(x.lesson.id)).slice(0,12);
    $('hubReviewQueue').innerHTML = queue.map((x)=>lessonRow(x,passed.has(x.lesson.id)?'مكتمل — مراجعة':'محفوظ')).join('') || '<p class="empty-state">قائمة المراجعة فارغة حاليًا.</p>';
    $('hubPlan').textContent = next ? `خطتك: ابدأ بـ «${next.lesson.title}»، ثم أكمل الاختبار. لا تنتقل للدرس التالي قبل اجتياز الحالي.` : 'أكملت المسار بالكامل. حافظ على المراجعة الدورية وحدث معارفك.';
    const goal = Number(localStorage.getItem(KEYS.goal) || 5); $('hubGoal').value = String(Math.max(1,Math.min(20,goal))); $('hubGoalValue').textContent = String(goal);
    $('hubGoalStatus').textContent = `هدفك الحالي ${goal} دروس أسبوعيًا. تقدمك الكلي ${s.percent}%.`;
    $('hubQuizRecord').textContent = `اجتزت ${s.count} من ${s.total} اختبارًا. كل اختبار يتكون من 10 أسئلة ولا يفتح التالي إلا بعد النجاح.`;
    $('hubCertificateText').textContent = s.count === s.total ? 'مبروك! أتممت كل الدروس والاختبارات.' : `تحتاج إلى اجتياز ${s.total-s.count} اختبارًا آخر لإصدار شهادة إكمال المسار.`;
    $('hubCertificate').disabled = s.count !== s.total;
    const prefs = safeParse(KEYS.prefs, {font:15,rate:1,nickname:''});
    $('hubFontSize').value = String(prefs.font || 15); $('hubFontSizeLabel').textContent=String(prefs.font||15);
    $('hubAudioRate').value = String(prefs.rate || 1); $('hubNickname').value = prefs.nickname || '';
  }
  function renderSearch(query) {
    const q = String(query || '').trim().toLowerCase();
    const results = !q ? [] : lessons.filter(({level,lesson}) => `${lesson.title} ${level.title} ${(lesson.blocks||[]).map(b=>b.join(' ')).join(' ')}`.toLowerCase().includes(q)).slice(0,25);
    $('hubSearchResults').innerHTML = results.map((entry)=>lessonRow(entry, entry.level.title)).join('') || `<p class="empty-state">${q?'لا توجد نتائج مطابقة.':'ابدأ البحث في محتوى الأكاديمية.'}</p>`;
  }
  function showFlash() {
    const cards = lessons.flatMap(({lesson}) => (lesson.blocks||[]).map(([heading,body])=>({q:`اشرح مفهوم: ${heading} — ${lesson.title}`,a:String(body).slice(0,850)})));
    if (!cards.length) return;
    flashIndex = (flashIndex + cards.length) % cards.length;
    save(KEYS.lastFlash, flashIndex);
    const item = cards[flashIndex]; flashRevealed=false;
    $('hubFlashCard').innerHTML = `<b>${esc(item.q)}</b><p class="hub-flash-answer" hidden>${esc(item.a)}</p>`;
    $('hubFlashReveal').textContent='اعرض الإجابة';
  }
  function renderGlossary(query='') {
    const q=query.toLowerCase();
    $('hubGlossary').innerHTML = glossary.filter(([term,desc])=>`${term} ${desc}`.toLowerCase().includes(q)).map(([term,desc])=>`<article class="hub-glossary-item"><b>${esc(term)}</b><p>${esc(desc)}</p></article>`).join('') || '<p class="empty-state">لا يوجد مصطلح مطابق.</p>';
  }
  function stopTimer() { if (timer) window.clearInterval(timer); timer=null; }
  function showTimer() { $('hubTimer').textContent = `${String(Math.floor(secondsLeft/60)).padStart(2,'0')}:${String(secondsLeft%60).padStart(2,'0')}`; }
  function bind() {
    $('hubSearch').addEventListener('input',e=>renderSearch(e.target.value));
    $('hubGlossarySearch').addEventListener('input',e=>renderGlossary(e.target.value));
    $('hubContinue').addEventListener('click',e=>{ const id=e.currentTarget.dataset.lesson; if(id) window.Shadow19Academy?.openLesson?.(id); });
    $('hubOpenAcademy').addEventListener('click',()=>{ if (typeof window.setPage === 'function') window.setPage('academy'); });
    $('hubFlashReveal').addEventListener('click',()=>{ const answer=$('hubFlashCard').querySelector('.hub-flash-answer'); if(!answer)return; flashRevealed=!flashRevealed; answer.hidden=!flashRevealed; $('hubFlashReveal').textContent=flashRevealed?'اخفِ الإجابة':'اعرض الإجابة'; });
    $('hubFlashNext').addEventListener('click',()=>{ flashIndex+=1; showFlash(); });
    $('hubGoal').addEventListener('input',e=>{localStorage.setItem(KEYS.goal,e.target.value);$('hubGoalValue').textContent=e.target.value;$('hubGoalStatus').textContent=`هدفك الحالي ${e.target.value} دروس أسبوعيًا.`;});
    $('hubTimerStart').addEventListener('click',()=>{ if(timer)return; timer=window.setInterval(()=>{secondsLeft=Math.max(0,secondsLeft-1);showTimer();if(secondsLeft===0){stopTimer();const log=safeParse(KEYS.log,{});const day=new Date().toISOString().slice(0,10);log[day]=(Number(log[day])||0)+1;save(KEYS.log,log);if(window.Notification?.permission==='granted')new Notification('SHADOW_19',{body:'انتهت جلسة التركيز. خذ استراحة قصيرة.'});refresh();}},1000); });
    $('hubTimerPause').addEventListener('click',stopTimer);
    $('hubTimerReset').addEventListener('click',()=>{stopTimer();secondsLeft=25*60;showTimer();});
    $('hubEnableNotify').addEventListener('click',async()=>{if(!('Notification'in window)){$('hubNotifyStatus').textContent='المتصفح لا يدعم الإشعارات.';return;}const permission=await Notification.requestPermission();$('hubNotifyStatus').textContent=permission==='granted'?'تم تفعيل الإشعارات لهذا الجهاز.':'لم يتم منح الإذن.';if(permission==='granted')new Notification('SHADOW_19',{body:'الإشعارات جاهزة.'});});
    $('hubFontSize').addEventListener('input',e=>{const p=safeParse(KEYS.prefs,{});p.font=Number(e.target.value);save(KEYS.prefs,p);$('hubFontSizeLabel').textContent=e.target.value;document.documentElement.style.setProperty('--lesson-font-size',`${e.target.value}px`);});
    $('hubAudioRate').addEventListener('change',e=>{const p=safeParse(KEYS.prefs,{});p.rate=Number(e.target.value);save(KEYS.prefs,p);});
    $('hubExport').addEventListener('click',()=>{const backup={app:'SHADOW_19',schemaVersion:3,createdAt:new Date().toISOString(),bookmarks:safeParse(KEYS.bookmarks,[]),notes:safeParse(KEYS.notes,{}),studyLog:safeParse(KEYS.log,{}),goal:localStorage.getItem(KEYS.goal)||'5',prefs:safeParse(KEYS.prefs,{})};const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='shadow19-learning-backup.json';a.click();URL.revokeObjectURL(url);});
    $('hubImport').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(data.app!=='SHADOW_19'||!['bookmarks','notes','studyLog','prefs'].some(k=>k in data))throw new Error('ملف النسخة الاحتياطية غير صالح.');const valid=new Set(lessons.map(x=>x.lesson.id));save(KEYS.bookmarks,Array.isArray(data.bookmarks)?data.bookmarks.filter(id=>valid.has(id)):[]);save(KEYS.notes,data.notes&&typeof data.notes==='object'?data.notes:{});save(KEYS.log,data.studyLog&&typeof data.studyLog==='object'?data.studyLog:{});if(data.goal)localStorage.setItem(KEYS.goal,String(data.goal));if(data.prefs)save(KEYS.prefs,data.prefs);refresh();window.renderAcademy?.();alert('تم استيراد الملاحظات والمحفوظات والإعدادات. اجتياز الاختبارات لا يُستورد؛ يجب حلها لفتح الدروس.');}catch(err){alert(err.message||'تعذر استيراد الملف.');}finally{e.target.value='';}});
    $('hubCertificate').addEventListener('click',()=>{const s=stats();if(s.count!==s.total)return;const w=window.open('','_blank');if(!w)return;w.document.write(`<html lang="ar" dir="rtl"><meta charset="utf-8"><title>شهادة SHADOW_19</title><style>body{font-family:Arial;text-align:center;padding:70px;color:#10271b}main{border:8px double #198754;padding:50px}h1{font-size:38px}p{font-size:20px}</style><main><h1>شهادة إتمام SHADOW_19</h1><p>تشهد الأكاديمية بأن المتعلّم أكمل جميع الدروس والاختبارات بنجاح.</p><h2>${esc(s.rank)}</h2><p>${s.count} درسًا • ${s.xp} نقطة خبرة</p><small>${new Date().toLocaleDateString('ar-EG')}</small></main><script>window.print()<\/script></html>`);w.document.close();});
    $('hubSaveProfile').addEventListener('click',()=>{const p=safeParse(KEYS.prefs,{});p.nickname=$('hubNickname').value.trim().slice(0,32);save(KEYS.prefs,p);alert('تم حفظ اسم العرض على هذا الجهاز.');});
    document.addEventListener('click',e=>{const b=e.target.closest('[data-hub-open]');if(b)window.Shadow19Academy?.openLesson?.(b.dataset.hubOpen);});
  }
  function init() { renderGlossary(); showFlash(); showTimer(); }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{render();init();},{once:true});else{render();init();}
  window.Shadow19Hub={refresh};
})();
