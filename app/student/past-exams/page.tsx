"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";

type CourseRow = { id:string; university_id:string; academic_year:number; semester:number|null; course_name:string; course_type:string; source_url:string|null; source_title:string|null; source_status:string; };

const beniSuefCourses = [
  ["الكرة الطائرة","https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11564","تطبيق عملي"],
  ["التشريح الوظيفي","https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11627","مقرر نظري"],
  ["رياضات مائية","https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11628","تطبيق عملي"],
  ["مصارعة","https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11638","تطبيق عملي"],
  ["مدخل علوم الحركة","https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11643","مقرر نظري"],
  ["طرق تدريس التربية الرياضية","https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11650","مقرر نظري"],
  ["كرة السلة","https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11658","تطبيق عملي"],
  ["حقوق الإنسان","https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11722","مقرر نظري"],
] as const;

const benhaSemesters = [
  { name: "الفصل الدراسي الأول", courses: ["أصول التربية الرياضية","الحركة الكشفية والمعسكرات","الصحة الشخصية للرياضي","الألعاب الصغيرة والألعاب التمهيدية","اللغة العربية","الكرة الطائرة 1","كرة القدم 1","رياضات المضرب – تنس الطاولة","المنازلات – ملاكمة 1 وجودو 1 وكاراتيه 1","مسابقات الميدان والمضمار – العدو والتتابعات والوثب الطويل ودفع الجلة","الرياضات المائية – سباحة 1","التمرينات 1","الجمباز الفني 1 – التمرينات الأرضية"] },
  { name: "الفصل الدراسي الثاني", courses: ["المدخل في الإدارة الرياضية","التربية الحركية","التشريح الوصفي والوظيفي في المجال الرياضي","المدخل في الترويح الرياضي","اللغة الإنجليزية","كرة اليد 1","كرة السلة 1","رياضات المضرب – هوكي","المنازلات – مصارعة 1 ومبارزة 1 ورفع أثقال 1","مسابقات الميدان والمضمار – الحواجز والوثب الثلاثي وقذف القرص","الرياضات المائية – سباحة 3","التمرينات 2","الجهاز الفني 2 – طاولة القفز"] },
];

