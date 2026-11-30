"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Sparkles } from "lucide-react";

export type PrepTask = { id:string; title:string; category:string; completed:boolean };
export type PrepSheet = { id:string; company:string; roleTitle:string; tasks:PrepTask[] };

export function PrepWorkspace({ onChanged, onNotify }: { onChanged:()=>Promise<void>; onNotify:(message:string)=>void }) {
  const [sheets,setSheets] = useState<PrepSheet[]>([]);
  const [company,setCompany] = useState("");
  const [role,setRole] = useState("");
  const [authenticated,setAuthenticated] = useState(false);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [showAll,setShowAll] = useState(false);

  async function load() {
    const response = await fetch("/api/prep",{cache:"no-store"});
    if (!response.ok) { setAuthenticated(false); setSheets([]); return; }
    const result = await response.json() as {data:PrepSheet[]};
    setAuthenticated(true); setSheets(result.data);
  }

  useEffect(() => {
    let mounted=true;
    fetch("/api/prep",{cache:"no-store"}).then(async response=>{
      if (!mounted) return;
      if (!response.ok) { setAuthenticated(false); setLoading(false); return; }
      const result=await response.json() as {data:PrepSheet[]};
      setAuthenticated(true); setSheets(result.data); setLoading(false);
    }).catch(()=>{if(mounted)setLoading(false);});
    return ()=>{mounted=false;};
  },[]);

  async function createSheet(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const companyName=company.trim();
    if(!companyName||saving)return;
    setSaving(true);
    try {
      const response=await fetch("/api/prep",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({company:companyName,roleTitle:role.trim()||undefined})});
      if(response.status===401){setAuthenticated(false);onNotify("Sign in to save a company prep sheet");return;}
      if(!response.ok){onNotify("Could not create that prep sheet");return;}
      const result=await response.json() as {data:{id:string}};
      const defaults=[
        {title:"Read the company product and latest news",category:"RESEARCH"},
        {title:"Map role skills to one project or experience",category:"SKILLS"},
        {title:"Prepare three interview stories and questions",category:"INTERVIEW"}
      ];
      for(const task of defaults){
        const added=await fetch("/api/prep",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({sheetId:result.data.id,...task})});
        if(!added.ok)throw new Error("Task setup failed");
      }
      await load(); await onChanged(); setCompany(""); setRole(""); onNotify(`${companyName} prep sheet created`);
    } catch { onNotify("The sheet was created, but its starter tasks could not be loaded. Try refreshing."); }
    finally { setSaving(false); }
  }

  async function toggleTask(task:PrepTask) {
    const completed=!task.completed;
    const response=await fetch("/api/prep",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({taskId:task.id,completed})});
    if(!response.ok){onNotify(response.status===401?"Sign in to update your prep sheet":"Could not update that task");return;}
    setSheets(current=>current.map(sheet=>({...sheet,tasks:sheet.tasks.map(item=>item.id===task.id?{...item,completed}:item)})));
    await onChanged();
  }

  return <section className="section-card prep-card" id="prep">
    <div className="prep-header"><h3>Company prep sheets</h3><span className="pipeline-total">{loading?"Loading…":`${sheets.length} saved`}</span></div>
    <div className="section-sub" style={{marginTop:5}}>A focused plan for every role you care about.</div>
    {!loading&&!sheets.length&&<div className="prep-empty"><Sparkles size={15}/><span>{authenticated?"Start with a company you’re interested in.":"Sign in to build private company prep sheets."}</span></div>}
    {(showAll?sheets:sheets.slice(0,3)).map(sheet=>{
      const done=sheet.tasks.filter(task=>task.completed).length;
      const percent=sheet.tasks.length?Math.round(done/sheet.tasks.length*100):0;
      return <div className="company-prep" key={sheet.id} style={{alignItems:"flex-start"}}>
        <div className="mini-logo">{sheet.company.slice(0,1).toUpperCase()}</div>
        <div style={{flex:1,minWidth:0}}><div className="prep-co">{sheet.company}</div><div className="prep-role">{sheet.roleTitle||"Company preparation"}</div>
          <div className="prep-task-list">{sheet.tasks.map(task=><label key={task.id} className={`prep-task ${task.completed?"complete":""}`}><input type="checkbox" checked={task.completed} onChange={()=>void toggleTask(task)}/><span>{task.title}</span><Check size={10}/></label>)}</div>
          <div className="progress-bar" style={{width:"100%",marginTop:9}}><span style={{width:`${percent}%`}}/></div>
        </div><small style={{fontSize:8,color:"#8c958e"}}>{percent}%</small>
      </div>;
    })}
    {sheets.length>3&&<button className="prep-more" onClick={()=>setShowAll(value=>!value)}>{showAll?"Show fewer prep sheets":`Show all ${sheets.length} prep sheets`}</button>}
    <form onSubmit={createSheet} className="prep-create-form">
      <input aria-label="Company name" id="company-name" required maxLength={100} value={company} onChange={event=>setCompany(event.target.value)} placeholder="Company name"/>
      <input aria-label="Role title" maxLength={160} value={role} onChange={event=>setRole(event.target.value)} placeholder="Role (optional)"/>
      <button className="tiny-link" type="submit" disabled={saving}><Plus size={11}/>{saving?"Creating…":"Create a prep sheet"}</button>
    </form>
  </section>;
}
