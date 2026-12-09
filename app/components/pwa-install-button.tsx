"use client";
import { useEffect,useState } from "react";
type InstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>};
export default function PWAInstallButton(){
 const [promptEvent,setPromptEvent]=useState<InstallPromptEvent|null>(null);
 const [showHelp,setShowHelp]=useState(false);
 const [installed,setInstalled]=useState(false);
 const [ios,setIos]=useState(false);
 useEffect(()=>{
  const standalone=window.matchMedia("(display-mode: standalone)").matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;
  setInstalled(standalone);
  setIos(/iphone|ipad|ipod/i.test(navigator.userAgent)&&!(window as Window&{MSStream?:unknown}).MSStream);
  const handler=(event:Event)=>{event.preventDefault();setPromptEvent(event as InstallPromptEvent);};
  const onInstalled=()=>{setInstalled(true);setPromptEvent(null);setShowHelp(false);};
  window.addEventListener("beforeinstallprompt",handler);
  window.addEventListener("appinstalled",onInstalled);
  return()=>{
   window.removeEventListener("beforeinstallprompt",handler);
   window.removeEventListener("appinstalled",onInstalled);
  };
 },[]);
 async function install(){
  if(!promptEvent){setShowHelp(true);return;}
  try{
   await promptEvent.prompt();
   const choice=await promptEvent.userChoice;
   if(choice.outcome==="accepted")setInstalled(true);
   setPromptEvent(null);
  }catch{
   setPromptEvent(null);
   setShowHelp(true);
  }
 }
 if(installed)return <span className="tiny" role="status">تطبيق اختبر بذكاء مثبت على هذا الجهاز</span>;
 return <div className="pwa-install-wrap"><button type="button" className="btn btn-light" onClick={()=>void install()}>{promptEvent?"تثبيت تطبيق اختبر بذكاء":"طريقة تثبيت اختبر بذكاء"}</button>{showHelp&&<div className="notice" role="dialog" aria-label="طريقة تثبيت اختبر بذكاء"><p>{ios?"على iPhone أو iPad: افتح قائمة المشاركة في Safari ثم اختر إضافة إلى الشاشة الرئيسية.":"من قائمة المتصفح اختر تثبيت التطبيق أو إضافة الصفحة إلى الشاشة الرئيسية إذا كان متاحًا."}</p><button className="text-btn" onClick={()=>setShowHelp(false)}>إغلاق</button></div>}</div>;
}