const archives = [
  { university: "جامعة بنها – نماذج الفرقة الأولى الفصل الأول 2019/2020", url: "https://mail.fphe.bu.edu.eg/model-answer/2-uncategorised/383-mod-1-answer-2019-2020", years: "2019/2020", note: "سجل رسمي يذكر تواريخ ومقررات امتحانات الفرقة الأولى: أصول التربية، الكرة الطائرة، الحركة الكشفية، ألعاب القوى، المنازلات، الرياضات المائية، الجمباز وتنس الطاولة." },
  { university: "جامعة بنها – نماذج الفرقة الأولى الفصل الثاني 2020/2021", url: "https://mail.fphe.bu.edu.eg/model-answer/2-uncategorised/247-1-2-2020-2021", years: "2020/2021", note: "نماذج إجابات منشورة لمقررات الإدارة الرياضية وكرة السلة وكرة اليد واللغة الإنجليزية." },
  { university: "جامعة بنها – نماذج الفرقة الأولى الفصل الأول 2021/2022", url: "https://mail.fphe.bu.edu.eg/model-answer/2-uncategorised/231-1-1-2021-2022", years: "2021/2022", note: "نماذج إجابات وسجل مقررات منها الصحة الشخصية والألعاب الصغيرة والكرة الطائرة." },
  { university: "جامعة بنها – نماذج الفرقة الأولى الفصل الثاني 2021/2022", url: "https://fphe.bu.edu.eg/students/model-answer/2-uncategorised/218-2021-2022-2-1", years: "2021/2022", note: "نماذج إجابات لمقررات منها التشريح الوصفي والوظيفي وكرة اليد." },
  { university: "جامعة بنها – نماذج الفرقة الأولى الفصل الأول 2022/2023", url: "https://mail.fphe.bu.edu.eg/index.php/students/model-answer/2-uncategorised/997-model-answer-1-1-2022-2023", years: "2022/2023", note: "نماذج إجابات منشورة لمقررات الصحة الشخصية والألعاب الصغيرة، مع بيانات تاريخ الامتحان." },
  { university: "جامعة بنها – نماذج الفرقة الأولى الفصل الثاني 2022/2023", url: "https://mail.fphe.bu.edu.eg/index.php/students/model-answer/2-uncategorised/1001-model-answer-1-2-2022-2023", years: "2022/2023", note: "صفحة نماذج إجابات للفصل الثاني للفرقة الأولى." },
  { university: "جامعة بنها – نماذج إجابات الفصل الأول 2023/2024", url: "https://mail.fphe.bu.edu.eg/model-answer/2-uncategorised/1024-model-answer-1st-term-2023-2024", years: "2023/2024", note: "صفحة الكلية تجمع نماذج الإجابات حسب الفرقة؛ تحقق من المرفق قبل استخدامه." },
  { university: "جامعة بنها – أرشيف نماذج الإجابات", url: "https://fphe.bu.edu.eg/component/content/category/32-model-answer?Itemid=781", years: "2014/2015، 2015/2016 وما بعدها", note: "فهرس رسمي لنماذج الإجابات حسب الفصل والفرقة؛ هذه نماذج إجابات/بيانات امتحانات وليست بالضرورة أوراق الأسئلة كاملة." },
  { university: "جامعة كفر الشيخ – كلية علوم الرياضة", url: "https://www.kfs.edu.eg/sports/display.aspx?topic=18556", years: "2013/2014، 2014/2015، 2015/2016", note: "يتضمن روابط لامتحانات سابقة للفرق الأولى حتى الرابعة، ومنها روابط PDF." },
  { university: "جامعة أسيوط – كلية علوم الرياضة", url: "https://b.aun.edu.eg/physical_education/ar/stu/previous%20exams", years: "2008/2009، 2019–2022، 2023/2024، 2024/2025", note: "أرشيف رسمي يضم امتحانات الفرقة الأولى للفصلين 2024/2025، وامتحانات سنوات 2019–2022، ونماذج أقدم 2008/2009." },
  { university: "جامعة أسيوط – جداول الامتحانات", url: "https://serverdell.aun.edu.eg/physical_education/index.php/ar/node/39381", years: "2021/2022، 2022/2023، 2023/2024، 2024/2025، 2026/2027", note: "مصدر رسمي إضافي للجداول النظرية والعملية وتوزيعات اللجان؛ الجداول ليست أوراق أسئلة." },
  { university: "جامعة دمياط – مستودع امتحانات كلية التربية الرياضية", url: "https://www.du.edu.eg/exStore/exLst.aspx?c=phy", years: "منها 2025/2026، ويُبحث حسب الفرقة والقسم والفصل والمادة", note: "مستودع جامعي قابل للبحث حسب الفرقة والقسم والترم والسنة والمادة، ويعرض نماذج امتحانات فعلية مضافة." },
  { university: "جامعة دمياط – ورقة أصلية: علم وظائف الأعضاء – الفرقة الأولى", url: "https://www.du.edu.eg/upFilesCenter/exStore/phy/1641733196.jpg", years: "2020/2021 – الفصل الثاني", note: "صورة ورقة امتحان أصلية من مستودع جامعة دمياط؛ اسم المقرر والفرقة والفصل والسنة ظاهرة في سجل المستودع الرسمي." },
  { university: "جامعة دمياط – ورقة أصلية: مبادئ المنازلات (كاراتيه) – الفرقة الأولى", url: "https://www.du.edu.eg/upFilesCenter/exStore/phy/1641733166.jpg", years: "2020/2021 – الفصل الثاني", note: "صورة ورقة امتحان أصلية من مستودع جامعة دمياط، مرتبطة بسجل المقرر في صفحة الأرشيف الرسمية." },
  { university: "جامعة دمياط – ورقة أصلية: مبادئ الألعاب الجماعية (كرة اليد) – الفرقة الأولى", url: "https://www.du.edu.eg/upFilesCenter/exStore/phy/1641733010.jpg", years: "2020/2021 – الفصل الثاني", note: "صورة ورقة امتحان أصلية من مستودع جامعة دمياط، وليست جدول امتحانات أو نموذج إجابة." },
  { university: "جامعة الزقازيق – ورقة أصلية: اللغة العربية – الفرقة الأولى بنات", url: "https://news.zu.edu.eg/UploadedFiles/PDF/AR/Ar13122015054108P22304.pdf", years: "2014/2015 – الفصل الأول", note: "ملف PDF رسمي يتضمن ورقة الامتحان الأصلية ونموذج الإجابة في اللغة العربية، كلية التربية الرياضية بنات." },
  { university: "جامعة الزقازيق – ورقة أصلية: مسابقات الميدان والمضمار – الفرقة الأولى بنات", url: "https://news.zu.edu.eg/ShowDetails/40816/19", years: "2016/2017 – الفصل الأول", note: "صفحة رسمية تعرض نص ورقة امتحان المقرر ونموذج الإجابة، منشورة بتاريخ 15 يناير 2017." },
  { university: "جامعة طنطا – نماذج امتحانات كلية علوم الرياضة", url: "https://phy.tanta.edu.eg/Stu-Qbank.aspx", years: "نماذج للفرق الأولى حتى الرابعة وفق لائحة الساعات المعتمدة 2014", note: "بنك أسئلة ونماذج امتحانات رسمي لكل الفرق، مع اختلاف اللوائح الدراسية؛ اختر اللائحة المناسبة لدفعتك." },
  { university: "جامعة الزقازيق – امتحان تاريخ وفلسفة التربية الرياضية", url: "https://news.zu.edu.eg/ShowDetails/22128/1", years: "2014/2015 – الفصل الأول", note: "صفحة رسمية تعرض نص امتحان مقرر تاريخ وفلسفة التربية الرياضية للفرقة الأولى، كلية التربية الرياضية بنات، قسم العلوم التربوية والاجتماعية." },
  { university: "جامعة المنيا – مستودع المقررات والامتحانات السابقة", url: "https://courses.minia.edu.eg/Courses/", years: "حسب الكلية والقسم والفرقة والسنة المتاحة في المستودع", note: "بوابة رسمية لجميع كليات جامعة المنيا تتيح البحث عن المقررات والمواد العلمية والامتحانات السابقة؛ اختر كلية التربية الرياضية والفرقة المطلوبة." },
  { university: "جامعة المنيا – خدمات طلاب كلية التربية الرياضية", url: "https://phedu.minia.edu.eg/elecservicestudent.aspx", years: "فهرس خدمات الطلاب", note: "صفحة الكلية الرسمية التي تحيل الطلاب إلى خدمة الامتحانات السابقة وبوابة المقررات الدراسية." },
];

