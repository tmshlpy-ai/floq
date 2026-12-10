(()=> {
 const arabicError = (value) => {
  const raw=String(value??"").trim();
  if(!raw)return "حدث خطأ غير متوقع. حاول مرة أخرى.";
  const rules=[
   [/invalid login credentials/i,"البريد الإلكتروني أو كلمة المرور غير صحيحة. راجع بيانات الدخول."],
   [/email not confirmed/i,"لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد ثم حاول مرة أخرى."],
   [/network request failed|failed to fetch|fetch failed|networkerror|load failed/i,"تعذر الاتصال بالخادم. تحقق من الإنترنت ثم حاول مرة أخرى."],
   [/permission denied|row.level security|not allowed/i,"ليست لديك صلاحية لتنفيذ هذا الإجراء. تواصل مع إدارة المنصة."],
   [/duplicate key|unique constraint|already registered/i,"هذه البيانات مستخدمة بالفعل. راجع الاسم أو الحساب وحاول ببيانات صحيحة."],
   [/jwt expired|token expired|session.*expired/i,"انتهت جلسة الدخول. سجّل الدخول مرة أخرى."],
   [/timeout|timed out/i,"استغرق الاتصال وقتًا أطول من المعتاد. تحقق من الشبكة وأعد المحاولة."],
   [/rate limit|too many requests/i,"هناك محاولات كثيرة في وقت قصير. انتظر قليلًا ثم حاول مرة أخرى."]
  ];
  const match=rules.find(([pattern])=>pattern.test(raw));
  if(match)return match[1];
  if(/[\u0600-\u06FF]/.test(raw))return raw;
  return "حدث خطأ أثناء تنفيذ الطلب. تحقق من البيانات واتصال الإنترنت ثم حاول مرة أخرى.";
 };
 const originalAlert=window.alert?.bind(window);
 if(originalAlert)window.alert=(message)=>originalAlert(arabicError(message));
 if(typeof window.showAuth==="function"&&!window.__smartTestArabicShowAuthWrapped){
  const originalShowAuth=window.showAuth.bind(window);
  window.showAuth=(message)=>originalShowAuth(arabicError(message));
  window.__smartTestArabicShowAuthWrapped=true;
 }
 if(typeof window.msg==="function"&&!window.__smartTestArabicMsgWrapped){
  const originalMsg=window.msg.bind(window);
  window.msg=(message,kind,target)=>originalMsg(arabicError(message),kind,target);
  window.__smartTestArabicMsgWrapped=true;
 }
 const button=document.getElementById("pwaInstallBtn");
 let deferredPrompt=null;
 const hideInstallButton=()=>{const current=document.getElementById("pwaInstallBtn");if(current)current.remove();};
 const standalone=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 const installedBefore=()=>{try{return localStorage.getItem("smart_test_pwa_installed_v1")==="1"}catch(_){return false}};
 window.addEventListener("appinstalled",()=>{deferredPrompt=null;try{localStorage.setItem("smart_test_pwa_installed_v1","1")}catch(_){}hideInstallButton();});
 if(standalone()||installedBefore())hideInstallButton();
 if(button){
  window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();deferredPrompt=event;button.textContent="تنزيل المنصة على الجهاز";});
  button.addEventListener("click",async()=>{
   if(deferredPrompt){
    try{await deferredPrompt.prompt();const choice=await deferredPrompt.userChoice;if(choice.outcome==="accepted"){hideInstallButton();}deferredPrompt=null;}
    catch(_){button.textContent="طريقة تثبيت المنصة";}
    return;
   }
   const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
   const message=ios?"لتثبيت المنصة على iPhone أو iPad: افتح قائمة المشاركة في Safari ثم اختر «إضافة إلى الشاشة الرئيسية».":"من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» إذا كان الخيار متاحًا.";
   const help=document.createElement("div");help.className="notice";help.setAttribute("role","status");help.textContent=message;
   button.insertAdjacentElement("afterend",help);setTimeout(()=>help.remove(),9000);
  });
 }
 let status=document.getElementById("networkStatus");
 if(!status){status=document.createElement("div");status.id="networkStatus";status.setAttribute("role","status");status.setAttribute("aria-live","polite");document.body.appendChild(status);}
 const paintNetwork=()=>{if(!navigator.onLine){status.textContent="أنت غير متصل. يمكنك متابعة محاولة محفوظة على هذا الجهاز، لكن لا يمكن تأكيد التسليم للخادم حتى عودة الإنترنت.";status.style.cssText="position:fixed;bottom:12px;right:12px;left:12px;z-index:50;padding:10px 14px;background:#fff1d9;color:#72521e;border:1px solid #e9d9b8;border-radius:12px;font-size:13px;text-align:center";}else{status.textContent="";status.style.cssText="";}};
 window.addEventListener("online",paintNetwork);window.addEventListener("offline",paintNetwork);paintNetwork();
 if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1")){window.addEventListener("load",()=>navigator.serviceWorker.register("legacy-sw.js",{scope:"./"}).catch(()=>{}));}
})();