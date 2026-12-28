const SOCIAL_TEACHERS = [
  {key:"bhupendra",name:"भूपेन्द्र चौधरी"},
  {key:"ashok",name:"अशोक गुप्ता"},
  {key:"rajesh",name:"राजेश साहू"}
];
const SOCIAL_FIELDS = [
  ["youtube_url","▶️ YouTube"], ["facebook_url","📘 Facebook"],
  ["instagram_url","📸 Instagram"], ["whatsapp_url","💬 WhatsApp"], ["other_url","🔗 अन्य लिंक"]
];
function socialEscape(v){return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
function socialNormalize(v){v=String(v||"").trim();if(!v)return "";return /^https?:\/\//i.test(v)?v:"https://"+v;}
async function loadTeacherSocialForms(){
 const host=document.getElementById("teacherSocialForms");
 try{
  const {data,error}=await supabaseClient.from("teacher_social_links").select("teacher_key,youtube_url,facebook_url,instagram_url,whatsapp_url,other_url");
  if(error)throw error;
  const byKey=Object.fromEntries((data||[]).map(x=>[x.teacher_key,x]));
  host.innerHTML=SOCIAL_TEACHERS.map(t=>{const row=byKey[t.key]||{};return `<section class="teacher-social-card" data-teacher="${t.key}"><h2>${t.name}</h2><p>शिक्षक की सार्वजनिक प्रोफाइल के लिंक</p><div class="social-fields">${SOCIAL_FIELDS.map(([key,label])=>`<div><label for="${t.key}-${key}">${label}</label><input type="url" id="${t.key}-${key}" value="${socialEscape(row[key]||"")}" placeholder="https://..."></div>`).join("")}</div><div class="save-row"><button class="primary-btn" type="button" data-save-teacher="${t.key}">💾 ${t.name} के लिंक सेव करें</button><span class="save-status" id="${t.key}-status"></span></div></section>`}).join("");
  host.querySelectorAll("[data-save-teacher]").forEach(btn=>btn.addEventListener("click",()=>saveTeacherSocialLinks(btn.dataset.saveTeacher,btn)));
 }catch(e){console.error(e);host.innerHTML=`<div class="error-box">❌ लिंक लोड नहीं हो सके: ${socialEscape(e.message||"Unknown error")}<br><small>यदि table अभी नहीं बनी है, तो साथ दी गई SQL फाइल पहले Supabase में चलाएँ।</small></div>`;}
}
async function saveTeacherSocialLinks(key,btn){
 const status=document.getElementById(key+"-status");btn.disabled=true;status.textContent="सेव हो रहा है...";
 const row={teacher_key:key,teacher_name:SOCIAL_TEACHERS.find(t=>t.key===key)?.name,updated_at:new Date().toISOString()};
 SOCIAL_FIELDS.forEach(([field])=>{row[field]=socialNormalize(document.getElementById(key+"-"+field).value);});
 for(const field of SOCIAL_FIELDS.map(x=>x[0])){if(row[field]&&!/^https?:\/\//i.test(row[field])){status.textContent="❌ सही URL डालें";btn.disabled=false;return;}}
 try{const {error}=await supabaseClient.from("teacher_social_links").upsert(row,{onConflict:"teacher_key"});if(error)throw error;status.textContent="✅ लिंक सेव हो गए।";}
 catch(e){console.error(e);status.textContent="❌ सेव नहीं हुआ: "+(e.message||"Unknown error");}
 finally{btn.disabled=false;}
}
document.addEventListener("DOMContentLoaded",loadTeacherSocialForms);