export default function StudentPastExamsPage() {
  const [catalog,setCatalog]=useState<CourseRow[]>([]);
  const [catalogLoading,setCatalogLoading]=useState(true);
  const [archiveSearch,setArchiveSearch]=useState("");
  const [archiveKind,setArchiveKind]=useState("all");
  useEffect(()=>{(async()=>{
    const {data,error}=await supabase.from("institution_courses").select("id,university_id,academic_year,semester,course_name,course_type,source_url,source_title,source_status").eq("active",true).order("course_name");
    if(!error)setCatalog((data??[]) as CourseRow[]);
    setCatalogLoading(false);
  })();},[]);
  const benhaRows=catalog.filter(row=>row.university_id==="88ceba23-bb0a-4265-9e17-6cbc381ee604"&&row.academic_year===1);
  const beniSuefRows=catalog.filter(row=>row.university_id==="14e527f4-0e85-4830-9885-c92252df1c45"&&row.academic_year===1);
  const miniaRows=catalog.filter(row=>row.university_id==="05da2745-5dc9-4ea1-bb04-39f07788cb6f"&&row.academic_year===1);
  const archiveKindOf=(item:{university:string;note:string})=>{
    const text=`${item.university} ${item.note}`;
    if(/ورقة أصلية|نص ورقة امتحان|امتحانات فعلية منشورة/.test(text))return "paper";
    if(/نماذج إجابة|نماذج الإجابات|نموذج الإجابة/.test(text))return "answer";
    if(/جداول الامتحانات|جداول نظرية|جداول/.test(item.university))return "schedule";
    return "archive";
  };
  const archiveKindLabel=(kind:string)=>kind==="paper"?"ورقة امتحان منشورة رسميًا":kind==="answer"?"نماذج إجابة":kind==="schedule"?"جدول امتحانات":"أرشيف أو فهرس رسمي";
  const filteredArchives=archives.filter(item=>
    `${item.university} ${item.years} ${item.note}`.toLowerCase().includes(archiveSearch.trim().toLowerCase()) &&
    (archiveKind==="all"||archiveKindOf(item)===archiveKind)
  );
  const activeBenhaSemesters=benhaRows.length?[
    {name:"الفصل الدراسي الأول",courses:benhaRows.filter(row=>row.semester===1)},
    {name:"الفصل الدراسي الثاني",courses:benhaRows.filter(row=>row.semester===2)}
  ]:benhaSemesters.map(group=>({name:group.name,courses:group.courses.map(name=>({course_name:name,course_type:"",source_url:null,source_status:""}))}));
  return <main className="shell portal-shell portal-student">
    <header className="topbar"><Link className="brand" href="/student/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/student/">العودة إلى لوحة الطالب</Link></header>
    <section className="page-head portal-hero">
      <span className="eyebrow">مكتبة الاختبارات الجامعية</span>
      <h1>أرشيف امتحانات التربية وعلوم الرياضة</h1>
      <p>مصادر جامعية منشورة، ومقررات الفرقة الأولى بجامعة بني سويف، مع توضيح الجامعة والسنة حتى لا تختلط اللوائح.</p>
    </section>
    <section className="panel">
      <h2>الفرقة الأولى – كلية علوم الرياضة جامعة بنها</h2>
      <p className="muted">الخطة التفصيلية أدناه من دليل الطالب الرسمي للكلية إصدار 2023/2024، وتتطابق أسماء المقررات الأساسية مع صفحة توصيف الفرقة الأولى الرسمية (آخر تحديث ظاهر 25 أكتوبر 2022)، وتمت مراجعتها مع جداول الفرقة الأولى المنشورة للعام 2025/2026. هذه أحدث خطة تفصيلية كاملة عثرت عليها منشورة في الدليل. صفحة الكلية الحالية تعرض جداول وشُعب 2026/2027، لكن جدول الشُعب لا يثبت وحده أسماء المقررات؛ لذلك يجب مطابقة الخطة التفصيلية مع جدول المواد النهائي قبل اعتمادها رسميًا للدفعة الحالية.</p>
      {catalogLoading&&<p className="tiny">جارٍ تحديث المقررات من دليل المؤسسات في فلوك...</p>}
      {activeBenhaSemesters.map(semester=><div className="semester-block" key={semester.name}>
        <h3>{semester.name} · {semester.courses.length} مقررًا</h3>
        <ol>{semester.courses.map(course=><li key={course.course_name}>{course.course_name}</li>)}</ol>
      </div>)}
      <p className="tiny">وفق ملاحظة دليل الطالب، مقررات الفرقة الأولى متطابقة للبنين والبنات في الفصلين. توجد ملاحظة تحريرية في الدليل: جدول الفصل الثاني يسمي مقرر الجهاز «الجهاز الفني 2»، بينما الحاشية تسمي جهاز طاولة القفز «الجهاز الفني 3»؛ لذلك يحتاج الاسم النهائي إلى تأكيد الكلية.</p>
      <div className="admin-tools-grid">
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/index.php/students-programs-and-courses/first-division-programs" target="_blank" rel="noreferrer">قائمة وتوصيف مقررات الفرقة الأولى (تحديث 25 أكتوبر 2022)</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/news/Moqrarat/qshfia.pdf" target="_blank" rel="noreferrer">توصيف الحركة الكشفية والمعسكرات PDF</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/news/Moqrarat/gmbaz%201.pdf" target="_blank" rel="noreferrer">توصيف الجمباز للفرقة الأولى PDF</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/out/Description_Table%20Tennis_2018-2019.pdf" target="_blank" rel="noreferrer">توصيف تنس الطاولة PDF</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/out/Entrance_in_management.pdf" target="_blank" rel="noreferrer">توصيف المدخل في الإدارة الرياضية PDF</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/out/Entrance_in_recreation_sports.pdf" target="_blank" rel="noreferrer">توصيف المدخل في الترويح الرياضي PDF</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/out/Description_Anatomy_Descriptive.pdf" target="_blank" rel="noreferrer">توصيف التشريح الوصفي والوظيفي PDF</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/dlel_taleb.pdf" target="_blank" rel="noreferrer">دليل الطالب والخطة التفصيلية 2023/2024</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/2025/20252026_-_1.pdf" target="_blank" rel="noreferrer">جدول الفرقة الأولى – الفصل الأول 2025/2026</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/images/%D8%A7%D9%84%D9%81%D8%B1%D9%82%D8%A9_%D8%A7%D9%84%D8%A7%D9%88%D9%84%D9%89.pdf" target="_blank" rel="noreferrer">جدول الفرقة الأولى – الفصل الثاني 2025/2026</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/component/content/category/32-model-answer?Itemid=781" target="_blank" rel="noreferrer">نماذج امتحانات السنوات السابقة – بنها</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/index.php/study-schedules" target="_blank" rel="noreferrer">جداول الدراسة الرسمية – صفحة العام 2026/2027</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/item/10493-2027-2026" target="_blank" rel="noreferrer">شُعب الفرقة الأولى بنين 2026/2027</a>
        <a className="btn btn-light" href="https://mail.fphe.bu.edu.eg/item/10494-2027-2026" target="_blank" rel="noreferrer">شُعب الفرقة الأولى بنات 2026/2027</a>
        <a className="btn btn-light" href="https://fphe.bu.edu.eg/" target="_blank" rel="noreferrer">الموقع الرسمي لكلية علوم الرياضة ببنها</a>
      </div>
      <p className="notice">تم إنشاء اختبار تدريبي شامل من 50 سؤالًا للفرقة الأولى ببنها داخل فلوك. الأسئلة تدريبية أصلية وليست نسخًا من امتحانات سنوات سابقة؛ ستظهر للطالب بعد تسجيله بجامعة بنها واختيار الفرقة الأولى.</p>
    </section>
    <section className="panel">
      <h2>الفرقة الأولى – جامعة بني سويف</h2>
      <p className="muted">هذه أسماء مقررات الفرقة الأولى كما تظهر في قسم «المناهج الإلكترونية» بالموقع الرسمي للكلية. قد تتغير الخطة أو تتوزع المقررات حسب اللائحة المعتمدة؛ راجع توصيف المقرر الحالي قبل اعتماد أي اختبار نهائي.</p>
      <div className="admin-tools-grid">
        {(beniSuefRows.length?beniSuefRows.map(row=>({name:row.course_name,url:row.source_url,type:row.course_type==="practical"?"تطبيقي":row.course_type==="mixed"?"نظري وعملي":"نظري"})):beniSuefCourses.map(([name,url,type])=>({name,url,type}))).map(course=><article className="feature" key={course.name}>
          <span className="subject-tag">{course.type}</span><h3>{course.name}</h3>
          {course.url&&<a className="student-inline-link" href={course.url} target="_blank" rel="noreferrer">المقرر على موقع الكلية ←</a>}
        </article>)}
      </div>
      <p className="tiny">المصدر: الموقع الرسمي لكلية علوم الرياضة – جامعة بني سويف، قائمة المناهج الإلكترونية للفرقة الأولى.</p>
      <a className="btn btn-light" href="https://sport.bsu.edu.eg/" target="_blank" rel="noreferrer">فتح موقع كلية علوم الرياضة ببني سويف</a>
    </section>
    <section className="panel">
      <h2>مقررات جامعات أخرى – مصادر رسمية</h2>
      <article className="result-row">
        <div><strong>جامعة المنيا – قسم علوم الصحة الرياضية</strong><p className="muted">أضيف إلى كتالوج فلوك مقررا التشريح الوظيفي (1) و(2) للفرقة الأولى، وفق قائمة مقررات القسم المنشورة على موقع الكلية. هذه مقررات قسمية ولا تعني أنها مقررات مشتركة لكل طلاب الفرقة الأولى.</p>
        {miniaRows.map(row=><p className="tiny" key={row.id}>{row.course_name} · {row.source_status==="official_catalog"?"مصدر رسمي":"قيد المراجعة"}</p>)}
        <a className="student-inline-link" href="https://www.minia.edu.eg/newfacs/phedu/miniaun/About4/%D8%B9%D9%84%D9%88%D9%85-%D8%A7%D9%84%D8%B5%D8%AD%D8%A9-%D8%A7%D9%84%D8%B1%D9%8A%D8%A7%D8%B6%D9%8A%D8%A9" target="_blank" rel="noreferrer">قائمة مقررات قسم علوم الصحة الرياضية ←</a>
        <a className="student-inline-link" href="https://www.minia.edu.eg/newfacs/phedu/miniaun/About4/%D8%B4%D8%A6%D9%88%D9%86-%D8%A7%D9%84%D8%AA%D8%B9%D9%84%D9%8A%D9%85-%D9%88%D8%A7%D9%84%D8%B7%D9%84%D8%A7%D8%A8" target="_blank" rel="noreferrer">خدمات الطلاب وجداول 2026/2027 ←</a>
        <a className="student-inline-link" href="https://courses.minia.edu.eg/Courses/" target="_blank" rel="noreferrer">بوابة المقررات والامتحانات ←</a></div>
      </article>
      <article className="result-row">
        <div><strong>جامعة أسوان – كلية علوم الرياضة</strong><p className="muted">الكلية تنشر لائحة الخطة الدراسية التي تتضمن جداول مقررات الفرق الأربعة، كما نشرت جدول الامتحانات الشفهية والتطبيقية للفرقة الأولى للعام 2026/2027. لم تُضف أسماء مقررات إلى قاعدة البيانات قبل استخراج جدول الخطة والتحقق من المقرر والفصل.</p>
        <a className="student-inline-link" href="https://phy.aswu.edu.eg/educational-curriculums/" target="_blank" rel="noreferrer">خطة المقررات الدراسية الرسمية ←</a>
        <a className="student-inline-link" href="https://phy.aswu.edu.eg/news/schedule-of-oral-and-practical-examinations-for-the-first-year-for-the-2026-2027-academic-year/" target="_blank" rel="noreferrer">جدول امتحانات الفرقة الأولى 2026/2027 ←</a></div>
      </article>
      <article className="result-row">
        <div><strong>جامعة العاصمة – كلية علوم الرياضة بنات</strong><p className="muted">تم رصد مقررات الفرقة الأولى من صفحات الأقسام الرسمية وإضافتها إلى سجل الإدارة بحالة «تحتاج مراجعة»؛ لن تظهر كمقررات نشطة للطلاب حتى تأكيد استمرارها في لائحة 2026/2027.</p>
        <a className="student-inline-link" href="https://pe-girls.capu.edu.eg/qsm-al-lwm-alhywyt-walsht-alryadyt" target="_blank" rel="noreferrer">قسم العلوم الحيوية والصحة الرياضية ←</a>
        <a className="student-inline-link" href="https://pe-girls.capu.edu.eg/qsm-almnahj-w-trq-tdrys-altrbyt-albdnyt" target="_blank" rel="noreferrer">قسم المناهج وطرق التدريس ←</a></div>
      </article>
      <article className="result-row">
        <div><strong>جامعة أسيوط – كلية علوم الرياضة</strong><p className="muted">تم رصد 9 مقررات للفرقة الأولى من جدول الفصل الأول 2024/2025، وأُودعت للمراجعة فقط لأنها ليست خطة حديثة للعام 2026/2027.</p>
        <a className="student-inline-link" href="https://b.aun.edu.eg/physical_education/sites/default/files/pdf/TimeTable/First%20and%20Second%20Year%20Schedules%20-%20First%20Semester%202024-%20a.pdf" target="_blank" rel="noreferrer">جدول الفرقة الأولى الرسمي 2024/2025 ←</a></div>
      </article>
    </section>
    <section className="panel">
      <h2>امتحانات سابقة منشورة رسميًا</h2>
      <p className="muted">لم أعثر في صفحات بني سويف المتاحة على أرشيف واضح لأوراق أسئلة الأعوام السابقة؛ الموقع يعرض مقررات إلكترونية ولوائح وجداول امتحانات. عثرت على سجلات ونماذج إجابات للفرقة الأولى في بنها لسنوات 2019/2020 حتى 2023/2024، وأرشيف امتحانات في كفر الشيخ وأسيوط. بعض صفحات بنها تعرض نماذج إجابات وبيانات الامتحان لا ورقة الأسئلة كاملة؛ لذلك وُصفت بدقة ولم تُعامل كلها كأوراق أسئلة.</p>
      <article className="result-row"><div><strong>جامعة كفر الشيخ – الفرقة الأولى – الفصل الأول 2013/2014</strong><p className="tiny">صفحة امتحانات رسمية من موقع الكلية، وقد يظهر الملف داخل الصفحة.</p></div><a className="btn btn-light" href="https://kfs.edu.eg/sports/display_pdf.aspx?pdf=3210" target="_blank" rel="noreferrer">فتح ملف الامتحانات</a></article>
      <article className="result-row"><div><strong>جامعة كفر الشيخ – الفرقة الأولى – الفصل الثاني 2015/2016</strong><p className="tiny">ملف PDF مباشر من موقع الكلية.</p></div><a className="btn btn-light" href="https://kfs.edu.eg/sports/display_pdf.aspx?pdf=5514" target="_blank" rel="noreferrer">فتح ملف الامتحانات</a></article>
      <article className="result-row"><div><strong>جامعة أسيوط – الفرقة الأولى – الفصل الأول 2024/2025</strong><p className="tiny">صفحة امتحانات فعلية منشورة للفرقة الأولى.</p></div><a className="btn btn-light" href="https://b.aun.edu.eg/physical_education/index.php/ar/amthanat-alfrqt-alawly-llfsl-aldrasy-alawl-llam-aljamy-20252024m" target="_blank" rel="noreferrer">فتح الامتحانات</a></article>
      <label htmlFor="archive-search">ابحث باسم الجامعة أو السنة أو نوع الملف</label><input id="archive-search" className="field" value={archiveSearch} onChange={event=>setArchiveSearch(event.target.value)} placeholder="مثال: بنها، 2024/2025، الفرقة الأولى" /><label htmlFor="archive-kind">نوع المصدر</label><select id="archive-kind" className="field" value={archiveKind} onChange={event=>setArchiveKind(event.target.value)}><option value="all">كل المصادر</option><option value="paper">أوراق امتحان منشورة رسميًا</option><option value="answer">نماذج إجابة</option><option value="schedule">جداول امتحانات</option><option value="archive">أرشيف وفهارس رسمية</option></select><p className="tiny">التصنيف يوضح طبيعة الصفحة الرسمية؛ افتح المصدر وتحقق من الملف والمرفق قبل اعتباره ورقة أصلية.</p>
      <p className="tiny">عدد المصادر المطابقة: {filteredArchives.length}</p>
      {filteredArchives.map(item=><article className="result-row" key={item.university}>
        <div><strong>{item.university}</strong><p><span className="subject-tag">{archiveKindLabel(archiveKindOf(item))}</span></p><p className="tiny">السنوات الظاهرة: {item.years}</p><p className="muted">{item.note}</p></div>
        <a className="btn btn-light" href={item.url} target="_blank" rel="noreferrer">فتح الأرشيف</a>
      </article>)}
      {filteredArchives.length===0&&<p className="muted">لا توجد نتائج مطابقة. جرّب اسم جامعة أو سنة أخرى.</p>}
    </section>
    <section className="panel">
      <h2>كيف تستخدم هذه المواد في فلوك؟</h2>
      <ol>
        <li>افتح صفحة المقرر الرسمي، ثم نزّل المحاضرات أو الملفات المتاحة.</li>
        <li>قارنها بتوصيف المقرر واللائحة المطبقة على دفعتك.</li>
        <li>حوّل المحتوى إلى أسئلة تدريبية أصلية، مع مراجعة مدرس المقرر قبل اعتمادها.</li>
        <li>تعامل مع امتحانات الجامعات الأخرى كأمثلة تدريبية فقط، لا كأنها امتحانات بني سويف.</li>
      </ol>
      <p className="notice">تنبيه: أسئلة فلوك التدريبية ليست أوراق امتحانات تاريخية أصلية. لن نسمي سؤالًا «امتحان سنة سابقة» إلا إذا كان له ملف رسمي منشور ومصدر واضح.</p>
    </section>
    <footer className="footer">FLOQ · مكتبة الامتحانات ومصادر المقررات</footer>
  </main>;
}
