const initialCourses = [
  {id:1,name:"Python",total:12,done:0},
  {id:2,name:"JavaScript",total:10,done:0},
  {id:3,name:"مهارات الحاسب",total:8,done:0}
];
let courses = JSON.parse(localStorage.getItem("qureoCourses") || "null") || initialCourses;
const $ = id => document.getElementById(id);
function save(){localStorage.setItem("qureoCourses",JSON.stringify(courses));render()}
function render(){
  const total=courses.reduce((s,c)=>s+c.total,0), done=courses.reduce((s,c)=>s+c.done,0);
  $("totalCourses").textContent=courses.length;$("doneCount").textContent=done;
  $("overall").textContent=(total?Math.round(done/total*100):0)+"%";
  const root=$("courses");root.innerHTML="";
  if(!courses.length){root.innerHTML='<div class="empty">لسه مفيش مواد — اضغط «إضافة مادة» للبدء.</div>';return}
  courses.forEach(c=>{
    const pct=Math.round(c.done/c.total*100);
    const card=document.createElement("article");card.className="course";
    card.innerHTML=`<div class="course-top"><div><h3></h3><div class="meta">${c.done} من ${c.total} محاضرة مكتملة</div></div><span class="percent">${pct}%</span></div><div class="track"><div class="fill" style="width:${pct}%"></div></div><div class="course-bottom"><span>تحديث التقدم يدوياً</span><div class="lesson-controls"><button class="minus" aria-label="تقليل">−</button><b>${c.done}/${c.total}</b><button class="plus" aria-label="زيادة" ${c.done>=c.total?"disabled":""}>＋</button></div></div>`;
    card.querySelector("h3").textContent=c.name;
    card.querySelector(".plus").addEventListener("click",()=>{c.done=Math.min(c.total,c.done+1);save()});
    card.querySelector(".minus").addEventListener("click",()=>{c.done=Math.max(0,c.done-1);save()});
    root.appendChild(card);
  });
}
$("addCourse").addEventListener("click",()=>{$("courseForm").reset();$("courseDialog").showModal()});
$("saveCourse").addEventListener("click",e=>{
  const name=$("courseName").value.trim(),total=Number($("lessonCount").value);
  if(!name||!Number.isInteger(total)||total<1||total>300){e.preventDefault();return}
  courses.push({id:Date.now(),name,total,done:0});
});
$("courseForm").addEventListener("submit",e=>{if(e.submitter&&e.submitter.id==="saveCourse")setTimeout(save,0)});
render();
