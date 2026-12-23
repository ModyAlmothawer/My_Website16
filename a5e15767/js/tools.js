window.CWX_TOOLS = {
  subnet(value) {
    const parts = value.trim().split("/");
    if (parts.length !== 2) throw new Error("اكتب العنوان بالشكل: 192.168.1.10/24");
    const octets = parts[0].split(".").map(Number), prefix = Number(parts[1]);
    if (octets.length !== 4 || octets.some(n => !Number.isInteger(n) || n < 0 || n > 255) || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error("عنوان IPv4 أو CIDR غير صحيح.");
    const ip = octets.reduce((n, o) => ((n << 8) | o) >>> 0, 0);
    const mask = prefix === 0 ? 0 : (0xffffffff << (32-prefix)) >>> 0;
    const network = (ip & mask) >>> 0, broadcast = (network | (~mask >>> 0)) >>> 0;
    const fmt = n => [n>>>24,(n>>>16)&255,(n>>>8)&255,n&255].join(".");
    const total = Math.pow(2, 32-prefix);
    return `Network ID: ${fmt(network)}\\nBroadcast: ${fmt(broadcast)}\\nSubnet Mask: ${fmt(mask)}\\nعدد العناوين: ${total.toLocaleString("en-US")}\\nPrefix: /${prefix}`;
  },
  ip(value) {
    const s=value.trim(), p=s.split(".");
    if(p.length!==4 || p.some(x=>!/^\\d{1,3}$/.test(x)||Number(x)>255)) throw new Error("صيغة IPv4 غير صحيحة.");
    const nums=p.map(Number);
    const privateRange = nums[0]===10 || (nums[0]===172&&nums[1]>=16&&nums[1]<=31) || (nums[0]===192&&nums[1]===168);
    return `IPv4 صحيح محليًا: ${s}\\nالنطاق: ${privateRange?"خاص (Private)":"ليس ضمن نطاقات IPv4 الخاصة الشائعة"}\\nملاحظة: لم يتم إجراء استعلام خارجي عن المالك أو الموقع الجغرافي.`;
  },
  ports(value) {
    const p=Number(value.trim());
    if(!Number.isInteger(p)||p<1||p>65535) throw new Error("أدخل رقم منفذ من 1 إلى 65535.");
    const known={20:"FTP Data",21:"FTP Control",22:"SSH",25:"SMTP",53:"DNS",80:"HTTP",110:"POP3",123:"NTP",143:"IMAP",443:"HTTPS",465:"SMTPS",587:"SMTP Submission",993:"IMAPS",3306:"MySQL",3389:"RDP",5432:"PostgreSQL",8080:"HTTP Alternate"};
    return `Port ${p}\\n${known[p]||"لا يوجد تعريف مختصر في القائمة المحلية."}\\nالمرجع توعوي فقط؛ وجود منفذ مفتوح لا يعني وحده وجود ثغرة.`;
  },
  url(value) {
    let u; try { u=new URL(value.trim()); } catch { throw new Error("الرابط غير مكتوب بصيغة صحيحة. أضف https:// أو http://"); }
    const warnings=[];
    if(u.protocol!=="https:") warnings.push("الرابط لا يستخدم HTTPS.");
    if(u.username||u.password) warnings.push("يحتوي الرابط على بيانات دخول مضمّنة.");
    if(u.hostname.startsWith("xn--")||u.hostname.split(".").some(x=>x.startsWith("xn--"))) warnings.push("يحتوي اسم النطاق على ترميز IDN؛ تحقق من الاسم بصريًا.");
    if(u.hostname.includes("@")) warnings.push("صيغة اسم المضيف غير معتادة.");
    return `المضيف: ${u.hostname}\\nالبروتوكول: ${u.protocol}\\nالمسار: ${u.pathname}\\n${warnings.length?"ملاحظات:\\n- "+warnings.join("\\n- "):"لم تظهر العلامات البسيطة التي يفحصها هذا المحلل."}\\nهذا فحص محلي محدود وليس حكمًا بأن الرابط آمن.`;
  },
  json(value) {
    let obj; try { obj=JSON.parse(value); } catch(e) { throw new Error("JSON غير صالح: "+e.message); }
    return JSON.stringify(obj,null,2);
  },
  base64(value, mode) {
    try {
      if(mode==="decode") return decodeURIComponent(escape(atob(value)));
      return btoa(unescape(encodeURIComponent(value)));
    } catch { throw new Error("تعذر التحويل. تأكد من النص أو Base64."); }
  },
  async hash(value) {
    if(!window.crypto?.subtle) throw new Error("المتصفح لا يدعم Web Crypto في هذا السياق. استخدم HTTPS أو localhost.");
    const data=new TextEncoder().encode(value);
    const digest=await crypto.subtle.digest("SHA-256",data);
    return Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,"0")).join("");
  }
};
