(() => {
  "use strict";
  const $g = id => document.getElementById(id);
  const root = $g("globalNetworkScreen");
  if (!root) return;
  const cache = new Map();
  const TTL = { countries: 24*60*60*1000, currency: 4*60*60*1000, quake: 60*1000, events: 5*60*1000, news: 5*60*1000 };
  let countries = [];
  let activeTab = "map";
  let mapInstance = null;
  let mapMarkers = null;
  let quakeMapLayer = null;
  let eventMapLayer = null;
  let leafletPromise = null;
  let clockTimer = null;
  let clockZones = [
    {zone:"Africa/Cairo", label:"القاهرة"}, {zone:"Europe/London",label:"لندن"},
    {zone:"America/New_York",label:"نيويورك"}, {zone:"Asia/Dubai",label:"دبي"},
    {zone:"Asia/Riyadh",label:"الرياض"}, {zone:"Asia/Tokyo",label:"طوكيو"}
  ];

  function setStatus(text) { const el=$g("gnStatusText"); if(el) el.textContent=text; const last=$g("gnLastUpdate"); if(last) last.textContent=new Intl.DateTimeFormat("ar-EG",{hour:"2-digit",minute:"2-digit"}).format(new Date()); }
  function setNetworkState() { const el=$g("gnNetworkState"); if(el)el.textContent=navigator.onLine?"متصل":"غير متصل"; }
  function fmtDate(value) { if(!value)return "الوقت غير متاح"; const raw=String(value); const gdelt=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(raw); const normalized=gdelt?`${gdelt[1]}-${gdelt[2]}-${gdelt[3]}T${gdelt[4]}:${gdelt[5]}:${gdelt[6]}Z`:raw; const d=new Date(normalized); return Number.isNaN(d.getTime())?raw:new Intl.DateTimeFormat("ar-EG",{dateStyle:"medium",timeStyle:"short"}).format(d); }
  function number(value) { const n=Number(value); return Number.isFinite(n)?new Intl.NumberFormat("ar-EG").format(n):"غير متاح"; }
  function escapeText(value) { return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch])); }
  function safeUrl(value) { try { const u=new URL(value); return ["https:","http:"].includes(u.protocol)?u.href:""; } catch { return ""; } }
  function showError(hostId, message) { const host=$g(hostId); if(!host)return; host.replaceChildren(); const box=document.createElement("div");box.className="gn-error";box.textContent=message;host.append(box); }
  function showLoading(hostId,message="جاري تحميل البيانات...") { const host=$g(hostId); if(!host)return;host.replaceChildren();const el=document.createElement("div");el.className="gn-loading";el.textContent=message;host.append(el); }
  async function fetchJSON(url, options={}) {
    const key=options.cacheKey;
    const ttl=options.ttl||0;
    if(key&&cache.has(key)){const item=cache.get(key);if(Date.now()-item.time<ttl)return item.data;}
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),options.timeout||16000);
    try {
      const response=await fetch(url,{method:"GET",signal:controller.signal,headers:{Accept:"application/json"},cache:"no-store"});
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const data=await response.json();
      if(key)cache.set(key,{time:Date.now(),data});
      return data;
    } catch(error) {
      if(error.name==="AbortError")throw new Error("انتهت مهلة الاتصال بمصدر البيانات.");
      throw error;
    } finally { clearTimeout(timer); }
  }
  function safeLink(url,label) { const href=safeUrl(url); if(!href)return null;const a=document.createElement("a");a.href=href;a.target="_blank";a.rel="noopener noreferrer";a.className="gn-link";a.textContent=label||"فتح المصدر";return a; }
  function itemCard(host, title, description, meta, url, label="فتح المصدر") {
    const row=document.createElement("article");row.className="gn-item";const main=document.createElement("div");main.className="gn-item-main";
    const h=document.createElement("strong");h.textContent=title||"بدون عنوان";main.append(h);
    if(description){const p=document.createElement("p");p.textContent=description;main.append(p);}
    if(meta){const sm=document.createElement("small");sm.textContent=meta;main.append(sm);}
    if(url){const a=safeLink(url,label);if(a){const wrap=document.createElement("div");wrap.style.marginTop="6px";wrap.append(a);main.append(wrap);}}
    row.append(main);host.append(row);
  }
  function openScreen(tab="map") {
    document.querySelectorAll(".screen").forEach(screen=>screen.hidden=true);
    root.hidden=false;selectTab(tab);setNetworkState();setStatus("الشبكة الدولية مفتوحة — يتم تحميل البيانات عند الطلب");
    if(tab==="map")initMap();
    if(tab==="countries")loadCountries();
    if(tab==="news")loadNews(false);
    if(tab==="time")startClocks();
    if(tab==="quakes")loadQuakes(false);
    if(tab==="events")loadEvents(false);
  }
  function closeScreen() { root.hidden=true;const main=$g("mainScreen");if(main)main.hidden=false;if(clockTimer){clearInterval(clockTimer);clockTimer=null;} }
  function selectTab(tab) {
    activeTab=tab;
    root.querySelectorAll("[data-gn-tab]").forEach(b=>b.classList.toggle("active",b.dataset.gnTab===tab));
    root.querySelectorAll("[data-gn-pane]").forEach(p=>p.classList.toggle("active",p.dataset.gnPane===tab));
    if(tab==="map")setTimeout(()=>mapInstance?.invalidateSize?.(),120);
    if(tab==="time")startClocks();else if(clockTimer){clearInterval(clockTimer);clockTimer=null;}
    if(tab==="countries"&&!countries.length)loadCountries();
    if(tab==="news"&&!$g("gnNewsList")?.dataset.loaded)loadNews(false);
    if(tab==="quakes"&&!$g("gnQuakeList")?.dataset.loaded)loadQuakes(false);
    if(tab==="events"&&!$g("gnEventsList")?.dataset.loaded)loadEvents(false);
  }
  $g("blackGlobalOpenBtn")?.addEventListener("click",()=>openScreen("map"));
  $g("blackGlobalBackBtn")?.addEventListener("click",closeScreen);
  $g("gnTabs")?.addEventListener("click",event=>{const button=event.target.closest("[data-gn-tab]");if(button)selectTab(button.dataset.gnTab);});
  window.addEventListener("online",()=>{setNetworkState();setStatus("عاد الاتصال بالإنترنت");});
  window.addEventListener("offline",()=>{setNetworkState();setStatus("لا يوجد اتصال — البيانات الحية قد لا تعمل");});

  function loadLeaflet() {
    if(window.L)return Promise.resolve(window.L);
    if(leafletPromise)return leafletPromise;
    leafletPromise=new Promise((resolve,reject)=>{
      const css=document.createElement("link");css.rel="stylesheet";css.href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";document.head.append(css);
      const script=document.createElement("script");script.src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";script.async=true;
      script.onload=()=>window.L?resolve(window.L):reject(new Error("تعذر تهيئة مكتبة الخريطة"));script.onerror=()=>reject(new Error("تعذر تحميل مكتبة الخريطة من CDN"));document.head.append(script);
    });
    return leafletPromise;
  }
  async function initMap() {
    if(mapInstance){setTimeout(()=>mapInstance.invalidateSize(),80);return;}
    const box=$g("gnMap");if(!box)return;box.innerHTML='<div class="gn-loading">جاري تهيئة الخريطة...</div>';
    try {
      const L=await loadLeaflet();box.replaceChildren();
      mapInstance=L.map(box,{worldCopyJump:true,scrollWheelZoom:true,maxZoom:13}).setView([22,15],2);
      const streetLayer=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(mapInstance);
      const satelliteDate=new Date(Date.now()-86400000).toISOString().slice(0,10);
      const satelliteLayer=L.tileLayer(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${satelliteDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpeg`,{maxNativeZoom:9,maxZoom:13,attribution:'Imagery courtesy <a href="https://earthdata.nasa.gov/" target="_blank" rel="noopener">NASA GIBS / Earthdata</a>'});
      mapMarkers=L.layerGroup().addTo(mapInstance);
      quakeMapLayer=L.layerGroup().addTo(mapInstance);
      eventMapLayer=L.layerGroup().addTo(mapInstance);
      L.control.layers({"خريطة الشوارع — OpenStreetMap":streetLayer,[`صور الأقمار الصناعية NASA — ${satelliteDate}`]:satelliteLayer},{"نتائج البحث":mapMarkers,"الزلازل المسجلة":quakeMapLayer,"أحداث NASA":eventMapLayer},{collapsed:true}).addTo(mapInstance);
      mapInstance.on("tileerror",()=>{$g("gnMapStatus").textContent="تعذر تحميل بعض مربعات الخريطة. تحقق من الاتصال أو جرّب لاحقًا.";});
      $g("gnMapStatus").textContent="الخريطة جاهزة. من قائمة الطبقات يمكنك اختيار صور الأقمار الصناعية اليومية من NASA (ليست بثًا حيًا)، وإظهار مواقع الزلازل والأحداث الطبيعية.";
      setTimeout(()=>mapInstance.invalidateSize(),100);
      loadQuakes(false);loadEvents(false);
    } catch(error) { leafletPromise=null;box.replaceChildren();const e=document.createElement("div");e.className="gn-error";e.textContent=error.message+" — يمكنك استخدام البحث والمصادر الأخرى حتى عودة الخدمة.";box.append(e);$g("gnMapStatus").textContent="الخريطة غير متاحة حاليًا. يمكنك إعادة المحاولة."; }
  }
  async function geocodeMap() {
    const query=$g("gnMapSearch")?.value.trim();if(!query){$g("gnMapStatus").textContent="اكتب اسم مدينة أو دولة أولًا.";return;}
    $g("gnMapStatus").textContent="جاري البحث عن الموقع...";
    try {
      const data=await fetchJSON("https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(query)+"&count=5&language=ar&format=json",{timeout:12000});
      const result=data.results?.[0];if(!result)throw new Error("لم يتم العثور على موقع مطابق.");
      await initMap();if(!mapInstance)throw new Error("الخريطة غير متاحة الآن.");
      const L=window.L;mapInstance.setView([result.latitude,result.longitude],8);
      if(mapMarkers){mapMarkers.clearLayers();L.marker([result.latitude,result.longitude]).addTo(mapMarkers).bindPopup(`<b>${escapeText(result.name)}</b><br>${escapeText(result.country||"")}`).openPopup();}
      $g("gnMapStatus").textContent=`${result.name}${result.admin1?"، "+result.admin1:""} — ${result.country||""} · ${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)}`;
    } catch(error) {$g("gnMapStatus").textContent=error.message||"تعذر البحث عن الموقع.";}
  }
  $g("gnMapSearchBtn")?.addEventListener("click",geocodeMap);
  $g("gnMapSearch")?.addEventListener("keydown",e=>{if(e.key==="Enter")geocodeMap();});
  $g("gnMapResetBtn")?.addEventListener("click",async()=>{await initMap();if(mapInstance){mapInstance.setView([22,15],2);mapMarkers?.clearLayers();$g("gnMapStatus").textContent="تم عرض العالم كاملًا.";}});

  const countryUrl="https://restcountries.com/v3.1/all?fields=name,cca2,capital,region,subregion,population,flags,currencies,languages,area,timezones,latlng,maps";
  async function loadCountries(force=false) {
    const host=$g("gnCountryList");if(!host)return;
    if(countries.length&&!force){renderCountries();return;}
    showLoading("gnCountryList","جاري تحميل دليل الدول...");$g("gnCountryMeta").textContent="الاتصال بمصدر بيانات الدول";
    try {
      let data;
      if(!force&&cache.has("countries")&&Date.now()-cache.get("countries").time<TTL.countries)data=cache.get("countries").data;
      else data=await fetchJSON(countryUrl,{cacheKey:"countries",ttl:TTL.countries,timeout:20000});
      if(!Array.isArray(data))throw new Error("استجابة بيانات الدول غير متوقعة");
      countries=data.filter(c=>c?.name?.common).sort((a,b)=>a.name.common.localeCompare(b.name.common));
      $g("gnCountryCount").textContent=number(countries.length);
      $g("gnCountryMeta").textContent=`تم تحميل ${number(countries.length)} دولة/إقليم من REST Countries.`;renderCountries();
    } catch(error) {showError("gnCountryList","تعذر تحميل الدول: "+error.message+". جرّب التحديث أو افتح المصدر الرسمي من تبويب المصادر.");$g("gnCountryMeta").textContent="مصدر البيانات غير متاح حاليًا.";}
  }
  function renderCountries() {
    const host=$g("gnCountryList");if(!host)return;const q=($g("gnCountrySearch")?.value||"").trim().toLocaleLowerCase();
    const list=countries.filter(c=>[c.name?.common,c.name?.official,c.cca2,c.capital?.join(" "),c.region].join(" ").toLocaleLowerCase().includes(q));
    host.replaceChildren();if(!list.length){const e=document.createElement("div");e.className="gn-empty";e.textContent="لا توجد نتائج مطابقة.";host.append(e);return;}
    list.slice(0,240).forEach(country=>{const b=document.createElement("button");b.type="button";b.className="gn-country";b.dataset.countryCode=country.cca2||"";
      const flagUrl=safeUrl(country.flags?.png||country.flags?.svg||"");if(flagUrl){const img=document.createElement("img");img.loading="lazy";img.src=flagUrl;img.alt="علم "+country.name.common;b.append(img);}
      const span=document.createElement("span");span.textContent=country.name.common;const small=document.createElement("small");small.textContent=(country.capital||[]).join("، ")||country.region||"";span.append(small);b.append(span);host.append(b);
    });
    $g("gnCountryMeta").textContent=`عرض ${number(Math.min(list.length,240))} من ${number(countries.length)} نتيجة.`;
  }
  function showCountry(code) {
    const c=countries.find(x=>x.cca2===code);if(!c)return;const host=$g("gnCountryDetail");host.replaceChildren();const box=document.createElement("div");box.className="gn-detail";
    const h=document.createElement("h4");h.textContent=`${c.name.common} · ${c.cca2||""}`;box.append(h);
    const curr=Object.values(c.currencies||{}).map(x=>`${x.name||""}${x.symbol?" ("+x.symbol+")":""}`).filter(Boolean).join("، ")||"غير متاح";
    const langs=Object.values(c.languages||{}).join("، ")||"غير متاح";
    const details=[`الاسم الرسمي: ${c.name.official||c.name.common}`,`العاصمة: ${(c.capital||[]).join("، ")||"غير متاحة"}`,`القارة/المنطقة: ${[c.region,c.subregion].filter(Boolean).join(" — ")||"غير متاحة"}`,`عدد السكان: ${number(c.population)}`,`المساحة: ${c.area?number(Math.round(c.area))+" كم²":"غير متاحة"}`,`اللغات: ${langs}`,`العملة: ${curr}`,`المناطق الزمنية: ${(c.timezones||[]).join("، ")||"غير متاحة"}`];
    details.forEach(line=>{const p=document.createElement("p");p.textContent=line;box.append(p);});
    if(c.maps?.googleMaps){const a=safeLink(c.maps.googleMaps,"فتح الدولة على الخريطة");if(a)box.append(a);}
    host.append(box);host.scrollIntoView({behavior:"smooth",block:"nearest"});
  }
  $g("gnCountryList")?.addEventListener("click",e=>{const b=e.target.closest("[data-country-code]");if(b)showCountry(b.dataset.countryCode);});
  $g("gnCountrySearch")?.addEventListener("input",renderCountries);
  $g("gnCountryRefreshBtn")?.addEventListener("click",()=>{countries=[];cache.delete("countries");loadCountries(true);});

  const weatherDescriptions={0:"سماء صافية",1:"صحو غالبًا",2:"غائم جزئيًا",3:"غائم",45:"ضباب",48:"ضباب متجمد",51:"رذاذ خفيف",53:"رذاذ متوسط",55:"رذاذ كثيف",61:"مطر خفيف",63:"مطر متوسط",65:"مطر غزير",71:"ثلوج خفيفة",73:"ثلوج متوسطة",75:"ثلوج كثيفة",80:"زخات مطر خفيفة",81:"زخات مطر",82:"زخات مطر شديدة",95:"عاصفة رعدية",96:"عاصفة رعدية مع برد",99:"عاصفة رعدية شديدة"};
  async function loadWeather() {
    const city=$g("gnWeatherCity")?.value.trim();if(!city){showError("gnWeatherResult","اكتب اسم مدينة أولًا.");return;}
    showLoading("gnWeatherResult","جاري البحث عن المدينة وجلب الطقس...");
    try {
      const geo=await fetchJSON("https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(city)+"&count=1&language=ar&format=json",{timeout:12000});const place=geo.results?.[0];if(!place)throw new Error("لم يتم العثور على المدينة.");
      const url=`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=5&timezone=auto`;
      const data=await fetchJSON(url,{timeout:16000});const cur=data.current||{};const host=$g("gnWeatherResult");host.replaceChildren();
      const title=document.createElement("h3");title.textContent=`${place.name}${place.country?"، "+place.country:""}`;host.append(title);
      const desc=document.createElement("p");desc.className="gn-muted";desc.textContent=`${weatherDescriptions[cur.weather_code]||"حالة جوية غير مصنفة"} · التوقيت المحلي للموقع: ${data.timezone||"غير متاح"} · القياس: ${fmtDate(cur.time)}`;host.append(desc);
      const grid=document.createElement("div");grid.className="gn-weather-now";[[`${cur.temperature_2m??"—"}°`,"درجة الحرارة"],[`${cur.apparent_temperature??"—"}°`,"المحسوسة"],[`${cur.relative_humidity_2m??"—"}%`,"الرطوبة"],[`${cur.wind_speed_10m??"—"} km/h`,"سرعة الرياح"],[`${cur.precipitation??"—"} mm`,"الهطول الحالي"],[cur.is_day?"نهار":"ليل","الفترة"]].forEach(([v,l])=>{const cell=document.createElement("div");cell.className="gn-weather-cell";const strong=document.createElement("strong");strong.textContent=v;const small=document.createElement("small");small.textContent=l;cell.append(strong,small);grid.append(cell);});host.append(grid);
      const forecast=document.createElement("div");forecast.className="gn-grid";forecast.style.marginTop="10px";(data.daily?.time||[]).forEach((day,i)=>{const card=document.createElement("div");card.className="gn-card";const h=document.createElement("strong");h.textContent=fmtDate(day);const p=document.createElement("p");p.textContent=`العظمى ${data.daily.temperature_2m_max?.[i]??"—"}° · الصغرى ${data.daily.temperature_2m_min?.[i]??"—"}° · احتمال المطر ${data.daily.precipitation_probability_max?.[i]??"—"}%`;card.append(h,p);forecast.append(card);});host.append(forecast);
    } catch(error){showError("gnWeatherResult","تعذر جلب الطقس: "+error.message);}
  }
  $g("gnWeatherSearchBtn")?.addEventListener("click",loadWeather);
  $g("gnWeatherCity")?.addEventListener("keydown",e=>{if(e.key==="Enter")loadWeather();});

  const currencyNames={USD:"دولار أمريكي",EGP:"جنيه مصري",EUR:"يورو",GBP:"جنيه إسترليني",JPY:"ين ياباني",SAR:"ريال سعودي",AED:"درهم إماراتي",CAD:"دولار كندي",AUD:"دولار أسترالي",CHF:"فرنك سويسري",CNY:"يوان صيني",TRY:"ليرة تركية",KWD:"دينار كويتي",QAR:"ريال قطري",BHD:"دينار بحريني",JOD:"دينار أردني",MAD:"درهم مغربي",TND:"دينار تونسي",INR:"روبية هندية",BRL:"ريال برازيلي",ZAR:"راند جنوب أفريقي",SEK:"كرونة سويدية",NOK:"كرونة نرويجية",DKK:"كرونة دنماركية",SGD:"دولار سنغافوري",NZD:"دولار نيوزيلندي",KRW:"وون كوري"};
  async function populateCurrencies() {
    try {const data=await fetchJSON("https://api.frankfurter.dev/v1/currencies",{cacheKey:"currency-list",ttl:30*86400000,timeout:12000});const entries=Object.entries(data||{});for(const id of ["gnCurrencyFrom","gnCurrencyTo"]){const select=$g(id),current=select.value;select.replaceChildren();entries.forEach(([code,name])=>{const op=document.createElement("option");op.value=code;op.textContent=`${code} — ${currencyNames[code]||name}`;select.append(op);});if(entries.some(([code])=>code===current))select.value=current;else select.value=id==="gnCurrencyFrom"?"USD":"EGP";}}
    catch { /* static essential currency set stays available */ }
  }
  async function convertCurrency() {
    const amount=Number($g("gnCurrencyAmount")?.value),from=$g("gnCurrencyFrom")?.value,to=$g("gnCurrencyTo")?.value;
    if(!Number.isFinite(amount)||amount<0){showError("gnCurrencyResult","أدخل مبلغًا صحيحًا أكبر من أو يساوي صفرًا.");return;}
    if(from===to){$g("gnCurrencyResult").textContent=`${number(amount)} ${from} = ${number(amount)} ${to}`;return;}
    showLoading("gnCurrencyResult","جاري جلب سعر الصرف المرجعي...");
    try {const data=await fetchJSON(`https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`,{timeout:12000});const rate=data.rates?.[to];if(!Number.isFinite(rate))throw new Error("العملة المطلوبة غير متاحة في المصدر.");const result=amount*rate;const host=$g("gnCurrencyResult");host.replaceChildren();const box=document.createElement("div");box.className="gn-detail";const h=document.createElement("h4");h.textContent=`${number(amount)} ${from} = ${new Intl.NumberFormat("ar-EG",{maximumFractionDigits:4}).format(result)} ${to}`;box.append(h);const p=document.createElement("p");p.textContent=`سعر الوحدة: 1 ${from} = ${rate} ${to}`;box.append(p);const sm=document.createElement("small");sm.textContent=`تاريخ السعر المرجعي: ${data.date||"غير محدد"} · المصدر: Frankfurter`;box.append(sm);host.append(box);}
    catch(error){showError("gnCurrencyResult","تعذر التحويل: "+error.message);}
  }
  $g("gnCurrencyConvertBtn")?.addEventListener("click",convertCurrency);
  async function renderPopularCurrencies() {
    const host=$g("gnCurrencyPopular");if(!host)return;host.replaceChildren();
    try {const d=await fetchJSON("https://api.frankfurter.dev/v1/latest?base=USD&symbols=EGP,EUR,GBP,JPY,SAR,AED",{cacheKey:"popular-rates",ttl:TTL.currency,timeout:12000});
      Object.entries(d.rates||{}).forEach(([code,rate])=>{const c=document.createElement("div");c.className="gn-card";const h=document.createElement("strong");h.textContent=`USD → ${code}`;const p=document.createElement("p");p.textContent=`1 USD = ${rate} ${code}`;const sm=document.createElement("small");sm.textContent=`مرجع ${d.date||""}`;c.append(h,p,sm);host.append(c);});
    }catch{host.textContent="تعذر تحميل أسعار العملات الشائعة حاليًا.";}
  }

  function renderClocks() {
    const host=$g("gnClockGrid");if(!host)return;host.replaceChildren();
    clockZones.forEach(({zone,label})=>{const card=document.createElement("div");card.className="gn-clock";let now="غير متاح",date="";try{now=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false,timeZone:zone}).format(new Date());date=new Intl.DateTimeFormat("ar-EG",{weekday:"short",day:"numeric",month:"short",timeZone:zone}).format(new Date());}catch{now="منطقة غير صالحة";}
      const strong=document.createElement("strong");strong.textContent=now;const span=document.createElement("span");span.textContent=label;const small=document.createElement("small");small.textContent=zone+" · "+date;card.append(strong,span,small);host.append(card);});
  }
  function startClocks(){renderClocks();if(clockTimer)clearInterval(clockTimer);clockTimer=setInterval(renderClocks,1000);}
  $g("gnAddTimeZoneBtn")?.addEventListener("click",()=>{const zone=$g("gnTimeZoneInput")?.value.trim();if(!zone)return;$g("gnTimeZoneStatus").textContent="";try{new Intl.DateTimeFormat("en-US",{timeZone:zone}).format(new Date());if(clockZones.some(x=>x.zone.toLowerCase()===zone.toLowerCase()))throw new Error("هذه المنطقة مضافة بالفعل.");clockZones.push({zone,label:zone.split("/").pop().replaceAll("_"," ")});$g("gnTimeZoneInput").value="";renderClocks();$g("gnTimeZoneStatus").textContent="تمت إضافة المنطقة الزمنية.";}catch(error){$g("gnTimeZoneStatus").textContent=error.message||"اكتب اسم منطقة زمنية صحيحًا مثل Asia/Dubai.";}});

  function addQuakeMapMarkers(features) {
    if(!mapInstance||!window.L||!quakeMapLayer)return;quakeMapLayer.clearLayers();
    features.slice(0,70).forEach(feature=>{const coords=feature.geometry?.coordinates||[],lon=Number(coords[0]),lat=Number(coords[1]),mag=Number(feature.properties?.mag||0);if(!Number.isFinite(lat)||!Number.isFinite(lon))return;
      const title=feature.properties?.place||"موقع زلزال";window.L.circleMarker([lat,lon],{radius:Math.max(4,Math.min(13,4+mag)),color:"#ff986f",weight:1.5,fillColor:"#e85d47",fillOpacity:.65}).bindPopup(`<b>${escapeText(`زلزال M ${mag.toFixed(1)}`)}</b><br>${escapeText(title)}<br>${escapeText(fmtDate(feature.properties?.time))}`).addTo(quakeMapLayer);
    });
  }
  function addEventMapMarkers(events) {
    if(!mapInstance||!window.L||!eventMapLayer)return;eventMapLayer.clearLayers();
    events.slice(0,80).forEach(ev=>{const g=(ev.geometry||[]).slice(-1)[0];if(!g||g.type!=="Point"||!Array.isArray(g.coordinates))return;const lon=Number(g.coordinates[0]),lat=Number(g.coordinates[1]);if(!Number.isFinite(lat)||!Number.isFinite(lon))return;
      const cat=(ev.categories||[]).map(c=>c.title).join("، ");window.L.circleMarker([lat,lon],{radius:6,color:"#e6c777",weight:1.5,fillColor:"#d6ad55",fillOpacity:.75}).bindPopup(`<b>${escapeText(ev.title||"حدث طبيعي")}</b><br>${escapeText(cat)}<br>${escapeText(fmtDate(g.date))}`).addTo(eventMapLayer);
    });
  }

  async function loadQuakes(force=false) {
    const host=$g("gnQuakeList");if(!host)return;showLoading("gnQuakeList","جاري تحميل تغذية USGS...");
    try {const data=await fetchJSON("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",{cacheKey:force?null:"quakes",ttl:TTL.quake,timeout:16000});const features=(data.features||[]).sort((a,b)=>(b.properties?.time||0)-(a.properties?.time||0));addQuakeMapMarkers(features);host.replaceChildren();
      if(!features.length){host.innerHTML='<div class="gn-empty">لا توجد أحداث في التغذية الحالية.</div>';return;}
      features.slice(0,35).forEach(f=>{const p=f.properties||{},coords=f.geometry?.coordinates||[];itemCard(host,`M ${Number(p.mag||0).toFixed(1)} · ${p.place||"موقع غير محدد"}`,`العمق: ${coords[2]??"—"} كم · الحالة: ${p.status||"غير محددة"}`,`وقت الحدث: ${fmtDate(p.time)} · تم التحديث: ${fmtDate(p.updated)}`,p.url,"تفاصيل USGS");});
      $g("gnQuakeMeta").textContent=`${number(features.length)} حدث في آخر 24 ساعة · آخر جلب ${new Date().toLocaleTimeString("ar-EG")}`;host.dataset.loaded="1";setStatus("تم تحديث تغذية USGS للزلازل");
    }catch(error){showError("gnQuakeList","تعذر تحميل USGS: "+error.message);$g("gnQuakeMeta").textContent="فشل التحديث.";}
  }
  $g("gnQuakeRefreshBtn")?.addEventListener("click",()=>loadQuakes(true));

  async function loadEvents(force=false) {
    const host=$g("gnEventsList");if(!host)return;showLoading("gnEventsList","جاري تحميل أحداث NASA EONET...");
    try {const data=await fetchJSON("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=60",{cacheKey:force?null:"events",ttl:TTL.events,timeout:16000});const events=data.events||[];addEventMapMarkers(events);host.replaceChildren();
      if(!events.length){host.innerHTML='<div class="gn-empty">لا توجد أحداث مفتوحة في التغذية الآن.</div>';return;}
      events.slice(0,50).forEach(ev=>{const cat=(ev.categories||[]).map(x=>x.title).join("، ");const geo=(ev.geometry||[]).slice(-1)[0];const date=geo?.date?fmtDate(geo.date):"التاريخ غير محدد";const source=ev.sources?.[0]?.url||ev.link;itemCard(host,ev.title,ev.description||cat,`${cat||"حدث طبيعي"} · ${date}`,source,"تفاصيل الحدث");});
      $g("gnEventsMeta").textContent=`${number(events.length)} حدثًا مفتوحًا في NASA EONET · ${new Date().toLocaleTimeString("ar-EG")}`;host.dataset.loaded="1";setStatus("تم تحديث أحداث NASA EONET");
    }catch(error){showError("gnEventsList","تعذر تحميل NASA EONET: "+error.message);$g("gnEventsMeta").textContent="فشل التحديث.";}
  }
  $g("gnEventsRefreshBtn")?.addEventListener("click",()=>loadEvents(true));

  async function loadNews(force=false) {
    const host=$g("gnNewsList");if(!host)return;const query=($g("gnNewsQuery")?.value||"world").trim()||"world";showLoading("gnNewsList","جاري البحث في الأخبار الدولية...");
    try {const url=`https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=ArtList&format=json&maxrecords=30&timespan=24h&sort=DateDesc`;const data=await fetchJSON(url,{cacheKey:force?null:"news:"+query.toLowerCase(),ttl:TTL.news,timeout:20000});const articles=data.articles||[];host.replaceChildren();
      if(!articles.length){host.innerHTML='<div class="gn-empty">لا توجد نتائج مطابقة خلال النطاق الزمني المختار. جرّب كلمات أخرى.</div>';}
      articles.slice(0,30).forEach(a=>{const meta=[a.domain,a.sourcecountry,a.language,a.seendate?fmtDate(a.seendate):""].filter(Boolean).join(" · ");itemCard(host,a.title||"خبر بدون عنوان",a.domain||"",meta,a.url,"قراءة الخبر لدى الناشر");});
      $g("gnNewsMeta").textContent=`${number(articles.length)} نتيجة · البحث: ${query} · GDELT · آخر 24 ساعة`;host.dataset.loaded="1";setStatus("تم تحديث نتائج الأخبار الدولية");
    }catch(error){showError("gnNewsList","تعذر جلب الأخبار: "+error.message+". أعد المحاولة أو افتح مواقع المصادر مباشرة.");$g("gnNewsMeta").textContent="مصدر الأخبار غير متاح حاليًا.";}
  }
  $g("gnNewsSearchBtn")?.addEventListener("click",()=>loadNews(true));
  $g("gnNewsRefreshBtn")?.addEventListener("click",()=>loadNews(true));
  $g("gnNewsQuery")?.addEventListener("keydown",e=>{if(e.key==="Enter")loadNews(true);});

  function stripHtml(text){const raw=String(text||"").replace(/<[^>]*>/g," ");return raw.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(match,entity)=>{const key=entity.toLowerCase();if(key==="amp")return "&";if(key==="lt")return "<";if(key==="gt")return ">";if(key==="quot")return '"';if(key==="apos")return "'";try{return String.fromCodePoint(key.startsWith("#x")?parseInt(key.slice(2),16):parseInt(key.slice(1),10));}catch{return match;}}).replace(/\s+/g," ").trim();}
  async function searchKnowledge() {
    const q=$g("gnKnowledgeQuery")?.value.trim();if(!q){showError("gnKnowledgeList","اكتب موضوع البحث أولًا.");return;}const lang=$g("gnKnowledgeLang")?.value||"ar";showLoading("gnKnowledgeList","جاري البحث في الموسوعة...");
    try {const data=await fetchJSON(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=12&format=json&origin=*`,{timeout:16000});const results=data.query?.search||[];const host=$g("gnKnowledgeList");host.replaceChildren();
      if(!results.length){host.innerHTML='<div class="gn-empty">لا توجد نتائج. جرب لغة أو صياغة أخرى.</div>';return;}
      results.forEach(x=>{const summary=stripHtml(x.snippet);itemCard(host,x.title,summary,`مقال من ويكيبيديا ${lang.toUpperCase()}`,`https://${lang}.wikipedia.org/wiki/${encodeURIComponent(x.title.replaceAll(" ","_"))}`,"فتح المقال الكامل");});
    }catch(error){showError("gnKnowledgeList","تعذر البحث في الموسوعة: "+error.message);}
  }
  $g("gnKnowledgeSearchBtn")?.addEventListener("click",searchKnowledge);
  $g("gnKnowledgeQuery")?.addEventListener("keydown",e=>{if(e.key==="Enter")searchKnowledge();});

  // Initialize the low-cost sections and pre-populate conversion options only when opened.
  const currencyTab=root.querySelector('[data-gn-tab="currency"]');
  currencyTab?.addEventListener("click",()=>{populateCurrencies();renderPopularCurrencies();},{once:true});
  $g("gnCurrencyFrom")?.addEventListener("change",()=>{});
  $g("gnCurrencyTo")?.addEventListener("change",()=>{});
})();
