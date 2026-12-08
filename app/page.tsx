"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
const features=[["📝","اختبارات تفاعلية","تدرب واختبر مستواك في أي وقت."],["📊","متابعة التقدم","اعرف درجاتك ونقاط القوة التي تحتاج إلى تطوير."],["📚","محتوى منظم","مراحل وصفوف ومواد في مكان واحد."],["🔒","مساحات منفصلة","بوابة الطالب مستقلة عن أدوات المعلم."]];
export default function Home(){
  const router = useRouter();
  useEffect(() => {
    let active = true;
    const redirectSignedInUser = async (userId: string | null) => {
      if (!userId || !active) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();
      if (!active) return;
      const destination = profile?.role === "admin"
        ? "/admin/"
        : profile?.role === "teacher"
          ? "/teacher/"
          : profile?.role === "student"
            ? "/student/"
            : null;
      if (destination) router.replace(destination);
    };

    void supabase.auth.getSession().then(({ data }) => {
      void redirectSignedInUser(data.session?.user.id ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) void redirectSignedInUser(session.user.id);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  return <main className="shell"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@graph":[{"@type":"EducationalOrganization","name":"FLOQ | فلوك","url":"https://tmshlpy-ai.github.io/floq/","description":"منصة تعليمية عربية مجانية للطلاب والمعلمين في المراحل الابتدائية والإعدادية والثانوية."},{"@type":"WebSite","name":"FLOQ | فلوك","url":"https://tmshlpy-ai.github.io/floq/","inLanguage":"ar"}]})}}/><header className="topbar"><Link className="brand" href="/"><span className="mark">F</span><span>FLOQ</span></Link><span className="pill">منصة تعليمية عربية مجانية</span></header><section className="hero"><span className="eyebrow">التعلّم والاختبارات في مكان واحد</span><h1>كل خطوة في تعلّمك<br/><span className="accent">تصنع فرقًا</span></h1><p className="lead">فلوك مساحة تعليمية تساعد الطلاب على التدريب والاختبار، وتمنح المعلمين أدوات لتنظيم الفصول ومتابعة التقدم.</p><div className="hero-actions"><Link className="btn" href="/student">دخول الطالب <span>←</span></Link><Link className="btn btn-light" href="/teacher">دخول المعلم <span>←</span></Link></div><div className="stats"><div><strong>3</strong><span>مراحل دراسية</span></div><div><strong>100%</strong><span>مجانية</span></div><div><strong>24/7</strong><span>تعلّم في أي وقت</span></div></div></section><section className="section"><div className="section-heading"><span className="eyebrow">المراحل الدراسية</span><h2>تعليم واختبارات للابتدائي والإعدادي والثانوي</h2><p className="muted">مساحة واحدة تساعد الطالب على التدريب، وتساعد المعلم على إعداد الاختبارات ومتابعة النتائج.</p></div><div className="stage-grid"><article className="stage-card"><span className="subject-tag">المرحلة الأولى</span><h3>المرحلة الابتدائية</h3><p>تنظيم الصفوف والمواد والتدرب على الأسئلة المناسبة للمرحلة.</p></article><article className="stage-card"><span className="subject-tag">المرحلة الثانية</span><h3>المرحلة الإعدادية</h3><p>متابعة الاختبارات والدرجات وبناء عادات مذاكرة منتظمة.</p></article><article className="stage-card"><span className="subject-tag">المرحلة الثالثة</span><h3>المرحلة الثانوية</h3><p>تدريب على الاختبارات ومراجعة الأداء حسب المادة والموضوع.</p></article></div></section><section className="section"><div className="section-heading"><span className="eyebrow">ماذا تقدم فلوك؟</span><h2>أدوات بسيطة لتعلّم أفضل</h2></div><div className="feature-grid">{features.map(([icon,title,desc])=><article className="feature" key={title}><span className="feature-icon">{icon}</span><h3>{title}</h3><p>{desc}</p></article>)}</div></section><section className="section faq-section"><div className="section-heading"><span className="eyebrow">أسئلة شائعة</span><h2>كل ما تحتاج معرفته عن منصة فلوك</h2></div><div className="faq-grid"><article className="faq-item"><h3>هل منصة FLOQ مجانية؟</h3><p>نعم، استخدام المنصة التعليمية مجاني للطلاب والمعلمين، مع الالتزام بحدود الخدمات المجانية المتاحة للاستضافة والتشغيل.</p></article><article className="faq-item"><h3>كيف يبدأ الطالب استخدام المنصة؟</h3><p>ينشئ الطالب حسابًا، ويختار صفه الدراسي، ثم يدخل إلى الاختبارات المنشورة أو ينضم إلى فصل باستخدام كود المعلم.</p></article><article className="faq-item"><h3>ماذا يستطيع المعلم أن يفعل؟</h3><p>يمكن للمعلم إنشاء الفصول وبنوك الأسئلة والاختبارات، ومتابعة المحاولات والنتائج وتحليل أداء الطلاب.</p></article><article className="faq-item"><h3>هل تعمل المنصة على الهاتف؟</h3><p>نعم، واجهات الطالب والمعلم مصممة لتعمل على الهاتف والكمبيوتر من خلال المتصفح.</p></article></div></section><section className="cta"><div><span className="eyebrow">ابدأ الآن</span><h2>اختر مساحتك وابدأ رحلتك</h2><p>واجهة عربية واضحة تعمل على الهاتف والكمبيوتر.</p></div><div className="cta-actions"><Link className="btn" href="/student">أنا طالب</Link><Link className="btn btn-light" href="/teacher">أنا معلم</Link></div></section><footer className="footer">© {new Date().getFullYear()} FLOQ — فلوك. منصة تعليمية مستقلة.</footer></main>}
