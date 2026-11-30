"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, Bell, Bookmark, BriefcaseBusiness, Building2, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Command, Compass, FileText, Filter, GraduationCap, LayoutDashboard, Mail, MapPin, Menu, Plus, Search, Settings2, Sparkles, Target, X } from "lucide-react";
import { companyPrep, previewJobs, type Opportunity } from "@/lib/jobs";

type FilterKey = "All roles" | "Internships" | "Full-time" | "Remote";

export function Dashboard() {
  const [filter, setFilter] = useState<FilterKey>("All roles");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [saved, setSaved] = useState<string[]>(["figma-design"]);
  const [toast, setToast] = useState("");
  const [showSaved, setShowSaved] = useState(false);
  const [sortRecent, setSortRecent] = useState(true);

  const jobs = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return previewJobs.filter(job => {
      const categoryMatch = filter === "All roles" || (filter === "Internships" && job.type === "Internship") || (filter === "Full-time" && job.type === "Full-time") || (filter === "Remote" && job.workMode === "Remote");
      const savedMatch = !showSaved || saved.includes(job.id);
      const queryMatch = !normalized || `${job.company} ${job.title} ${job.location} ${job.tags.join(" ")}`.toLowerCase().includes(normalized);
      return categoryMatch && savedMatch && queryMatch;
    }).sort((a,b) => sortRecent ? a.postedOrder-b.postedOrder : a.company.localeCompare(b.company));
  }, [filter, query, showSaved, saved, sortRecent]);

  function notify(message: string) { setToast(message); window.setTimeout(() => setToast(""), 2600); }
  function toggleSaved(id: string) {
    const isSaved = saved.includes(id);
    setSaved(current => isSaved ? current.filter(item => item !== id) : [...current, id]);
    notify(isSaved ? "Removed from your saved roles" : "Saved to your shortlist");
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
        <div className="profile-card"><div className="avatar">A</div><div className="profile-info"><div className="profile-name">Aarav Mehta</div><div className="profile-sub">Computer Science · 2026</div></div><ChevronDown size={13} color="#8f9991"/></div>
      </div>
    </aside>

    <main className="main">
      <div className="topbar"><div className="crumb">Workspace <span style={{padding:"0 8px",color:"#c0c7c1"}}>/</span> <b>Overview</b></div><div className="top-actions"><span className="date-pill"><CalendarDays size={11} style={{verticalAlign:"-2px",marginRight:6}}/>Monday, 30 November</span><button className="icon-btn" aria-label="Notifications" onClick={() => notify("You're all caught up") }><Bell size={14}/></button></div></div>
      <section className="hero"><div><div className="eyebrow"><span className="live-dot"/> YOUR CAREER, IN MOTION</div><h1>A clearer path to<br/>your next opportunity.</h1><p>Good morning, Aarav. Here’s what’s moving in your corner of the job market.</p></div><div className="hero-actions"><button className="button-light" onClick={() => {setShowSaved(false);document.getElementById("search-jobs")?.focus()}}><Search size={13}/> Explore roles</button><button className="button-primary" onClick={() => notify("Your prep sheet is ready to personalize")}><Plus size={14}/> Build a prep sheet</button></div></section>

      <section className="metric-grid" aria-label="Your placement snapshot">
        <div className="metric"><div className="metric-top"><span>New opportunities</span><ArrowDownRight size={14} className="metric-icon"/></div><div className="metric-number">24</div><div className="metric-foot"><strong>+8 this week</strong> across your interests</div><div className="metric-spark"><Sparkles size={15}/></div></div>
        <div className="metric"><div className="metric-top"><span>Applications in motion</span><BriefcaseBusiness size={14} className="metric-icon"/></div><div className="metric-number">06</div><div className="metric-foot"><strong>2 need a follow-up</strong> this week</div></div>
        <div className="metric"><div className="metric-top"><span>Companies on your list</span><Building2 size={14} className="metric-icon"/></div><div className="metric-number">12</div><div className="metric-foot">Across <strong>4 role categories</strong></div></div>
        <div className="metric"><div className="metric-top"><span>Prep momentum</span><Target size={14} className="metric-icon"/></div><div className="metric-number">68<span style={{fontSize:15,color:"#718078"}}>%</span></div><div className="metric-foot"><strong>Looking steady</strong> — keep the rhythm</div></div>
      </section>

      <div className="content-grid">
        <section className="section-card" id="opportunities">
          <div className="section-head"><div><div className="section-title">{showSaved ? "Your saved roles" : "Worth a closer look"}</div><div className="section-sub">Roles that fit your direction, gathered in one place.</div></div><span className="result-count">{jobs.length} opportunities</span></div>
          <div className="filters"><label className="search-box"><Search size={13}/><input id="search-jobs" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search role, company, or skill..."/></label>{(["All roles","Internships","Full-time","Remote"] as FilterKey[]).map(option => <button key={option} className={`filter-btn ${filter === option ? "selected" : ""}`} onClick={() => setFilter(option)}>{option}</button>)}<button className="filter-btn" onClick={() => setSortRecent(!sortRecent)} title="Change sort order"><Filter size={11}/><span className="sort-label">{sortRecent ? "Recent" : "A–Z"}</span></button></div>
          <div className="job-list">
            {jobs.length ? jobs.map(job => <JobRow key={job.id} job={job} isSaved={saved.includes(job.id)} onSave={() => toggleSaved(job.id)} onOpen={() => setSelected(job)}/>) : <div className="empty-state">No roles match just yet. Try another search or filter.</div>}
          </div>
          <div style={{padding:"12px 17px",borderTop:"1px solid #f0f2ee",display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{fontSize:8,color:"#9aa29c"}}>PREVIEW OPPORTUNITIES · FEED SOURCES SHOWN PER ROLE</span><button className="tiny-link" style={{border:0,background:"none",cursor:"pointer"}} onClick={() => notify("You're viewing all available preview roles")}>View all roles <ArrowRight size={10} style={{verticalAlign:"-2px"}}/></button></div>
        </section>

        <aside className="panel-stack">
          <section className="section-card prep-card" id="prep"><div className="prep-header"><h3>Pick up where you left off</h3><a className="tiny-link" href="#prep">All sheets</a></div><div className="section-sub" style={{marginTop:5}}>Your company prep, at a glance.</div>{companyPrep.map(company => <div className="company-prep" key={company.name}><div className="mini-logo" style={{color:company.color}}>{company.mark}</div><div><div className="prep-co">{company.name}</div><div className="prep-role">{company.role}</div></div><div className="progress"><div className="progress-bar"><span style={{width:`${company.percent}%`}}/></div><small>{company.percent}%</small></div></div>)}<button className="tiny-link" style={{border:0,background:"none",padding:"14px 0 0",cursor:"pointer"}} onClick={() => notify("Choose a role to start a tailored prep sheet")}><Plus size={11} style={{verticalAlign:"-2px"}}/> Start another prep sheet</button></section>
          <section className="section-card insight-card"><div className="insight-eyebrow"><Sparkles size={10} style={{verticalAlign:"-2px",marginRight:5}}/> A small signal</div><h3>November hiring is picking up in product.</h3><p>3 of your saved companies have posted product roles in the last 7 days. Your Stripe prep sheet is 68% complete.</p><button onClick={() => {setFilter("Internships");setShowSaved(false);notify("Showing internship roles")}}>Explore product roles <ArrowRight size={11} style={{verticalAlign:"-2px",marginLeft:5}}/></button></section>
          <section className="section-card pipeline" id="pipeline"><div className="pipeline-head"><h3>Your pipeline</h3><span className="pipeline-total">6 active</span></div><div className="pipeline-stats"><div className="pipeline-stat"><strong>03</strong><span>Applied</span></div><div className="pipeline-stat"><strong>02</strong><span>In review</span></div><div className="pipeline-stat"><strong>01</strong><span>Interview</span></div></div></section>
        </aside>
      </div>
      <div style={{fontSize:8,color:"#a1a9a3",padding:"18px 1px 0"}}>Sample preview data shown · Hiring details should always be verified on the employer’s application page.</div>
    </main>

    {selected && <JobDetail job={selected} isSaved={saved.includes(selected.id)} onSave={() => toggleSaved(selected.id)} onClose={() => setSelected(null)} onNotify={notify}/>}
    {toast && <div className="toast" role="status"><Check size={12} style={{verticalAlign:"-2px",marginRight:7}}/>{toast}</div>}
  </div>;
}

function JobRow({job,isSaved,onSave,onOpen}:{job:Opportunity;isSaved:boolean;onSave:()=>void;onOpen:()=>void}) {
  return <article className="job-row" onClick={onOpen} onKeyDown={e => {if(e.key === "Enter") onOpen()}} tabIndex={0} role="button" aria-label={`View ${job.title} at ${job.company}`}>
    <div className="company-logo">{job.mark}</div><div><div className="job-title">{job.title}</div><div className="company-line"><span>{job.company}</span><i/><span><MapPin size={9} style={{verticalAlign:"-1px",marginRight:2}}/>{job.location}</span></div><div className="tag-row"><span className="tag green">{job.type}</span>{job.tags.slice(0,2).map(tag=><span className="tag" key={tag}>{tag}</span>)}{job.workMode === "Remote" && <span className="tag">Remote</span>}</div></div><div className="job-side"><div className="posted"><Clock3 size={9} style={{verticalAlign:"-1px",marginRight:3}}/>{job.posted}</div><button className={`save-btn ${isSaved ? "saved" : ""}`} aria-label={isSaved ? "Remove saved role" : "Save role"} title={isSaved ? "Saved" : "Save role"} onClick={e => {e.stopPropagation();onSave()}}><Bookmark size={14} fill={isSaved ? "currentColor" : "none"}/></button><div className="source-note">{job.source === "Preview" ? "Preview role" : `via ${job.source}`}</div></div>
  </article>;
}

function JobDetail({job,isSaved,onSave,onClose,onNotify}:{job:Opportunity;isSaved:boolean;onSave:()=>void;onClose:()=>void;onNotify:(message:string)=>void}) {
  const subject = encodeURIComponent(`Question about ${job.title} at ${job.company}`);
  const body = encodeURIComponent(`Hello ${job.hiringContact?.name ?? "Hiring Team"},\n\nI’m a Computer Science student graduating in 2026 and I’m interested in the ${job.title} opportunity at ${job.company}.\n\nI’d love to learn more about the role and how my experience could contribute. Would you be open to a brief conversation?\n\nThank you,\nAarav`);
  return <div className="detail-overlay" onMouseDown={e => {if(e.target === e.currentTarget) onClose()}}><section className="detail-panel" role="dialog" aria-modal="true" aria-label={`${job.title} details`}><button className="detail-close" onClick={onClose} aria-label="Close details"><X size={15}/></button><div className="detail-brand"><div className="company-logo">{job.mark}</div><div><h2>{job.title}</h2><p>{job.company} · {job.location}</p></div></div><div className="tag-row" style={{marginBottom:18}}><span className="tag green">{job.type}</span><span className="tag">{job.workMode}</span><span className="tag">{job.posted}</span></div><div className="detail-section"><h3>What you’ll work on</h3><p>{job.summary}</p></div><div className="detail-section"><h3>JD, made clearer</h3><p>These are the main capabilities explicitly called out or strongly suggested by the role description. Compare them with the original employer post before applying.</p><div className="tag-row">{job.skills.map(skill=><span className="tag green" key={skill}>{skill}</span>)}</div></div><div className="detail-section"><h3>What they’re looking for</h3>{job.eligibility.map(item=><p key={item} style={{margin:"0 0 9px"}}>• &nbsp;{item}</p>)}</div><div className="detail-section"><h3>Preparation, made practical</h3><p>1. Map one project to the skills above.<br/>2. Prepare a concise story about the problem, your approach, and what changed.<br/>3. Review the company’s product and bring two thoughtful questions.</p><button className="tiny-link" style={{border:0,background:"none",padding:"12px 0 0",cursor:"pointer"}} onClick={() => onNotify(`Started a ${job.company} prep sheet`)}>Open company prep sheet <ArrowRight size={10} style={{verticalAlign:"-2px"}}/></button></div><div className="detail-section"><h3>Source & contact</h3><p>Listing source: {job.source}. Preview examples are for interface demonstration and are not verified openings.</p><div className="detail-actions"><a className="button-primary" href={job.sourceUrl} target="_blank" rel="noreferrer">View employer posting <ArrowRight size={12}/></a><a className="button-light" href={`mailto:${job.hiringContact?.email}?subject=${subject}&body=${body}`}><Mail size={12}/> Draft HR email</a></div><button className="button-light" style={{marginTop:9}} onClick={onSave}><Bookmark size={12} fill={isSaved ? "currentColor" : "none"}/>{isSaved ? "Saved to shortlist" : "Save this role"}</button></div></section></div>;
}
