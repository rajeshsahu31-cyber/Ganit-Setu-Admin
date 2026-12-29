// ============================================
// GANIT SETU ADMIN - TEACHER + LIVE PERMISSIONS
// Uses the existing Supabase Auth session.
// ============================================

const SUPABASE_URL = "https://cbgojvnbkosdehvwerth.supabase.co";
const SUPABASE_ANON_KEY =
  "sb_publishable_a5XOePzNSNn72WQm_xrIAQ_cj5Z01W_";
const ADMIN_EMAIL = "rajeshsahu31@gmail.com";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

let allTeachers = [];
let liveSettingsByTeacher = new Map();
let liveGoogleConnected = false;
let mentorTeacherIds = new Set();

document.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("teacherSearch").addEventListener("input", filterTeachers);
  document.getElementById("teacherList").addEventListener("click", handleTeacherActions);
  document.getElementById("connectLiveGoogle")
    ?.addEventListener("click", connectLiveGoogle);
  await verifyAdminAndLoad();
});

async function verifyAdminAndLoad() {
  const teacherList = document.getElementById("teacherList");
  teacherList.innerHTML = '<div class="loading-box">🔐 Admin अनुमति जाँची जा रही है...</div>';

  try {
    const { data, error } = await supabaseClient.auth.getUser();
    if (error) throw error;

    const email = String(data?.user?.email || "").trim().toLowerCase();
    if (email !== ADMIN_EMAIL) {
      throw new Error("इस पेज को खोलने के लिए अधिकृत Admin Supabase खाते से लॉगिन करें।");
    }

    await checkLiveGoogleStatus();
    await loadTeachers();
  } catch (error) {
    console.error("Admin verification error:", error);
    teacherList.innerHTML = `
      <div class="error-box">
        ❌ Admin सत्यापन नहीं हो सका।<br><br>
        ${escapeHtml(error.message || "कृपया Admin Panel में दोबारा लॉगिन करें।")}
      </div>`;
  }
}

async function loadTeachers() {
  const teacherList = document.getElementById("teacherList");
  teacherList.innerHTML = '<div class="loading-box">⏳ शिक्षकों की जानकारी लोड हो रही है...</div>';

  try {
    const [teachersResult, settingsResult, mentorsResult] = await Promise.all([
      supabaseClient.from("teachers").select(`
        id, teacher_number, teacher_id, full_name, mobile,
        school_name, school_dise_code, district, block, state,
        status, created_at
      `).order("teacher_number", { ascending: true }),
      supabaseClient.from("live_teacher_settings").select(
        "teacher_id, gmail, is_live_enabled, google_connected"
      ),
      supabaseClient.from("math_mentor_teachers").select("teacher_id,is_active")
    ]);

    if (teachersResult.error) throw teachersResult.error;
    if (settingsResult.error) throw settingsResult.error;
    if (mentorsResult.error) throw mentorsResult.error;

    mentorTeacherIds = new Set((mentorsResult.data || []).filter(row => row.is_active).map(row => row.teacher_id));
    allTeachers = teachersResult.data || [];
    liveSettingsByTeacher = new Map(
      (settingsResult.data || []).map(row => [row.teacher_id, row])
    );

    document.getElementById("teacherCount").textContent = allTeachers.length;
    renderTeachers(allTeachers);
  } catch (error) {
    console.error("Admin Teachers Load Error:", error);
    teacherList.innerHTML = `
      <div class="error-box">
        ❌ शिक्षकों की जानकारी लोड नहीं हो सकी।<br><br>
        ${escapeHtml(error.message || "Unknown Error")}
      </div>`;
  }
}

function filterTeachers() {
  const query = String(document.getElementById("teacherSearch").value || "")
    .trim().toLowerCase();

  const filtered = allTeachers.filter(teacher => {
    const searchableText = [
      teacher.teacher_id, teacher.full_name, teacher.mobile,
      teacher.school_name, teacher.school_dise_code,
      teacher.district, teacher.block
    ].join(" ").toLowerCase();
    return searchableText.includes(query);
  });

  renderTeachers(filtered);
  document.getElementById("teacherCount").textContent = filtered.length;
}

