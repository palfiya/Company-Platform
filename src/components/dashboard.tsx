"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, Bell, Bookmark, BriefcaseBusiness, Building2, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Compass, FileText, Filter, LayoutDashboard, Mail, MapPin, Plus, Search, Settings2, Sparkles, Target, X } from "lucide-react";
import { previewJobs, type Opportunity } from "@/lib/jobs";
import { signOutAction } from "@/app/actions";

type FilterKey = "All roles" | "Internships" | "Full-time" | "Remote";
type Summary = { newOpportunities:number; tracked:number; applied:number; inReview:number; interviews:number; companies:number; completedTasks:number; totalTasks:number; followUps:number };
type PrepSheetData = { id:string; company:string; roleTitle:string; tasks:Array<{id:string;title:string;category:string;completed:boolean}> };

export function Dashboard() {
  const [filter, setFilter] = useState<FilterKey>("All roles");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [saved, setSaved] = useState<string[]>(["figma-design"]);
  const [toast, setToast] = useState("");
  const [showSaved, setShowSaved] = useState(false);
  const [sortRecent, setSortRecent] = useState(true);
  const [opportunities, setOpportunities] = useState(previewJobs);
  const [hasLiveFeed, setHasLiveFeed] = useState(false);
  const [today, setToday] = useState("");
  const [summary,setSummary] = useState<Summary | null>(null);
  const [prepSheets,setPrepSheets] = useState<PrepSheetData[]>([]);
  const [isAuthenticated,setIsAuthenticated] = useState(false);

  useEffect(() => {
    setToday(new Intl.DateTimeFormat("en-IN", { weekday:"long", day:"numeric", month:"long" }).format(new Date()));
    let mounted = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/jobs", { cache: "no-store" });
        if (!response.ok) return;
        const payload = await response.json() as { data?: Array<{ id:string; company:string; title:string; location:string|null; workplaceType:string|null; employmentType:string|null; summary:string; sourceUrl:string; postedAt:string|null; firstSeenAt:string; lastSeenAt:string; skills:string[]; qualifications:string[]; feedSource:{provider:string} }> };
        if (!mounted || !payload.data?.length) return;
        const mapped: Opportunity[] = payload.data.map((job,index) => {
          const postedAt = job.postedAt ? new Date(job.postedAt) : null;
          const age = postedAt ? Math.max(0,Math.floor((Date.now()-postedAt.getTime())/86_400_000)) : null;
          const type: Opportunity["type"] = /intern/i.test(`${job.employmentType ?? ""} ${job.title}`) ? "Internship" : "Full-time";
          const source: Opportunity["source"] = job.feedSource.provider === "GREENHOUSE" ? "Greenhouse" : "Lever";
          return { id:job.id, company:job.company, mark:job.company.slice(0,1).toUpperCase(), title:job.title, location:job.location ?? "Location not specified", type, workMode:job.workplaceType ?? "Not specified", posted:age === null ? "Recently indexed" : age === 0 ? "Today" : `${age}d ago`, postedOrder:Date.parse(job.postedAt ?? job.firstSeenAt) || index, tags:job.skills.slice(0,3), source, sourceUrl:job.sourceUrl, summary:job.summary, skills:job.skills, eligibility:job.qualifications.slice(0,5) };
        });
        setOpportunities(mapped);
        setHasLiveFeed(true);
      } catch { /* Keep the preview experience if a database feed is unavailable. */ }
    };
    const refreshPersonal = async () => {
      try {
        const [summaryResponse,prepResponse,savedResponse] = await Promise.all([fetch("/api/dashboard/summary",{cache:"no-store"}),fetch("/api/prep",{cache:"no-store"}),fetch("/api/saved",{cache:"no-store"})]);
        if (!mounted) return;
        if (summaryResponse.ok) { const value = await summaryResponse.json() as {data:Summary}; setSummary(value.data); setIsAuthenticated(true); }
        if (prepResponse.ok) { const value = await prepResponse.json() as {data:PrepSheetData[]}; setPrepSheets(value.data); }
        if (savedResponse.ok) { const value = await savedResponse.json() as {data:Array<{jobId:string}>}; setSaved(value.data.map(item=>item.jobId)); }
      } catch { /* Personal data stays empty when no authenticated session is available. */ }
    };
    void refresh();
    void refreshPersonal();
    const timer = window.setInterval(() => { void refresh(); void refreshPersonal(); },15*60*1000);
    return () => { mounted = false; window.clearInterval(timer); };
  },[]);

  const jobs = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return opportunities.filter(job => {
      const categoryMatch = filter === "All roles" || (filter === "Internships" && job.type === "Internship") || (filter === "Full-time" && job.type === "Full-time") || (filter === "Remote" && job.workMode === "Remote");
      const savedMatch = !showSaved || saved.includes(job.id);
      const queryMatch = !normalized || `${job.company} ${job.title} ${job.location} ${job.tags.join(" ")}`.toLowerCase().includes(normalized);
      return categoryMatch && savedMatch && queryMatch;
    }).sort((a,b) => sortRecent ? a.postedOrder-b.postedOrder : a.company.localeCompare(b.company));
  }, [filter, query, showSaved, saved, sortRecent, opportunities]);

  function notify(message: string) { setToast(message); window.setTimeout(() => setToast(""), 2600); }
  async function toggleSaved(id: string) {
    const isSaved = saved.includes(id);
    if (hasLiveFeed) {
      const response = await fetch("/api/saved", { method:isSaved ? "DELETE" : "POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({jobId:id}) });
      if (!response.ok) { notify(response.status === 401 ? "Sign in to save roles to your account" : "Could not update saved roles"); return; }
    }
    setSaved(current => isSaved ? current.filter(item => item !== id) : [...current, id]);
    notify(isSaved ? "Removed from your saved roles" : "Saved to your shortlist");
  }

  async function trackApplication(job: Opportunity) {
    const response = await fetch("/api/applications", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({jobId:job.id}) });
    if (response.status === 401) { notify("Sign in to track this application"); return; }
    if (!response.ok) { notify("Could not add this role to your pipeline"); return; }
    const refreshed = await fetch("/api/dashboard/summary",{cache:"no-store"});
    if (refreshed.ok) { const value = await refreshed.json() as {data:Summary}; setSummary(value.data); }
    notify(`${job.company} added to your application pipeline`);
  }

  async function refreshSummary() {
    const response = await fetch("/api/dashboard/summary",{cache:"no-store"});
    if (response.ok) { const value = await response.json() as {data:Summary}; setSummary(value.data); }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><img src="/brand-mark.svg" alt=""/><div className="brand-copy"><div className="brand-name">campussignal</div><div className="brand-caption">YOUR NEXT MOVE, CLEARER</div></div></div>
      <div className="nav-label">Workspace</div>
      <a className="nav-item active" href="#opportunities"><LayoutDashboard size={15}/><span>Overview</span></a>
      <a className="nav-item" href="#opportunities" onClick={() => setShowSaved(false)}><Compass size={15}/><span>Opportunities</span><span className="nav-count">24</span></a>
      <a className={`nav-item ${showSaved ? "active" : ""}`} href="#opportunities" onClick={() => setShowSaved(!showSaved)}><Bookmark size={15}/><span>Saved roles</span><span className="nav-count">{saved.length}</span></a>
      <a className="nav-item" href="#pipeline"><BriefcaseBusiness size={15}/><span>Applications</span></a>
      <a className="nav-item" href="#prep"><FileText size={15}/><span>Prep sheets</span></a>
      <div className="nav-label" style={{marginTop:23}}>Your journey</div>
      <a className="nav-item" href="#prep"><Target size={15}/><span>Skill roadmap</span></a>
      <a className="nav-item" href="#prep"><Building2 size={15}/><span>Companies</span></a>
      <div className="sidebar-bottom">
        <a className="nav-item" href="mailto:hello@campussignal.app"><CircleHelp size={15}/><span>Help & feedback</span></a>
        <a className="nav-item" href="#settings"><Settings2 size={15}/><span>Settings</span></a>
        <div className="profile-card"><div className="avatar">{isAuthenticated?"A":"G"}</div><div className="profile-info"><div className="profile-name">{isAuthenticated?"Your account":"Guest preview"}</div><div className="profile-sub">{isAuthenticated?"Private workspace":"Sample workspace"}</div></div><ChevronDown size={13} color="#8f9991"/></div>
      </div>
    </aside>

    <main className="main">
      <div className="topbar"><div className="crumb">Workspace <span style={{padding:"0 8px",color:"#c0c7c1"}}>/</span> <b>Overview</b></div><div className="top-actions"><span className="date-pill"><CalendarDays size={11} style={{verticalAlign:"-2px",marginRight:6}}/>{today || "Your workspace"}</span>{isAuthenticated ? <form action={signOutAction}><button type="submit" style={{fontSize:10,color:"#286b49",textDecoration:"none",fontWeight:650,border:0,background:"none"}}>Sign out</button></form> : <a href="/login" style={{fontSize:10,color:"#286b49",textDecoration:"none",fontWeight:650}}>Sign in</a>}<button className="icon-btn" aria-label="Notifications" onClick={() => notify("You're all caught up") }><Bell size={14}/></button></div></div>
      <section className="hero"><div><div className="eyebrow"><span className="live-dot"/> YOUR CAREER, IN MOTION</div><h1>A clearer path to<br/>your next opportunity.</h1><p>Good morning, Aarav. Here’s what’s moving in your corner of the job market.</p></div><div className="hero-actions"><button className="button-light" onClick={() => {setShowSaved(false);document.getElementById("search-jobs")?.focus()}}><Search size={13}/> Explore roles</button><button className="button-primary" onClick={() => notify("Your prep sheet is ready to personalize")}><Plus size={14}/> Build a prep sheet</button></div></section>

      <section className="metric-grid" aria-label="Your placement snapshot">
        <div className="metric"><div className="metric-top"><span>New opportunities</span><ArrowDownRight size={14} className="metric-icon"/></div><div className="metric-number">{summary?.newOpportunities ?? "—"}</div><div className="metric-foot">{summary ? "added in the last 7 days" : hasLiveFeed ? "Sign in to see your 7-day count" : "Connect a hiring feed to begin"}</div><div className="metric-spark"><Sparkles size={15}/></div></div>
        <div className="metric"><div className="metric-top"><span>Applications in motion</span><BriefcaseBusiness size={14} className="metric-icon"/></div><div className="metric-number">{summary?.tracked ?? "—"}</div><div className="metric-foot">{summary ? `${summary.followUps} follow-ups due` : "Sign in to build your pipeline"}</div></div>
        <div className="metric"><div className="metric-top"><span>Companies on your list</span><Building2 size={14} className="metric-icon"/></div><div className="metric-number">{summary?.companies ?? "—"}</div><div className="metric-foot">Your personal prep sheets</div></div>
        <div className="metric"><div className="metric-top"><span>Prep momentum</span><Target size={14} className="metric-icon"/></div><div className="metric-number">{summary && summary.totalTasks ? Math.round(summary.completedTasks/summary.totalTasks*100) : "—"}<span style={{fontSize:15,color:"#718078"}}>{summary && summary.totalTasks ? "%" : ""}</span></div><div className="metric-foot">{summary ? `${summary.completedTasks} of ${summary.totalTasks} tasks completed` : "Track preparation as you go"}</div></div>
      </section>

      <div className="content-grid">
        <section className="section-card" id="opportunities">
          <div className="section-head"><div><div className="section-title">{showSaved ? "Your saved roles" : "Worth a closer look"}</div><div className="section-sub">Roles that fit your direction, gathered in one place.</div></div><span className="result-count">{jobs.length} opportunities</span></div>
          <div className="filters"><label className="search-box"><Search size={13}/><input id="search-jobs" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search role, company, or skill..."/></label>{(["All roles","Internships","Full-time","Remote"] as FilterKey[]).map(option => <button key={option} className={`filter-btn ${filter === option ? "selected" : ""}`} onClick={() => setFilter(option)}>{option}</button>)}<button className="filter-btn" onClick={() => setSortRecent(!sortRecent)} title="Change sort order"><Filter size={11}/><span className="sort-label">{sortRecent ? "Recent" : "A–Z"}</span></button></div>
          <div className="job-list">
            {jobs.length ? jobs.map(job => <JobRow key={job.id} job={job} isSaved={saved.includes(job.id)} onSave={() => toggleSaved(job.id)} onOpen={() => setSelected(job)}/>) : <div className="empty-state">No roles match just yet. Try another search or filter.</div>}
          </div>
          <div style={{padding:"12px 17px",borderTop:"1px solid #f0f2ee",display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{fontSize:8,color:"#9aa29c"}}>{hasLiveFeed ? "LIVE FEED · REFRESHES EVERY 15 MINUTES" : "PREVIEW DATA · CONNECT A FEED FOR LIVE ROLES"}</span><button className="tiny-link" style={{border:0,background:"none",cursor:"pointer"}} onClick={() => notify(hasLiveFeed ? "Live feed is up to date" : "Add public board IDs in your environment to connect live jobs")}>View all roles <ArrowRight size={10} style={{verticalAlign:"-2px"}}/></button></div>
        </section>

        <aside className="panel-stack">
          <PrepWorkspace sheets={prepSheets} setSheets={setPrepSheets} onNotify={notify} onChanged={refreshSummary}/>
          <section className="section-card insight-card"><div className="insight-eyebrow"><Sparkles size={10} style={{verticalAlign:"-2px",marginRight:5}}/> A small signal</div><h3>November hiring is picking up in product.</h3><p>3 of your saved companies have posted product roles in the last 7 days. Your Stripe prep sheet is 68% complete.</p><button onClick={() => {setFilter("Internships");setShowSaved(false);notify("Showing internship roles")}}>Explore product roles <ArrowRight size={11} style={{verticalAlign:"-2px",marginLeft:5}}/></button></section>
          <section className="section-card pipeline" id="pipeline"><div className="pipeline-head"><h3>Your pipeline</h3><span className="pipeline-total">{summary ? `${summary.tracked} tracked` : "Sign in to track"}</span></div><div className="pipeline-stats"><div className="pipeline-stat"><strong>{summary?.applied ?? "—"}</strong><span>Applied</span></div><div className="pipeline-stat"><strong>{summary?.inReview ?? "—"}</strong><span>In review</span></div><div className="pipeline-stat"><strong>{summary?.interviews ?? "—"}</strong><span>Interview</span></div></div></section>
        </aside>
      </div>
      <div style={{fontSize:8,color:"#a1a9a3",padding:"18px 1px 0"}}>{hasLiveFeed ? "Connected public board feeds refresh every 15 minutes · Verify all hiring details on the employer’s application page." : "Sample preview data shown · These are not verified openings."}</div>
    </main>

    {selected && <JobDetail job={selected} isSaved={saved.includes(selected.id)} live={hasLiveFeed} onSave={() => void toggleSaved(selected.id)} onTrack={() => void trackApplication(selected)} onClose={() => setSelected(null)} onNotify={notify}/>}
    {toast && <div className="toast" role="status"><Check size={12} style={{verticalAlign:"-2px",marginRight:7}}/>{toast}</div>}
  </div>;
}

function JobRow({job,isSaved,onSave,onOpen}:{job:Opportunity;isSaved:boolean;onSave:()=>void;onOpen:()=>void}) {
  return <article className="job-row" onClick={onOpen} onKeyDown={e => {if(e.key === "Enter") onOpen()}} tabIndex={0} role="button" aria-label={`View ${job.title} at ${job.company}`}>
    <div className="company-logo">{job.mark}</div><div><div className="job-title">{job.title}</div><div className="company-line"><span>{job.company}</span><i/><span><MapPin size={9} style={{verticalAlign:"-1px",marginRight:2}}/>{job.location}</span></div><div className="tag-row"><span className="tag green">{job.type}</span>{job.tags.slice(0,2).map(tag=><span className="tag" key={tag}>{tag}</span>)}{job.workMode === "Remote" && <span className="tag">Remote</span>}</div></div><div className="job-side"><div className="posted"><Clock3 size={9} style={{verticalAlign:"-1px",marginRight:3}}/>{job.posted}</div><button className={`save-btn ${isSaved ? "saved" : ""}`} aria-label={isSaved ? "Remove saved role" : "Save role"} title={isSaved ? "Saved" : "Save role"} onClick={e => {e.stopPropagation();onSave()}}><Bookmark size={14} fill={isSaved ? "currentColor" : "none"}/></button><div className="source-note">{job.source === "Preview" ? "Preview role" : `via ${job.source}`}</div></div>
  </article>;
}

function PrepWorkspace({sheets,setSheets,onNotify,onChanged}:{sheets:PrepSheetData[];setSheets:React.Dispatch<React.SetStateAction<PrepSheetData[]>>;onNotify:(message:string)=>void;onChanged:()=>Promise<void>}) {
  const [company,setCompany] = useState("");
  const [role,setRole] = useState("");
  const [authenticated,setAuthenticated] = useState<boolean | null>(null);
  const [saving,setSaving] = useState(false);
  useEffect(() => {
    let mounted = true;
    fetch("/api/prep",{cache:"no-store"}).then(async response => {
      if (!mounted) return;
      if (!response.ok) { setAuthenticated(false); return; }
      const result = await response.json() as {data:PrepSheetData[]};
      setAuthenticated(true); setSheets(result.data);
    }).catch(() => { if (mounted) setAuthenticated(false); });
    return () => { mounted = false; };
  },[setSheets]);

  async function createSheet(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const companyName = company.trim();
    if (!companyName || saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/prep",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({company:companyName,roleTitle:role.trim() || undefined})});
      if (response.status === 401) { onNotify("Sign in to save a company prep sheet"); setAuthenticated(false); return; }
      if (!response.ok) { onNotify("Could not create that prep sheet"); return; }
      const result = await response.json() as {data:{id:string}};
      const defaults = [
        {title:"Read the company product and latest news",category:"RESEARCH"},
        {title:"Map role skills to one project or experience",category:"SKILLS"},
        {title:"Prepare three interview stories and questions",category:"INTERVIEW"}
      ];
      for (const task of defaults) await fetch("/api/prep",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({sheetId:result.data.id,...task})});
      const updated = await fetch("/api/prep",{cache:"no-store"});
      if (updated.ok) { const value = await updated.json() as {data:PrepSheetData[]}; setSheets(value.data); await onChanged(); }
      setCompany(""); setRole(""); onNotify(`${companyName} prep sheet created`);
    } catch { onNotify("Could not connect to your prep sheets"); }
    finally { setSaving(false); }
  }

  async function toggleTask(task:PrepSheetData["tasks"][number]) {
    const completed = !task.completed;
    const response = await fetch("/api/prep",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({taskId:task.id,completed})});
    if (response.status === 401) { onNotify("Sign in to update your prep sheet"); return; }
    if (!response.ok) { onNotify("Could not update that task"); return; }
    setSheets(current => current.map(sheet => ({...sheet,tasks:sheet.tasks.map(item=>item.id===task.id?{...item,completed}:item)})));
    await onChanged();
  }

  return <section className="section-card prep-card" id="prep"><div className="prep-header"><h3>Company prep sheets</h3><span className="pipeline-total">{sheets.length} saved</span></div><div className="section-sub" style={{marginTop:5}}>A small plan for every role you care about.</div>{sheets.slice(0,3).map(sheet=>{const done=sheet.tasks.filter(task=>task.completed).length;const percent=sheet.tasks.length?Math.round(done/sheet.tasks.length*100):0;return <div className="company-prep" key={sheet.id} style={{alignItems:"flex-start"}}><div className="mini-logo">{sheet.company.slice(0,1).toUpperCase()}</div><div style={{flex:1,minWidth:0}}><div className="prep-co">{sheet.company}</div><div className="prep-role">{sheet.roleTitle || "Company preparation"}</div><div style={{marginTop:9,display:"grid",gap:7}}>{sheet.tasks.map(task=><button key={task.id} onClick={()=>void toggleTask(task)} style={{border:0,background:"none",padding:0,display:"flex",alignItems:"flex-start",gap:7,textAlign:"left",fontSize:9,color:task.completed?"#8b958e":"#526158",cursor:"pointer"}}><span style={{width:12,height:12,flex:"0 0 12px",border:`1px solid ${task.completed?"#5a9a6a":"#ccd4cc"}`,borderRadius:3,background:task.completed?"#e8f3e8":"white",color:"#3e8253",display:"grid",placeItems:"center"}}>{task.completed?<Check size={9}/>:null}</span><span style={{textDecoration:task.completed?"line-through":"none"}}>{task.title}</span></button>)}</div><div className="progress-bar" style={{width:"100%",marginTop:9}}><span style={{width:`${percent}%`}}/></div></div><small style={{fontSize:8,color:"#8c958e"}}>{percent}%</small></div>})}{authenticated===false && <div style={{fontSize:9,color:"#89928b",padding:"9px 0"}}>Sign in to keep your prep sheets private.</div>}<form onSubmit={createSheet} style={{borderTop:"1px solid #f0f2ee",paddingTop:12,marginTop:8,display:"grid",gap:7}}><input aria-label="Company name" required maxLength={100} value={company} onChange={event=>setCompany(event.target.value)} placeholder="Company name" style={{padding:"8px 9px",border:"1px solid #e8ebe7",borderRadius:5,fontSize:10,outlineColor:"#75a987"}}/><input aria-label="Role title" maxLength={160} value={role} onChange={event=>setRole(event.target.value)} placeholder="Role (optional)" style={{padding:"8px 9px",border:"1px solid #e8ebe7",borderRadius:5,fontSize:10,outlineColor:"#75a987"}}/><button className="tiny-link" type="submit" disabled={saving} style={{border:0,background:"none",padding:"5px 0",textAlign:"left",cursor:"pointer"}}><Plus size={11} style={{verticalAlign:"-2px"}}/> {saving?"Creating…":"Create a prep sheet"}</button></form></section>;
}

