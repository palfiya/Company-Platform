"use client";

import { useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness, CalendarClock } from "lucide-react";

type ApplicationRow = {
  id: string;
  status: "SAVED" | "APPLIED" | "ASSESSMENT" | "INTERVIEW" | "OFFER" | "REJECTED" | "WITHDRAWN";
  followUpAt: string | null;
  job: { id: string; company: string; title: string; location: string | null; sourceUrl: string };
};
const statuses: ApplicationRow["status"][] = ["SAVED","APPLIED","ASSESSMENT","INTERVIEW","OFFER","REJECTED","WITHDRAWN"];

export function ApplicationsPanel({ refreshKey, onChanged, onNotify }: { refreshKey:number; onChanged:()=>Promise<void>; onNotify:(message:string)=>void }) {
  const [rows,setRows] = useState<ApplicationRow[]>([]);
  const [signedIn,setSignedIn] = useState(false);
  const [loading,setLoading] = useState(true);
  const [savingId,setSavingId] = useState("");
  const [showAll,setShowAll] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetch("/api/applications",{cache:"no-store"}).then(async response => {
      if (!mounted) return;
      if (!response.ok) { setSignedIn(false); setRows([]); setLoading(false); return; }
      const data = await response.json() as {data:ApplicationRow[]};
      setRows(data.data); setSignedIn(true); setLoading(false);
    }).catch(() => { if (mounted) { setRows([]); setLoading(false); } });
    return () => { mounted = false; };
  },[refreshKey]);

  async function update(row:ApplicationRow, fields:{status?:ApplicationRow["status"];followUpAt?:string|null}) {
    setSavingId(row.id);
    const response = await fetch("/api/applications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,...fields,...(fields.followUpAt ? {followUpAt:new Date(fields.followUpAt).toISOString()} : {})})});
    if (!response.ok) { onNotify(response.status===401?"Sign in to update your pipeline":"Could not save that change"); setSavingId(""); return; }
    setRows(current=>current.map(item=>item.id===row.id?{...item,...fields}:item));
    await onChanged();
    setSavingId("");
  }

  const applied = rows.filter(row=>row.status==="APPLIED").length;
  const review = rows.filter(row=>row.status==="ASSESSMENT"||row.status==="INTERVIEW").length;
  const interviews = rows.filter(row=>row.status==="INTERVIEW").length;
  const visible = showAll?rows:rows.slice(0,4);
  return <section className="section-card pipeline" id="pipeline">
    <div className="pipeline-head"><h3>Your pipeline</h3><span className="pipeline-total">{loading?"Loading…":signedIn?`${rows.length} tracked`:"Private to your account"}</span></div>
    <div className="pipeline-stats"><div className="pipeline-stat"><strong>{signedIn?applied:"—"}</strong><span>Applied</span></div><div className="pipeline-stat"><strong>{signedIn?review:"—"}</strong><span>In review</span></div><div className="pipeline-stat"><strong>{signedIn?interviews:"—"}</strong><span>Interview</span></div></div>
    {!loading && !signedIn && <div className="pipeline-empty">Sign in to keep your application progress together.</div>}
    {signedIn && !rows.length && <div className="pipeline-empty"><BriefcaseBusiness size={16}/><span>Track a role from its details to start your pipeline.</span></div>}
    {visible.map(row=><div className="application-row" key={row.id}>
      <div className="application-copy"><strong>{row.job.company}</strong><span>{row.job.title}</span></div>
      <div className="application-controls">
        <select aria-label={`Application status for ${row.job.company}`} value={row.status} disabled={savingId===row.id} onChange={event=>void update(row,{status:event.target.value as ApplicationRow["status"]})}>{statuses.map(status=><option key={status} value={status}>{status.toLowerCase().replace(/^./,letter=>letter.toUpperCase()).replace("_"," ")}</option>)}</select>
        <label aria-label={`Follow-up date for ${row.job.company}`} title="Set a follow-up date"><CalendarClock size={12}/><input type="date" value={row.followUpAt?.slice(0,10)??""} onChange={event=>void update(row,{followUpAt:event.target.value?`${event.target.value}T09:00:00.000Z`:null})}/></label>
      </div>
    </div>)}
    {rows.length>4 && <button className="application-more" onClick={()=>setShowAll(value=>!value)}>{showAll?"Show fewer applications":`Show all ${rows.length} applications`} <ArrowRight size={11}/></button>}
  </section>;
}