function renderTeachers(teachers) {
  const teacherList = document.getElementById("teacherList");

  if (!teachers.length) {
    teacherList.innerHTML = '<div class="empty-box">👩‍🏫 कोई शिक्षक नहीं मिला।</div>';
    return;
  }

  teacherList.innerHTML = teachers.map(teacher => {
    const status = String(teacher.status || "active").toLowerCase();
    const isActive = status === "active";
    const settings = liveSettingsByTeacher.get(teacher.id) || {};
    const gmail = settings.gmail || "";
    const enabled = settings.is_live_enabled === true;

    return `
      <div class="teacher-row">
        <span><b>${escapeHtml(teacher.teacher_id || "—")}</b></span>
        <span>
          <b>${escapeHtml(teacher.full_name || "—")}</b><br>
          <small>📍 ${escapeHtml(teacher.district || "—")}
          ${teacher.block ? " • " + escapeHtml(teacher.block) : ""}</small>
        </span>
        <span>${escapeHtml(teacher.mobile || "—")}</span>
        <span>${escapeHtml(teacher.school_name || "—")}</span>
        <span>${escapeHtml(teacher.school_dise_code || "—")}</span>
        <span class="${isActive ? "status-active" : "status-inactive"}">
          ${isActive ? "सक्रिय" : "निष्क्रिय"}
        </span>
        <span>
          <input
            type="email"
            class="live-gmail-input"
            data-teacher-id="${escapeHtml(teacher.id)}"
            value="${escapeHtml(gmail)}"
            placeholder="teacher@gmail.com"
            aria-label="${escapeHtml(teacher.full_name || "शिक्षक")} की Gmail"
            style="padding:9px;font-size:14px"
          >
          <small style="display:block;color:#687489;margin-top:4px">
            ${liveGoogleConnected ? "आधिकारिक YouTube चैनल Admin अकाउंट से जुड़ा है" : "YouTube चैनल अभी कनेक्ट नहीं है"}
          </small>
        </span>
        <span>
          <label style="display:flex;align-items:center;gap:7px;margin:0;font-weight:600">
            <input
              type="checkbox"
              class="live-enabled-input"
              data-teacher-id="${escapeHtml(teacher.id)}"
              ${enabled ? "checked" : ""}
              style="width:auto"
            >
            ${enabled ? "चालू" : "बंद"}
          </label>
          <button
            type="button"
            class="small-btn live-save-btn"
            data-teacher-id="${escapeHtml(teacher.id)}"
            style="margin-top:9px;padding:8px 11px"
          >सेव करें</button>
        </span>
        <span>
          <button type="button" class="small-btn mentor-toggle-btn" data-teacher-id="${escapeHtml(teacher.id)}" data-active="${mentorTeacherIds.has(teacher.id) ? "true" : "false"}" style="width:100%;padding:9px 10px;background:${mentorTeacherIds.has(teacher.id) ? "#64748b" : "#16803c"}">
            ${mentorTeacherIds.has(teacher.id) ? "मार्गदर्शक से हटाएँ" : "मार्गदर्शक बनाएँ"}
          </button>
          <small style="display:block;color:#687489;margin-top:5px">${mentorTeacherIds.has(teacher.id) ? "मार्गदर्शक पेज पर सक्रिय" : "अभी सामान्य शिक्षक"}</small>
        </span>
      </div>`;
  }).join("");
}

async function handleTeacherActions(event) {
  const mentorButton = event.target.closest(".mentor-toggle-btn");
  if (mentorButton) {
    await toggleMathMentor(mentorButton);
    return;
  }
  const button = event.target.closest(".live-save-btn");
  if (!button) return;

  const teacherId = button.dataset.teacherId;
  const gmailInput = document.querySelector(
    `.live-gmail-input[data-teacher-id="${CSS.escape(teacherId)}"]`
  );
  const enabledInput = document.querySelector(
    `.live-enabled-input[data-teacher-id="${CSS.escape(teacherId)}"]`
  );

  const gmail = String(gmailInput?.value || "").trim().toLowerCase();
  const isLiveEnabled = Boolean(enabledInput?.checked);

  if (!gmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) {
    alert("कृपया शिक्षक की सही Gmail ID दर्ज करें।");
    gmailInput?.focus();
    return;
  }

  if (isLiveEnabled && !confirm("क्या इस शिक्षक के लिए LIVE अनुमति चालू करनी है?")) {
    if (enabledInput) enabledInput.checked = false;
    return;
  }

  button.disabled = true;
  button.textContent = "सेव हो रहा है...";

  try {
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError) throw userError;
    if (String(userData?.user?.email || "").toLowerCase() !== ADMIN_EMAIL) {
      throw new Error("Admin अनुमति की पुष्टि नहीं हुई। कृपया दोबारा लॉगिन करें।");
    }

    const { data, error } = await supabaseClient
      .from("live_teacher_settings")
      .upsert({
        teacher_id: teacherId,
        gmail,
        is_live_enabled: isLiveEnabled,
        updated_at: new Date().toISOString()
      }, { onConflict: "teacher_id" })
      .select("teacher_id, gmail, is_live_enabled, google_connected")
      .single();

    if (error) throw error;

    liveSettingsByTeacher.set(teacherId, data);
    alert("शिक्षक की Gmail और LIVE अनुमति सेव हो गई।");
    filterTeachers();
  } catch (error) {
    console.error("Save LIVE teacher setting error:", error);
    alert("सेव नहीं हो सका:\n" + (error.message || "Unknown Error"));
  } finally {
    button.disabled = false;
    button.textContent = "सेव करें";
  }
}


