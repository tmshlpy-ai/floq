import Link from "next/link";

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

const archives = [
  { university: "جامعة بنها – كلية علوم الرياضة", url: "https://fphe.bu.edu.eg/model-answers", years: "نماذج امتحانات السنوات السابقة – الأرشيف المنشور", note: "صفحة الكلية الرسمية تشير إلى نماذج امتحانات السنوات السابقة. يلزم فتح المرفقات ومراجعة السنة والفرقة لكل ملف قبل نسبته لمقرر بعينه." },
  { university: "جامعة كفر الشيخ – كلية علوم الرياضة", url: "https://www.kfs.edu.eg/sports/display.aspx?topic=18556", years: "2013/2014، 2014/2015، 2015/2016", note: "يتضمن روابط لامتحانات سابقة للفرق الأولى حتى الرابعة، ومنها روابط PDF." },
  { university: "جامعة أسيوط – كلية علوم الرياضة", url: "https://aun.gov.eg/physical_education/ar/stu/previous%20exams", years: "أرشيف امتحانات سابقة لسنوات وفرق متعددة", note: "صفحة أرشيف الامتحانات السابقة؛ وتذكر خدمات الكلية توفير ملازم امتحانات سابقة لجميع الفرق ورقيًا وإلكترونيًا." },
  { university: "جامعة أسيوط – جداول الامتحانات", url: "https://serverdell.aun.edu.eg/physical_education/index.php/ar/node/39381", years: "2021/2022، 2022/2023، 2023/2024، 2024/2025، 2026/2027", note: "مصدر رسمي إضافي للجداول النظرية والعملية وتوزيعات اللجان؛ الجداول ليست أوراق أسئلة." },
];

export default function StudentPastExamsPage() {
  return <main className="shell portal-shell portal-student">
    <header className="topbar"><Link className="brand" href="/student/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/student/">العودة إلى لوحة الطالب</Link></header>
    <section className="page-head portal-hero">
      <span className="eyebrow">مكتبة الاختبارات الجامعية</span>
      <h1>أرشيف امتحانات التربية وعلوم الرياضة</h1>
      <p>مصادر جامعية منشورة، ومقررات الفرقة الأولى بجامعة بني سويف، مع توضيح الجامعة والسنة حتى لا تختلط اللوائح.</p>
    </section>
    <section className="panel">
      <h2>الفرقة الأولى – جامعة بني سويف</h2>
      <p className="muted">هذه أسماء مقررات الفرقة الأولى كما تظهر في قسم «المناهج الإلكترونية» بالموقع الرسمي للكلية. قد تتغير الخطة أو تتوزع المقررات حسب اللائحة المعتمدة؛ راجع توصيف المقرر الحالي قبل اعتماد أي اختبار نهائي.</p>
      <div className="admin-tools-grid">
        {beniSuefCourses.map(([name,url,type])=><article className="feature" key={name}>
          <span className="subject-tag">{type}</span><h3>{name}</h3>
          <a className="student-inline-link" href={url} target="_blank" rel="noreferrer">المقرر على موقع الكلية ←</a>
        </article>)}
      </div>
      <p className="tiny">المصدر: الموقع الرسمي لكلية علوم الرياضة – جامعة بني سويف، قائمة المناهج الإلكترونية للفرقة الأولى.</p>
      <a className="btn btn-light" href="https://sport.bsu.edu.eg/" target="_blank" rel="noreferrer">فتح موقع كلية علوم الرياضة ببني سويف</a>
    </section>
    <section className="panel">
      <h2>امتحانات سابقة منشورة رسميًا</h2>
      <p className="muted">لم أعثر في صفحات بني سويف المتاحة على أرشيف واضح لأوراق أسئلة الأعوام السابقة؛ الموقع يعرض مقررات إلكترونية ولوائح وجداول امتحانات. عثرت على صفحة نماذج سابقة في بنها، وأرشيفات في كفر الشيخ وأسيوط، إضافة إلى خدمة أسيوط التي تشير إلى ملازم سابقة ورقيًا وإلكترونيًا. هذه المواد لا تُنسب إلى بني سويف ولا تُخلط بلوائحه.</p>
      {archives.map(item=><article className="result-row" key={item.university}>
        <div><strong>{item.university}</strong><p className="tiny">السنوات الظاهرة: {item.years}</p><p className="muted">{item.note}</p></div>
        <a className="btn btn-light" href={item.url} target="_blank" rel="noreferrer">فتح الأرشيف</a>
      </article>)}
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
