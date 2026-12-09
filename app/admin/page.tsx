"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { adminSupabase as supabase, recoverySupabase } from "../../lib/supabase";

type AdminAuditLog = {
  log_id: number;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

function getOwnerAdminDeviceToken() {
  const key = "floq_owner_admin_device_v1";
  let token = window.localStorage.getItem(key);
  if (!token) {
    const bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    token = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
    window.localStorage.setItem(key, token);
  }
  return token;
}

function authErrorArabic(message: string) {
  const value = message.toLowerCase();
  if (value.includes("invalid login credentials")) return "البريد الإلكتروني أو كلمة المرور غير صحيحة. راجع البيانات أو استخدم خيار نسيت كلمة المرور.";
  if (value.includes("email not confirmed")) return "لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد ثم حاول تسجيل الدخول.";
  if (value.includes("too many requests") || value.includes("rate limit")) return "محاولات كثيرة في وقت قصير. انتظر قليلًا ثم حاول مرة أخرى.";
  if (value.includes("network") || value.includes("fetch")) return "تعذر الاتصال بالخادم. تحقق من الإنترنت ثم حاول مرة أخرى.";
  return "تعذر تسجيل الدخول حاليًا. راجع البيانات وحاول مرة أخرى.";
}

type TeacherApplication = { application_id:string; user_id:string; email:string; display_name:string; note:string; created_at:string; status:string; };

type AdminUser = {
  user_id: string;
  email: string;
  display_name: string;
  role: "student" | "teacher" | "admin" | "parent";
  grade_name: string | null;
  created_at: string;
};

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [teacherApplications, setTeacherApplications] = useState<TeacherApplication[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyUserId, setBusyUserId] = useState("");
  const [message, setMessage] = useState("");
  const [emailCooldownRemaining, setEmailCooldownRemaining] = useState(0);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (emailCooldownRemaining <= 0) return;
    const timer = window.setTimeout(() => setEmailCooldownRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [emailCooldownRemaining]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setIsAdmin(false);
      setUsers([]);
      setMessage("");
    });
    return () => subscription.unsubscribe();
  }, []);

  async function loadAdmin(currentUser: User) {
    setLoading(true);
    setMessage("");
    let deviceToken = "";
    try {
      deviceToken = getOwnerAdminDeviceToken();
    } catch {
      setIsAdmin(false);
      setMessage("تعذر حفظ معرّف جهاز الإدارة في هذا المتصفح. فعّل التخزين المحلي ثم أعد المحاولة.");
      setLoading(false);
      return;
    }
    const { error: deviceError } = await supabase.rpc("verify_admin_device", {
      p_device_token: deviceToken,
      p_device_label: navigator.userAgent,
    });
    if (deviceError) {
      setIsAdmin(false);
      setUsers([]);
      setAuditLogs([]);
      setMessage("تم رفض الوصول إلى لوحة الإدارة: " + deviceError.message);
      setLoading(false);
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id,role,display_name")
      .eq("id", currentUser.id)
      .single();

    if (profileError) {
      setIsAdmin(false);
      setMessage("تعذر التحقق من صلاحية الحساب: " + profileError.message);
      setLoading(false);
      return;
    }

    if (profile?.role !== "admin") {
      setIsAdmin(false);
      setUsers([]);
      setAuditLogs([]);
      setMessage("هذا الحساب ليس مديرًا للمنصة. لا يمكن تفعيل أول مدير من داخل هذه الصفحة؛ يجب تعيينه مرة واحدة من إدارة قاعدة البيانات.");
      setLoading(false);
      return;
    }

    const [{ data, error }, { data: logs, error: logsError }, { data: applications, error: applicationsError }] = await Promise.all([
      supabase.rpc("admin_list_users"),
      supabase.rpc("admin_list_audit_logs", { p_limit: 50 }),
      supabase.rpc("admin_list_teacher_applications"),
    ]);
    setLoading(false);
    if (error) {
      setIsAdmin(false);
      setMessage("تعذر تحميل المستخدمين: " + error.message);
      return;
    }

    setIsAdmin(true);
    setUsers((data ?? []) as AdminUser[]);
    setTeacherApplications((applications ?? []) as TeacherApplication[]);
    if (applicationsError) setMessage("تعذر تحميل طلبات المعلمين: " + applicationsError.message);
    if (logsError) {
      setAuditLogs([]);
      setMessage("تم تحميل المستخدمين، لكن تعذر تحميل سجل العمليات: " + logsError.message);
    } else {
      setAuditLogs((logs ?? []) as AdminAuditLog[]);
    }
  }

  useEffect(() => {
    if (user) {
      void loadAdmin(user);
    } else {
      setIsAdmin(false);
      setUsers([]);
      setAuditLogs([]);
    }
  }, [user]);

  async function login() {
    setLoading(true);
    setMessage("");
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      setMessage(authErrorArabic(error.message));
      return;
    }
    if (data.user) { void supabase.rpc("record_floq_auth_event", { p_action: "login_succeeded" }); setUser(data.user); }
  }

  async function sendPasswordReset() {
    if (!email.trim()) {
      setMessage("اكتب البريد الإلكتروني أولًا لاستلام رابط الاستعادة.");
      return;
    }
    if (emailCooldownRemaining > 0) { setMessage(`انتظر ${emailCooldownRemaining} ثانية قبل طلب رسالة جديدة.`); return; }
    setLoading(true);
    setMessage("");
    window.localStorage.setItem("floq-auth-flow", JSON.stringify({ portal: "admin", mode: "reset" }));
    const { error } = await recoverySupabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: "https://tmshlpy-ai.github.io/floq/reset-password/",
    });
    setLoading(false);
    setEmailCooldownRemaining(error?.code === "over_email_send_rate_limit" ? 900 : 60);
    if (error) window.localStorage.removeItem("floq-auth-flow");
    setMessage(error
      ? error.message.toLowerCase().includes("rate") ? "وصلت إلى حد إرسال الرسائل مؤقتًا. انتظر 15 دقيقة قبل المحاولة التالية." : "تعذر إرسال رابط الاستعادة: " + error.message
      : "إذا كان البريد مسجلًا، فسيصلك رابط إعادة تعيين كلمة المرور. افحص البريد والرسائل غير المرغوب فيها.");
  }

  async function logout() {
    setLoading(true);
    setMessage("");
    try {
      await supabase.rpc("record_floq_auth_event", { p_action: "logout_requested" });
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        setMessage("تعذر تسجيل الخروج: " + error.message);
        setLoading(false);
        return;
      }
      setUser(null);
      setPassword("");
      setUsers([]);
      setAuditLogs([]);
      setIsAdmin(false);
      setFilter("");
      setLoading(false);
    } catch (error) {
      setMessage("حدث خطأ أثناء تسجيل الخروج. حاول مرة أخرى.");
      setLoading(false);
    }
  }

  async function changeRole(target: AdminUser, nextRole: "student" | "teacher") {
    if (!user || busyUserId) return;
    setBusyUserId(target.user_id);
    setMessage("");
    const { error } = await supabase.rpc("admin_set_user_role", {
      p_user_id: target.user_id,
      p_role: nextRole,
    });
    setBusyUserId("");
    if (error) {
      setMessage("تعذر تحديث الصلاحية: " + error.message);
      return;
    }
    setUsers((old) =>
      old.map((item) =>
        item.user_id === target.user_id ? { ...item, role: nextRole } : item,
      ),
    );
    setMessage("تم تحديث صلاحية " + (target.display_name || target.email) + " بنجاح.");
  }

  async function reviewTeacherApplication(application: TeacherApplication, approve: boolean) {
    if (busyUserId) return;
    setBusyUserId(application.user_id);
    setMessage("");
    const { error } = await supabase.rpc("admin_review_teacher_application", { p_application_id: application.application_id, p_approve: approve });
    setBusyUserId("");
    if (error) { setMessage("تعذر معالجة الطلب: " + error.message); return; }
    setTeacherApplications(old => old.filter(item => item.application_id !== application.application_id));
    if (approve) setUsers(old => old.map(item => item.user_id === application.user_id ? { ...item, role: "teacher" } : item));
    setMessage(approve ? "تمت الموافقة وتفعيل حساب المعلم." : "تم رفض طلب الانضمام.");
  }

  const filteredUsers = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return users;
    return users.filter(
      (item) =>
        item.email.toLowerCase().includes(query) ||
        item.display_name.toLowerCase().includes(query) ||
        (item.grade_name ?? "").toLowerCase().includes(query),
    );
  }, [users, filter]);

  const teacherCount = users.filter((item) => item.role === "teacher").length;
  const studentCount = users.filter((item) => item.role === "student").length;
  const parentCount = users.filter((item) => item.role === "parent").length;

  return (
    <main className="shell portal-shell portal-admin">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="mark">F</span>FLOQ
        </Link>
        {user ? (
          <button className="btn btn-light" type="button" disabled={loading} onClick={() => void logout()}>{loading ? "جارٍ الخروج..." : "تسجيل الخروج"}</button>
        ) : (
          <Link className="pill" href="/">الرئيسية</Link>
        )}
      </header>
      {isAdmin && <nav className="portal-nav admin-nav" aria-label="التنقل داخل لوحة الإدارة"><a href="#admin-overview">نظرة عامة</a><a href="#admin-requests">طلبات المعلمين</a><a href="#admin-users">المستخدمون</a><a href="#admin-audit">سجل العمليات</a><Link href="/admin/institutions/">المؤسسات التعليمية</Link><Link href="/admin/courses/">المقررات الجامعية</Link><Link href="/admin/question-banks/">بنوك الأسئلة والاختبارات</Link><Link href="/admin/roadmap/">مراجعة الاكتمال</Link><Link href="/admin/analytics/">التحليلات</Link><Link href="/admin/review/">اعتماد المحتوى</Link><Link href="/admin/settings/">الإعدادات</Link></nav>}
      <section className="page-head portal-hero">
        <span className="eyebrow">إدارة المنصة</span>
        <h1>بوابة المدير</h1>
        <p className="muted">إدارة حسابات الطلاب والمعلمين وصلاحياتهم.</p>
      </section>

      {!user ? (
        <section className="auth-wrap">
          <div className="auth-card">
            <span className="feature-icon">🛡️</span>
            <h2>دخول الإدارة</h2>
            <p className="muted">هذه البوابة لحساب مالك المنصة فقط، وتُربط تلقائيًا بأول جهاز موثوق يسجل الدخول.</p>
            <label>البريد الإلكتروني</label>
            <input
              className="field"
              aria-label="البريد الإلكتروني"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@example.com"
            />
            <label>كلمة المرور</label>
            <input
              className="field"
              aria-label="كلمة المرور"
              type="password"
              maxLength={72}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button className="btn full" disabled={loading || !email || password.length < 6} onClick={login}>
              {loading ? "جارٍ الدخول..." : "دخول المدير"}
            </button>
            <button className="text-btn" disabled={loading || !email.trim() || emailCooldownRemaining > 0} onClick={sendPasswordReset}>
              نسيت كلمة المرور؟
            </button>
            {message && <p className="tiny">{message}</p>}
          </div>
        </section>
      ) : (
        <>
          {message && <section className="notice">{message}</section>}
          {loading && <section className="panel"><p className="muted">جارٍ تحميل بيانات الإدارة...</p></section>}
          {!loading && !isAdmin && (
            <section className="panel">
              <h2>الصلاحية غير مفعّلة</h2>
              <p className="muted">{message}</p>
            </section>
          )}
          {isAdmin && (
            <>
              <section id="admin-overview" className="stats student-stats portal-stat-grid">
                <div><strong>{users.length}</strong><span>كل الحسابات</span></div>
                <div><strong>{studentCount}</strong><span>طلاب</span></div>
                <div><strong>{teacherCount}</strong><span>معلمون</span></div>
                <div><strong>{parentCount}</strong><span>أولياء أمور</span></div>
              </section>

              <section className="panel"><h2>مركز الخدمة والبلاغات</h2><p className="muted">متابعة بلاغات المستخدمين وتقييمات المنصة ومساهمات المعلمين الجديدة.</p><Link className="btn btn-light" href="/admin/services/">فتح مركز الخدمة</Link></section><section className="panel"><h2>اعتماد المحتوى</h2><p className="muted">راجع الدروس والواجبات قبل ظهورها للطلاب.</p><Link className="btn" href="/admin/review/">فتح قائمة مراجعة المحتوى</Link></section>

              <section className="panel"><h2>صحة المنصة</h2><p className="muted">فحص اتصال قاعدة البيانات والإنترنت وعامل الخدمة من لوحة الإدارة.</p><Link className="btn btn-light" href="/admin/health/">فتح لوحة صحة المنصة</Link></section><section className="panel"><h2>تقارير النظام</h2><p className="muted">إحصائيات الحسابات والفصول والاختبارات والنشاط خلال آخر 7 أيام.</p><Link className="btn btn-light" href="/admin/analytics/">فتح تقارير المنصة</Link></section>
              <section className="panel"><h2>إعدادات المنصة</h2><p className="muted">إدارة الإعلان العام والتنبيهات التي تظهر لجميع المستخدمين.</p><Link className="btn btn-light" href="/admin/settings/">فتح إعدادات المنصة</Link></section>
              <section className="panel">
                <h2>مركز أدوات الإدارة</h2>
                <p className="muted">كل أدوات المتابعة وإدارة المحتوى والإشعارات من مكان واحد.</p>
                <div className="admin-tools-grid">
                  <Link className="btn btn-light" href="/admin/analytics/">📊 تحليلات المنصة</Link>
                  <Link className="btn btn-light" href="/admin/learning/">📚 إدارة مركز التعلم</Link>
                  <Link className="btn btn-light" href="/admin/notifications/">🔔 إشعارات المنصة</Link>
                  <Link className="btn btn-light" href="/admin/challenges/">🎯 إدارة التحديات</Link>
                  <Link className="btn btn-light" href="/admin/review/">✓ اعتماد المحتوى</Link>
                  <Link className="btn btn-light" href="/admin/institutions/">🏫 الجامعات والكليات والمدارس</Link>
                  <Link className="btn btn-light" href="/admin/courses/">📖 دليل المقررات الجامعية</Link>
                  <Link className="btn btn-light" href="/admin/question-banks/">🧠 بنوك الأسئلة والاختبارات</Link>
                  <Link className="btn btn-light" href="/admin/roadmap/">🧾 مراجعة الاكتمال وخطة التطوير</Link>
                  <Link className="btn btn-light" href="/admin/services/">🛟 مركز الخدمة والبلاغات</Link>
                  <Link className="btn btn-light" href="/admin/health/">🩺 صحة المنصة</Link>
                  <Link className="btn btn-light" href="/admin/settings/">⚙️ إعدادات المنصة</Link>
                </div>
              </section>
              <section className="panel">
                <h2>طلبات الانضمام كمعلم ({teacherApplications.length})</h2>
                <p className="muted">الطلبات الجديدة تظهر هنا. الموافقة تفعّل صلاحية المعلم، والرفض لا يغيّر حساب الطالب.</p>
                {teacherApplications.length ? teacherApplications.map(application => (
                  <article className="result-row" key={application.application_id}>
                    <div><strong>{application.display_name || "بدون اسم"}</strong><p className="tiny">{application.email}</p><p className="tiny">تاريخ الطلب: {new Date(application.created_at).toLocaleString("ar-EG")}</p>{application.note && <p className="tiny">{application.note}</p>}</div>
                    <div className="row-between"><button className="btn" disabled={Boolean(busyUserId)} onClick={() => void reviewTeacherApplication(application, true)}>{busyUserId === application.user_id ? "جارٍ التنفيذ..." : "موافقة وتفعيل"}</button><button className="btn btn-light" disabled={Boolean(busyUserId)} onClick={() => void reviewTeacherApplication(application, false)}>رفض</button></div>
                  </article>
                )) : <p className="muted">لا توجد طلبات معلمين معلّقة حاليًا.</p>}
              </section>

              <section className="panel">
                <h2>إدارة المستخدمين</h2>
                <p className="muted">يمكن للمدير تفعيل المعلم أو إعادة حسابه إلى طالب. لا يمكن إنشاء مدير جديد من هذه الواجهة.</p>
                <input
                  className="field"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  placeholder="ابحث بالاسم أو البريد أو الصف"
                />
                {filteredUsers.length ? (
                  filteredUsers.map((item) => (
                    <article className="result-row" key={item.user_id}>
                      <div>
                        <strong>{item.display_name || "بدون اسم"}</strong>
                        <p className="tiny">{item.email}</p>
                        <p className="tiny">الصف: {item.grade_name || "غير محدد"} · الدور: {item.role === "admin" ? "مدير" : item.role === "teacher" ? "معلم" : item.role === "parent" ? "ولي أمر" : "طالب"}</p>
                      </div>
                      <div>
                        {item.role === "student" && (
                          <button className="btn btn-light" disabled={Boolean(busyUserId)} onClick={() => void changeRole(item, "teacher")}>
                            {busyUserId === item.user_id ? "جارٍ التحديث..." : "تفعيل كمعلم"}
                          </button>
                        )}
                        {item.role === "teacher" && (
                          <button className="btn btn-light" disabled={Boolean(busyUserId)} onClick={() => void changeRole(item, "student")}>
                            {busyUserId === item.user_id ? "جارٍ التحديث..." : "إرجاع لطالب"}
                          </button>
                        )}
                        {item.role === "admin" && <span className="pill">مدير محمي</span>}
                      </div>
                    </article>
                  ))
                ) : (
                  <p className="muted">لا توجد حسابات مطابقة للبحث.</p>
                )}
              </section>

              <section className="panel">
                <div className="row-between">
                  <h2>سجل عمليات الإدارة</h2>
                  <button className="btn btn-light" disabled={loading} onClick={() => user && void loadAdmin(user)}>
                    تحديث السجل
                  </button>
                </div>
                <p className="muted">آخر 50 عملية مسجلة، مثل تفعيل المعلمين وتغيير الصلاحيات.</p>
                {auditLogs.length ? (
                  auditLogs.map((log) => (
                    <article className="result-row" key={log.log_id}>
                      <div>
                        <strong>{log.action === "user_role_updated" ? "تغيير صلاحية مستخدم" : log.action}</strong>
                        <p className="tiny">بواسطة: {log.actor_email || "مدير"} · الهدف: {log.entity_type}</p>
                        <p className="tiny">الدور الجديد: {String(log.metadata?.new_role ?? "—")}</p>
                      </div>
                      <span className="tiny">{new Date(log.created_at).toLocaleString("ar-EG")}</span>
                    </article>
                  ))
                ) : (
                  <p className="muted">لا توجد عمليات مسجلة حتى الآن.</p>
                )}
              </section>
            </>
          )}
        </>
      )}
      <footer className="footer">FLOQ — فلوك · بوابة الإدارة</footer>
    </main>
  );
}
