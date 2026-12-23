(() => {
 const content=document.getElementById("pageContent");
 const title=document.getElementById("pageTitle");
 const sidebar=document.getElementById("sidebar");
 let currentPage="dashboard";
 const moduleById=id=>window.CWX_MODULES.find(m=>m.id===id);

 function safe(text){return String(text).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 function setActive(id){
   document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===id));
 }
 function dashboard(){
   title.textContent="لوحة القيادة";
   content.innerHTML=`
    <div class="hero"><div><p class="eyebrow">WELCOME TO THE NEXT LEVEL</p><h2>عالمك الرقمي، تحت <em>سيطرتك.</em></h2>
    <p>منصة تعليمية وعملية للأمن السيبراني، أدوات تحليل محلية، مختبرات تدريب آمنة، ومساحة قابلة للتطوير.</p>
    <button class="primary-btn" data-go="academy">ابدأ التعلّم <span>←</span></button></div>
    <div class="hero-orb" aria-hidden="true"><div class="orb-core">CX</div><span class="orbit orbit-one"></span><span class="orbit orbit-two"></span></div></div>
    <div class="section-heading"><div><span class="eyebrow">OVERVIEW</span><h2>نظرة عامة</h2></div><span class="muted">نسخة أولية — لا تعرض بيانات مباشرة بعد</span></div>
    <div class="stats-grid">
      <article class="stat-card"><span>الأقسام الرئيسية</span><strong>09</strong><small>قابلة للتوسّع</small></article>
      <article class="stat-card"><span>الأدوات المحلية</span><strong>07</strong><small>متاحة داخل المتصفح</small></article>
      <article class="stat-card"><span>المختبرات</span><strong>03</strong><small>تدريبات آمنة مبدئية</small></article>
      <article class="stat-card"><span>حالة الواجهة</span><strong class="green-text">جاهز</strong><small>الإصدار الأولي</small></article>
    </div>
    <div class="section-heading"><div><span class="eyebrow">EXPLORE MODULES</span><h2>استكشف الأقسام</h2></div></div>
    <div class="module-grid">${window.CWX_MODULES.map(card).join("")}</div>
    <div class="notice"><b>تنبيه أمني:</b> استخدم أدوات الفحص على أجهزتك وأنظمتك أو على الأنظمة التي تملك تصريحًا صريحًا لاختبارها.</div>`;
 }
 function card(m){return `<button class="module-card" data-go="${m.id}"><span class="module-icon">${m.icon}</span><h3>${safe(m.title)}</h3><p>${safe(m.desc)}</p></button>`;}
 function renderModule(id){
   const m=moduleById(id); if(!m){dashboard();return;}
   currentPage=id; title.textContent=m.title;
   const cards=m.tools.map((t,i)=>`<article class="tool-item"><h3>${safe(t[0])}</h3><p>${safe(t[1])}</p>${t[2]?`<button class="secondary-btn" data-tool="${safe(t[2])}">فتح الأداة</button>`:""}</article>`).join("");
   content.innerHTML=`<button class="back-link" data-go="dashboard">→ العودة للوحة القيادة</button>
    <div class="page-panel"><span class="eyebrow">CYBER WORLD X MODULE</span><h2>${safe(m.title)}</h2><p class="tool-description">${safe(m.desc)}</p>
    <div class="tool-list">${cards}</div></div>`;
 }
 const toolInfo={
  subnet:{name:"حاسبة الشبكات الفرعية",hint:"مثال: 192.168.1.10/24",button:"احسب"},
  ip:{name:"محلل عنوان IPv4",hint:"مثال: 192.168.1.10",button:"تحليل"},
  ports:{name:"مرجع المنافذ",hint:"مثال: 443",button:"بحث"},
  url:{name:"محلل الرابط",hint:"https://example.com",button:"حلّل"},
  json:{name:"منسق JSON",hint:'{"status":"ok"}',button:"تحقق ورتّب",area:true},
  base64:{name:"أداة Base64",hint:"اكتب النص هنا",button:"حوّل",area:true},
  hash:{name:"مولّد SHA-256",hint:"اكتب النص المراد حساب بصمته",button:"احسب البصمة",area:true}
 };
 function openTool(id){
   const info=toolInfo[id];if(!info)return;
   title.textContent=info.name;
   content.innerHTML=`<button class="back-link" data-go="${safe(currentPage)}">→ رجوع للقسم</button>
   <div class="page-panel"><span class="eyebrow">LOCAL BROWSER TOOL</span><h2>${safe(info.name)}</h2>
   <p class="tool-description">تُعالج البيانات داخل متصفحك في هذه النسخة. لا ترسل مدخلات حساسة.</p>
   <label class="form-label" for="toolInput">المدخلات</label>
   ${info.area?`<textarea id="toolInput" rows="7" placeholder="${safe(info.hint)}"></textarea>`:`<div class="input-row"><input id="toolInput" placeholder="${safe(info.hint)}"><button id="runTool">${safe(info.button)}</button></div>`}
   ${info.area?`<div class="input-row"><button id="runTool">${safe(info.button)}</button>${id==="base64"?'<button class="secondary-btn" id="decodeTool">فك Base64</button>':""}</div>`:""}
   <div class="result" id="toolResult" role="status"></div></div>`;
   const run=async mode=>{
     const out=document.getElementById("toolResult"),input=document.getElementById("toolInput");
     if(!out||!input)return;
     out.textContent="جارٍ التنفيذ...";
     try{
       let result;
       if(id==="base64") result=window.CWX_TOOLS.base64(input.value,mode||"encode");
       else if(id==="hash") result=await window.CWX_TOOLS.hash(input.value);
       else result=window.CWX_TOOLS[id](input.value);
       out.textContent=result;
     }catch(e){out.textContent="خطأ: "+e.message;out.style.color="#ff9b91";}
   };
   document.getElementById("runTool").addEventListener("click",()=>run());
   const decode=document.getElementById("decodeTool");if(decode)decode.addEventListener("click",()=>run("decode"));
   const input=document.getElementById("toolInput");
   if(!info.area)input.addEventListener("keydown",e=>{if(e.key==="Enter")run();});
 }
 function navigate(id){
   sidebar.classList.remove("open");
   currentPage=id;setActive(id);
   if(id==="dashboard")dashboard();else renderModule(id);
 }
 document.addEventListener("click",e=>{
   const go=e.target.closest("[data-go]");if(go){navigate(go.dataset.go);return;}
   const tool=e.target.closest("[data-tool]");if(tool){openTool(tool.dataset.tool);return;}
 });
 document.getElementById("mainNav").addEventListener("click",e=>{
   const btn=e.target.closest("[data-page]");if(btn)navigate(btn.dataset.page);
 });
 document.getElementById("menuBtn").addEventListener("click",()=>sidebar.classList.toggle("open"));
 document.getElementById("langBtn").addEventListener("click",()=>{
   const b=document.getElementById("langBtn");
   b.textContent=b.textContent==="EN"?"AR":"EN";
   alert("الواجهة الإنجليزية الكاملة ستُضاف في مرحلة الترجمة القادمة. هذه النسخة عربية.");
 });
 dashboard();
})();