async function toggleMathMentor(button) {
  const teacherId = button.dataset.teacherId;
  const currentlyActive = mentorTeacherIds.has(teacherId);
  const teacher = allTeachers.find(item => item.id === teacherId);
  if (!teacher) return;
  const actionText = currentlyActive ? "गणित मार्गदर्शक सूची से हटाएँ" : "गणित मार्गदर्शक बनाएँ";
  if (!confirm(`क्या ${teacher.full_name || "इस शिक्षक"} को ${actionText}?`)) return;
  button.disabled = true;
  const oldText = button.textContent;
  button.textContent = "सेव हो रहा है...";
  try {
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError) throw userError;
    if (String(userData?.user?.email || "").toLowerCase() !== ADMIN_EMAIL) {
      throw new Error("केवल अधिकृत Admin यह बदलाव कर सकता है।");
    }
    if (currentlyActive) {
      const { error } = await supabaseClient.from("math_mentor_teachers").delete().eq("teacher_id", teacherId);
      if (error) throw error;
      mentorTeacherIds.delete(teacherId);
      alert("शिक्षक को गणित मार्गदर्शक सूची से हटा दिया गया है। Teacher Panel अकाउंट सुरक्षित है।");
    } else {
      const { error } = await supabaseClient.from("math_mentor_teachers").upsert({
        teacher_id: teacherId,
        is_active: true,
        display_order: allTeachers.findIndex(item => item.id === teacherId) + 1,
        updated_at: new Date().toISOString()
      }, { onConflict: "teacher_id" });
      if (error) throw error;
      mentorTeacherIds.add(teacherId);
      alert("शिक्षक को गणित मार्गदर्शक बना दिया गया है। LIVE अनुमति अलग से नियंत्रित होगी।");
    }
    filterTeachers();
  } catch (error) {
    console.error("Math mentor update error:", error);
    alert("बदलाव सेव नहीं हुआ:\n" + (error.message || "Unknown Error"));
    button.textContent = oldText;
    button.disabled = false;
  }
}

async function checkLiveGoogleStatus() {
  const status = document.getElementById("liveGoogleStatus");
  const button = document.getElementById("connectLiveGoogle");
  if (status) status.textContent = "Google YouTube कनेक्शन जाँचा जा रहा है...";

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "ganit-live-oauth-status",
      { body: {} }
    );
    if (error) throw error;

    liveGoogleConnected = data?.connected === true;
    if (liveGoogleConnected) {
      const connectedEmail = escapeHtml(data?.email || "अधिकृत Google अकाउंट");
      if (status) status.textContent = `कनेक्टेड: ${connectedEmail}`;
      if (button) button.textContent = "Google अकाउंट दोबारा कनेक्ट करें";
    } else {
      if (status) status.textContent = "YouTube अकाउंट अभी कनेक्ट नहीं है।";
      if (button) button.textContent = "Google YouTube कनेक्ट करें";
    }
  } catch (error) {
    console.error("Live Google status check error:", error);
    if (status) status.textContent = "कनेक्शन की स्थिति नहीं मिल सकी। पेज रिफ्रेश करके फिर जाँचें।";
    if (button) button.textContent = "Google कनेक्शन जाँचें / जोड़ें";
  }
}

async function connectLiveGoogle() {
  const button = document.getElementById("connectLiveGoogle");
  const status = document.getElementById("liveGoogleStatus");
  if (!button) return;

  button.disabled = true;
  button.textContent = "Google पेज खोला जा रहा है...";

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();
    if (userError) throw userError;

    const email = String(userData?.user?.email || "").trim().toLowerCase();
    if (email !== ADMIN_EMAIL) {
      throw new Error("केवल अधिकृत Admin Google YouTube कनेक्शन कर सकता है।");
    }

    const { data, error } = await supabaseClient.functions.invoke(
      "ganit-live-oauth-start",
      { body: {} }
    );
    if (error) throw error;

    if (!data?.url ||
        !String(data.url).startsWith("https://accounts.google.com/")) {
      throw new Error(data?.error || "Google अनुमति URL प्राप्त नहीं हुआ।");
    }

    if (status) status.textContent = "Google अनुमति पेज पर भेजा जा रहा है...";
    window.location.assign(data.url);
  } catch (error) {
    console.error("Live Google OAuth start error:", error);
    if (status) status.textContent =
      error.message || "Google कनेक्शन शुरू नहीं हो सका।";
    alert(error.message || "Google कनेक्शन शुरू नहीं हो सका।");
    button.disabled = false;
    button.textContent = "Google YouTube कनेक्ट करें";
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