function JobDetail({job,isSaved,live,onSave,onTrack,onClose,onNotify}:{job:Opportunity;isSaved:boolean;live:boolean;onSave:()=>void;onTrack:()=>void;onClose:()=>void;onNotify:(message:string)=>void}) {
  const [contactEmail,setContactEmail] = useState("");
  const subject = encodeURIComponent(`Question about ${job.title} at ${job.company}`);
  const body = encodeURIComponent(`Hello ${job.hiringContact?.name ?? "Hiring Team"},\n\nI’m a Computer Science student graduating in 2026 and I’m interested in the ${job.title} opportunity at ${job.company}.\n\nI’d love to learn more about the role and how my experience could contribute. Would you be open to a brief conversation?\n\nThank you,\nAarav`);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim());
  const mailto = validEmail ? `mailto:${contactEmail.trim()}?subject=${subject}&body=${body}` : undefined;
  return <div className="detail-overlay" onMouseDown={e => {if(e.target === e.currentTarget) onClose()}}><section className="detail-panel" role="dialog" aria-modal="true" aria-label={`${job.title} details`}><button className="detail-close" onClick={onClose} aria-label="Close details"><X size={15}/></button><div className="detail-brand"><div className="company-logo">{job.mark}</div><div><h2>{job.title}</h2><p>{job.company} · {job.location}</p></div></div><div className="tag-row" style={{marginBottom:18}}><span className="tag green">{job.type}</span><span className="tag">{job.workMode}</span><span className="tag">{job.posted}</span></div><div className="detail-section"><h3>What you’ll work on</h3><p>{job.summary}</p></div><div className="detail-section"><h3>JD, made clearer</h3><p>Skills and requirements below are extracted from the employer description. Check the original posting for full context.</p><div className="tag-row">{job.skills.map(skill=><span className="tag green" key={skill}>{skill}</span>)}</div></div><div className="detail-section"><h3>What they’re looking for</h3>{job.eligibility.map(item=><p key={item} style={{margin:"0 0 9px"}}>• &nbsp;{item}</p>)}</div><div className="detail-section"><h3>Preparation, made practical</h3><p>1. Map one project to the skills above.<br/>2. Prepare a concise story about the problem, your approach, and what changed.<br/>3. Review the company’s product and bring two thoughtful questions.</p><button className="tiny-link" style={{border:0,background:"none",padding:"12px 0 0",cursor:"pointer"}} onClick={() => onNotify(`Started a ${job.company} prep sheet`)}>Open company prep sheet <ArrowRight size={10} style={{verticalAlign:"-2px"}}/></button></div><div className="detail-section"><h3>Source & contact</h3><p>{live ? `Live listing from ${job.source}. Confirm HR details on the employer's official site before sending.` : "Preview example for interface demonstration; this is not a verified opening."}</p><div className="detail-actions"><a className="button-primary" href={job.sourceUrl} target="_blank" rel="noreferrer">View employer posting <ArrowRight size={12}/></a>{mailto && <a className="button-light" href={mailto}><Mail size={12}/> Draft HR email</a>}</div><label style={{display:"block",fontSize:9,color:"#758079",marginTop:14}}>HR email from the official posting<input type="email" value={contactEmail} onChange={event => setContactEmail(event.target.value)} placeholder="name@company.com" style={{display:"block",width:"100%",marginTop:6,padding:"10px 11px",border:"1px solid #e8ebe6",borderRadius:6,fontSize:11,outlineColor:"#75a987"}}/></label>{live && <button className="button-light" style={{marginTop:9}} onClick={onTrack}><BriefcaseBusiness size={12}/> Track application</button>}<button className="button-light" style={{marginTop:9}} onClick={onSave}><Bookmark size={12} fill={isSaved ? "currentColor" : "none"}/>{isSaved ? "Saved to shortlist" : "Save this role"}</button></div></section></div>;
}
