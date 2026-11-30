"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownRight, ArrowRight, Bell, Bookmark, BriefcaseBusiness, Building2, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Compass, FileText, Filter, LayoutDashboard, Mail, MapPin, Search, Settings2, Sparkles, Target, X } from "lucide-react";
import { signOutAction } from "@/app/actions";
import { ApplicationsPanel } from "@/components/applications-panel";
import { PrepWorkspace } from "@/components/prep-workspace";
import { ProfileDialog, type StudentPreferences } from "@/components/profile-dialog";
import { toOpportunity, type Opportunity } from "@/lib/jobs";

type UserSummary = { name:string|null; email:string|null; image:string|null; profile:StudentPreferences|null };
type Summary = { user:UserSummary|null; newOpportunities:number; tracked:number; applied:number; inReview:number; interviews:number; companies:number; completedTasks:number; totalTasks:number; followUps:number };
type Feed = { provider:string; company:string|null; lastChecked:string|null };
type JobPayload = { data:Parameters<typeof toOpportunity>[0][]; total:number; nextCursor:string|null; feeds:Feed[]; refreshedAt:string|null };
type SavedPayload = { data:Array<{jobId:string;job:Parameters<typeof toOpportunity>[0]}> };

const emptyProfile:StudentPreferences={university:null,degree:null,graduationYear:null,preferredRoles:[],preferredCities:[]};
const emptySummary:Summary={user:null,newOpportunities:0,tracked:0,applied:0,inReview:0,interviews:0,companies:0,completedTasks:0,totalTasks:0,followUps:0};
type FilterKey="All roles"|"Internships"|"Full-time"|"Remote";

export function Dashboard() {
  const [filter,setFilter]=useState<FilterKey>("All roles");
  const [query,setQuery]=useState("");
  const [selected,setSelected]=useState<Opportunity|null>(null);
  const [saved,setSaved]=useState<string[]>([]);
  const [showSaved,setShowSaved]=useState(false);
  const [sortFit,setSortFit]=useState(true);
  const [opportunities,setOpportunities]=useState<Opportunity[]>([]);
  const [summary,setSummary]=useState<Summary|null>(null);
  const [feeds,setFeeds]=useState<Feed[]>([]);
  const [totalJobs,setTotalJobs]=useState(0);
  const [lastSync,setLastSync]=useState<string|null>(null);
  const [nextCursor,setNextCursor]=useState<string|null>(null);
  const [loadingMore,setLoadingMore]=useState(false);
  const [jobsLoading,setJobsLoading]=useState(true);
  const [jobsError,setJobsError]=useState(false);
  const [profileOpen,setProfileOpen]=useState(false);
  const [today,setToday]=useState("");
  const [toast,setToast]=useState("");
  const [applicationRefresh,setApplicationRefresh]=useState(0);
  const firstLoad=useRef(true);
  const profile=summary?.user?.profile??emptyProfile;
  const isAuthenticated=Boolean(summary?.user);

  useEffect(()=>{
    setToday(new Intl.DateTimeFormat("en-IN",{weekday:"long",day:"numeric",month:"long"}).format(new Date()));
    let mounted=true;
    async function refreshDashboard(){
      if(firstLoad.current)setJobsLoading(true);
      try{
        const params=new URLSearchParams();
        params.set("limit","40");
        if(query.trim())params.set("q",query.trim());
        if(filter==="Internships")params.set("type","Internship");
        if(filter==="Full-time")params.set("type","Full-time");
        if(filter==="Remote")params.set("workMode","Remote");
        const [jobsResponse,summaryResponse,savedResponse]=await Promise.all([
          fetch(`/api/jobs${params.size?`?${params}`:""}`,{cache:"no-store"}),
          fetch("/api/dashboard/summary",{cache:"no-store"}),
          fetch("/api/saved",{cache:"no-store"})
        ]);
        if(!mounted)return;
        if(jobsResponse.ok){
          const result=await jobsResponse.json() as JobPayload;
          const currentJobs=(result.data??[]).map(toOpportunity);
          setOpportunities(current=>{const byId=new Map(currentJobs.map(job=>[job.id,job]));for(const job of current)if(saved.includes(job.id)&&!byId.has(job.id))byId.set(job.id,job);return [...byId.values()];});
          setFeeds(result.feeds??[]); setTotalJobs(result.total??result.data?.length??0); setNextCursor(result.nextCursor??null); setLastSync(result.refreshedAt??null); setJobsError(false);
        }else setJobsError(true);
        if(summaryResponse.ok){const result=await summaryResponse.json() as {data:Summary};setSummary(result.data);}
        if(savedResponse.ok){
          const result=await savedResponse.json() as SavedPayload;
          setSaved(result.data.map(item=>item.jobId));
          setOpportunities(current=>{
            const byId=new Map(current.map(job=>[job.id,job]));
            for(const item of result.data){
              if(!byId.has(item.jobId))byId.set(item.jobId,toOpportunity(item.job));
            }
            return [...byId.values()];
          });
        }
      }catch{if(mounted)setJobsError(true);}
      finally{if(mounted){setJobsLoading(false);firstLoad.current=false;}}
    }
    const searchTimer=window.setTimeout(()=>void refreshDashboard(),query||filter!=="All roles"?260:0);
    const timer=window.setInterval(()=>void refreshDashboard(),15*60*1000);
    return()=>{mounted=false;window.clearTimeout(searchTimer);window.clearInterval(timer);};
  },[query,filter]);

  const fitCount=(job:Opportunity)=>matchScore(job,profile);
  const jobs=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    return opportunities.filter(job=>{
      const typeMatches=filter==="All roles"||(filter==="Internships"&&job.type==="Internship")||(filter==="Full-time"&&job.type==="Full-time")||(filter==="Remote"&&/remote/i.test(job.workMode));
      const savedMatches=!showSaved||saved.includes(job.id);
      const queryMatches=!needle||`${job.company} ${job.title} ${job.location} ${job.tags.join(" ")} ${job.skills.join(" ")}`.toLowerCase().includes(needle);
      return typeMatches&&savedMatches&&queryMatches;
    }).sort((a,b)=>sortFit?(fitCount(b)-fitCount(a)||b.postedOrder-a.postedOrder):b.postedOrder-a.postedOrder);
  },[opportunities,filter,query,showSaved,saved,sortFit,profile]);
  const personalizedCount=opportunities.filter(job=>fitCount(job)>0).length;
  const hasPreferences=profile.preferredRoles.length>0||profile.preferredCities.length>0;

  function notify(message:string){setToast(message);window.setTimeout(()=>setToast(""),2800);}
  async function refreshSummary(){
    const response=await fetch("/api/dashboard/summary",{cache:"no-store"});
    if(response.ok){const result=await response.json() as {data:Summary};setSummary(result.data);}
  }
  async function toggleSaved(job:Opportunity){
    const alreadySaved=saved.includes(job.id);
    try{
      const response=await fetch("/api/saved",{method:alreadySaved?"DELETE":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jobId:job.id})});
      if(response.status===401){notify("Sign in to keep saved roles in your account");return;}
      if(!response.ok){notify("Could not update your shortlist. Try again.");return;}
      setSaved(current=>alreadySaved?current.filter(id=>id!==job.id):[...current,job.id]);
      notify(alreadySaved?"Removed from your shortlist":"Saved to your shortlist");
    }catch{notify("Could not reach your workspace. Try again.");}
  }
  async function trackApplication(job:Opportunity){
    try{
      const response=await fetch("/api/applications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jobId:job.id})});
      if(response.status===401){notify("Sign in to add this role to your pipeline");return;}
      if(!response.ok){notify("Could not track this role. Try again.");return;}
      setApplicationRefresh(value=>value+1);await refreshSummary();notify(`${job.company} added to your pipeline`);
    }catch{notify("Could not reach your workspace. Try again.");}
  }
  async function loadMore(){
    if(!nextCursor||loadingMore)return;
    setLoadingMore(true);
    try{
      const params=new URLSearchParams({limit:"40",cursor:nextCursor});
      if(query.trim())params.set("q",query.trim());
      if(filter==="Internships")params.set("type","Internship");
      if(filter==="Full-time")params.set("type","Full-time");
      if(filter==="Remote")params.set("workMode","Remote");
      const response=await fetch(`/api/jobs?${params}`,{cache:"no-store"});
      if(!response.ok){notify("Could not load more roles right now");return;}
      const result=await response.json() as JobPayload;
      setOpportunities(current=>{const byId=new Map(current.map(job=>[job.id,job]));for(const record of result.data)byId.set(record.id,toOpportunity(record));return [...byId.values()];});
      setNextCursor(result.nextCursor);
    }catch{notify("Could not reach the opportunity feed");}
    finally{setLoadingMore(false);}
  }
  function saveProfile(next:StudentPreferences){
    setSummary(current=>{const existing=current??emptySummary;return {...existing,user:{name:existing.user?.name??null,email:existing.user?.email??null,image:existing.user?.image??null,profile:next}};});
    setProfileOpen(false);notify("Your dashboard preferences are saved");
  }
  function focusPrep(){document.getElementById("prep")?.scrollIntoView({behavior:"smooth",block:"center"});document.getElementById("company-name")?.focus();}

  const displayName=summary?.user?.name?.trim().split(/\s+/)[0]??"there";
  const feedCount=feeds.length;
  const insight= !isAuthenticated
    ? {title:"Make this dashboard yours.",body:"Sign in to save roles, track applications, and build a private preparation plan.",action:"Sign in",run:()=>{window.location.href="/login"}}
    : summary?.followUps
      ? {title:`${summary.followUps} follow-up${summary.followUps===1?"":"s"} need your attention.`,body:"Keep your application momentum going with a quick, thoughtful check-in.",action:"Review your pipeline",run:()=>document.getElementById("pipeline")?.scrollIntoView({behavior:"smooth"})}
      : hasPreferences&&personalizedCount
        ? {title:`${personalizedCount} role${personalizedCount===1?"":"s"} line up with your interests.`,body:`Ranked using your preferred roles${profile.preferredCities.length?" and locations":""}. Update your preferences whenever your search changes.`,action:"See your matches",run:()=>{setShowSaved(false);setSortFit(true);document.getElementById("opportunities")?.scrollIntoView({behavior:"smooth"})}}
        : summary&&summary.totalTasks>summary.completedTasks
          ? {title:`${summary.totalTasks-summary.completedTasks} prep task${summary.totalTasks-summary.completedTasks===1?"":"s"} left to work through.`,body:"A little progress on your company sheets can make the next application feel easier.",action:"Continue preparing",run:()=>document.getElementById("prep")?.scrollIntoView({behavior:"smooth"})}
          : {title:"Add a few preferences to get started.",body:"Choose roles and locations you care about, and we’ll bring the most relevant openings closer to the top.",action:"Set preferences",run:()=>isAuthenticated?setProfileOpen(true):window.location.assign("/login")};

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><img src="/brand-mark.svg" alt=""/><div className="brand-copy"><div className="brand-name">campussignal</div><div className="brand-caption">YOUR NEXT MOVE, CLEARER</div></div></div>
      <div className="nav-label">Workspace</div>
      <a className="nav-item active" href="#top"><LayoutDashboard size={15}/><span>Overview</span></a>
      <a className="nav-item" href="#opportunities" onClick={()=>setShowSaved(false)}><Compass size={15}/><span>Opportunities</span><span className="nav-count">{totalJobs}</span></a>
      <a className={`nav-item ${showSaved?"active":""}`} href="#opportunities" onClick={()=>setShowSaved(true)}><Bookmark size={15}/><span>Saved roles</span><span className="nav-count">{saved.length}</span></a>
      <a className="nav-item" href="#pipeline"><BriefcaseBusiness size={15}/><span>Applications</span><span className="nav-count">{summary?.tracked??"—"}</span></a>
      <a className="nav-item" href="#prep"><FileText size={15}/><span>Prep sheets</span><span className="nav-count">{summary?.companies??"—"}</span></a>
      <div className="nav-label" style={{marginTop:23}}>Your journey</div>
      <a className="nav-item" href="#prep"><Target size={15}/><span>Skill roadmap</span></a>
      <a className="nav-item" href="#opportunities" onClick={()=>setProfileOpen(isAuthenticated)}><Building2 size={15}/><span>Companies & interests</span></a>
      <div className="sidebar-bottom">
        <button className="nav-item nav-button" onClick={()=>notify("Feedback: hello@campussignal.app")}><CircleHelp size={15}/><span>Help & feedback</span></button>
        <button className="nav-item nav-button" onClick={()=>isAuthenticated?setProfileOpen(true):window.location.assign("/login")}><Settings2 size={15}/><span>Profile & preferences</span></button>
        <div className="profile-card"><div className="avatar">{summary?.user?.name?.[0]?.toUpperCase()??"•"}</div><div className="profile-info"><div className="profile-name">{summary?.user?.name??(isAuthenticated?"Your account":"CampusSignal")}</div><div className="profile-sub">{profile.degree??(profile.university??(isAuthenticated?"Set your student details":"Placement workspace"))}{profile.graduationYear?` · ${profile.graduationYear}`:""}</div></div>{isAuthenticated?<ChevronDown size={13} color="#8f9991"/>:null}</div>
      </div>
    </aside>

    <main className="main" id="top">
      <div className="topbar"><div className="crumb">Workspace <span style={{padding:"0 8px",color:"#c0c7c1"}}>/</span> <b>Overview</b></div><div className="top-actions"><span className="date-pill"><CalendarDays size={11} style={{verticalAlign:"-2px",marginRight:6}}/>{today||"Your workspace"}</span>{isAuthenticated?<><button className="top-link" onClick={()=>setProfileOpen(true)}>Your preferences</button><form action={signOutAction}><button className="top-link" type="submit">Sign out</button></form></>:<a className="top-link" href="/login">Sign in</a>}<button className="icon-btn" aria-label="Feed sync status" title={lastSync?`Last synced ${new Date(lastSync).toLocaleString()}`:"No feed sync yet"} onClick={()=>notify(lastSync?`Last feed sync ${new Date(lastSync).toLocaleString()}`:"No public hiring feeds have synced yet")}><Bell size={14}/></button></div></div>
      <section className="hero"><div><div className="eyebrow"><span className="live-dot"/> YOUR CAREER, IN MOTION</div><h1>{isAuthenticated?<>A clearer path to<br/>your next opportunity.</>:<>Your next move,<br/>in one clear place.</>}</h1><p>{isAuthenticated?`${profile.name?`Welcome back, ${displayName}.`:"Welcome to your workspace."} ${profile.degree?`${profile.degree}${profile.graduationYear?` · Class of ${profile.graduationYear}`:""}.`:"Tell us what you’re looking for and we’ll tailor your dashboard."}`:"Explore current openings, keep your applications moving, and prepare with purpose."}</p></div><div className="hero-actions"><button className="button-light" onClick={()=>{setShowSaved(false);document.getElementById("search-jobs")?.focus()}}><Search size={13}/> Explore roles</button><button className="button-primary" onClick={()=>isAuthenticated?focusPrep():window.location.assign("/login")}><Target size={14}/> Build your prep plan</button></div></section>

      <section className="metric-grid" aria-label="Placement dashboard summary">
        <Metric label="New opportunities" value={summary?.newOpportunities??"—"} note={summary?.user?.profile?.preferredRoles.length||summary?.user?.profile?.preferredCities.length?"matches for your interests this week":summary?"added across feeds in the last 7 days":"Sign in to see your weekly count"} icon={<ArrowDownRight size={14}/>}/>
        <Metric label="Applications in motion" value={summary?.tracked??"—"} note={summary?`${summary.followUps} follow-ups due`:"Your private application pipeline"} icon={<BriefcaseBusiness size={14}/>}/>
        <Metric label="Companies on your list" value={summary?.companies??"—"} note="Your saved preparation sheets" icon={<Building2 size={14}/>}/>
        <Metric label="Prep momentum" value={summary&&summary.totalTasks?`${Math.round(summary.completedTasks/summary.totalTasks*100)}%`:"—"} note={summary?.totalTasks?`${summary.completedTasks} of ${summary.totalTasks} tasks complete`:"Progress updates as you prepare"} icon={<Target size={14}/>}/>
      </section>

      <div className="content-grid">
        <section className="section-card" id="opportunities">
          <div className="section-head"><div><div className="section-title">{showSaved?"Your saved roles":"Open opportunities"}</div><div className="section-sub">{showSaved?"The roles you’ve chosen to keep close.":"Current listings from your connected employer boards."}</div></div><span className="result-count">{showSaved?jobs.length:totalJobs} {showSaved?"saved":"open"}</span></div>
          <div className="filters"><label className="search-box"><Search size={13}/><input id="search-jobs" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search role, company, skill, or place…"/></label>{(["All roles","Internships","Full-time","Remote"] as FilterKey[]).map(option=><button key={option} className={`filter-btn ${filter===option?"selected":""}`} onClick={()=>setFilter(option)}>{option}</button>)}<button className="filter-btn" onClick={()=>setSortFit(!sortFit)} title="Change role ranking"><Filter size={11}/><span>{sortFit&&hasPreferences?"Best fit":"Recent"}</span></button></div>
          <div className="job-list">{jobsLoading?<div className="empty-state"><span className="loading-orbit"/>Gathering current opportunities…</div>:jobs.length?jobs.map(job=><JobRow key={job.id} job={job} saved={saved.includes(job.id)} match={matchScore(job,profile)} onSave={()=>void toggleSaved(job)} onOpen={()=>setSelected(job)}/>):<div className="empty-state"><span className="empty-mark"><Compass size={17}/></span><strong>{jobsError?"The opportunity feed is unavailable right now.":showSaved?"Your saved roles will appear here.":query||filter!=="All roles"?"No roles match those filters.":feedCount?"No active openings from these boards yet.":"No employer boards are connected yet."}</strong><span>{jobsError?"Try again in a moment. Your saved roles and account data remain intact.":showSaved?"Save a role from its details to keep it on your shortlist.":query||filter!=="All roles"?"Clear your search or try another filter to see more listings.":feedCount?"The feeds are connected and will appear here as employers list new roles.":"Once Greenhouse or Lever boards are configured, live openings will show up here. There are no sample listings mixed into your results."}</span>{!isAuthenticated&&<a href="/login" className="tiny-link">Sign in to personalize your search <ArrowRight size={11}/></a>}</div>}</div>
          {!jobsLoading&&nextCursor&&!showSaved&&<div className="load-more-wrap"><button className="button-light" disabled={loadingMore} onClick={()=>void loadMore()}>{loadingMore?<span className="loading-orbit small"/>:"Load more opportunities"}</button><span>{jobs.length} of {totalJobs}</span></div>}
          <div className="feed-footer"><span>{feedCount?`${feedCount} connected board${feedCount===1?"":"s"} · ${lastSync?`last synced ${relativeTime(lastSync)}`:"waiting for first sync"}:"Only active employer listings are shown here."}</span><span>{jobs.length?`${jobs.length} loaded${totalJobs>jobs.length?` of ${totalJobs}`:""}`:""}</span></div>
        </section>

        <aside className="panel-stack">
          <PrepWorkspace onNotify={notify} onChanged={refreshSummary}/>
          <section className="section-card insight-card"><div className="insight-eyebrow"><Sparkles size={10} style={{verticalAlign:"-2px",marginRight:5}}/> YOUR NEXT STEP</div><h3>{insight.title}</h3><p>{insight.body}</p><button onClick={insight.run}>{insight.action} <ArrowRight size={11} style={{verticalAlign:"-2px",marginLeft:5}}/></button></section>
          <ApplicationsPanel refreshKey={applicationRefresh} onChanged={refreshSummary} onNotify={notify}/>
        </aside>
      </div>
      {feedCount>0&&<div className="trust-note">Listings are refreshed from public employer boards. Confirm role details and deadlines on the company’s application page.</div>}
    </main>

    {selected&&<JobDetail job={selected} saved={saved.includes(selected.id)} profile={profile} onSave={()=>void toggleSaved(selected)} onTrack={()=>void trackApplication(selected)} onClose={()=>setSelected(null)} onNotify={notify}/>}
    {profileOpen&&<ProfileDialog profile={profile} onClose={()=>setProfileOpen(false)} onSaved={saveProfile}/>}
    {toast&&<div className="toast" role="status"><Check size={12} style={{verticalAlign:"-2px",marginRight:7}}/>{toast}</div>}
  </div>;
}

function Metric({label,value,note,icon}:{label:string;value:string|number;note:string;icon:React.ReactNode}){
  return <div className="metric"><div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div><div className="metric-number">{value}</div><div className="metric-foot">{note}</div></div>;
}

function JobRow({job,saved,match,onSave,onOpen}:{job:Opportunity;saved:boolean;match:number;onSave:()=>void;onOpen:()=>void}){
  return <article className="job-row" onClick={onOpen} onKeyDown={event=>{if(event.key==="Enter")onOpen();if(event.key===" "){event.preventDefault();onOpen();}}} tabIndex={0} role="button" aria-label={`View ${job.title} at ${job.company}`}>
    <div className="company-logo">{job.mark}</div><div><div className="job-title">{job.title}</div><div className="company-line"><span>{job.company}</span><i/><span><MapPin size={9} style={{verticalAlign:"-1px",marginRight:2}}/>{job.location}</span></div><div className="tag-row"><span className="tag green">{job.type}</span>{job.tags.slice(0,2).map(tag=><span className="tag" key={tag}>{tag}</span>)}{job.workMode&&job.workMode!=="Not specified"&&<span className="tag">{job.workMode}</span>}{match>0&&<span className="tag fit-tag">{match} interest match{match===1?"":"es"}</span>}</div></div><div className="job-side"><div className="posted"><Clock3 size={9} style={{verticalAlign:"-1px",marginRight:3}}/>{job.posted}</div><button className={`save-btn ${saved?"saved":""}`} aria-label={saved?"Remove saved role":"Save role"} title={saved?"Saved":"Save role"} onClick={event=>{event.stopPropagation();onSave()}}><Bookmark size={14} fill={saved?"currentColor":"none"}/></button><div className="source-note">via {job.source}</div></div>
  </article>;
}

function JobDetail({job,saved,profile,onSave,onTrack,onClose,onNotify}:{job:Opportunity;saved:boolean;profile:Profile;onSave:()=>void;onTrack:()=>void;onClose:()=>void;onNotify:(message:string)=>void}){
  const [contactEmail,setContactEmail]=useState("");
  const graduation=profile.degree?`${profile.degree}${profile.graduationYear?` student graduating in ${profile.graduationYear}`:" student"}`:"student exploring this role";
  const subject=encodeURIComponent(`Question about ${job.title} at ${job.company}`);
  const body=encodeURIComponent(`Hello Hiring Team,\n\nI’m a ${graduation} and I’m interested in the ${job.title} opportunity at ${job.company}.\n\nI’d love to learn more about the role and how my experience could contribute. Would you be open to a brief conversation?\n\nThank you,\n${profile.name??"Your name"}`);
  const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim());
  const mailto=validEmail?`mailto:${contactEmail.trim()}?subject=${subject}&body=${body}`:undefined;
  useEffect(()=>{function close(event:KeyboardEvent){if(event.key==="Escape")onClose();}window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[onClose]);
  return <div className="detail-overlay" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}><section className="detail-panel" role="dialog" aria-modal="true" aria-label={`${job.title} details`}><button className="detail-close" onClick={onClose} aria-label="Close details"><X size={15}/></button><div className="detail-brand"><div className="company-logo">{job.mark}</div><div><h2>{job.title}</h2><p>{job.company} · {job.location}</p></div></div><div className="tag-row" style={{marginBottom:18}}><span className="tag green">{job.type}</span>{job.workMode&&<span className="tag">{job.workMode}</span>}<span className="tag">{job.posted}</span></div><div className="detail-section"><h3>Role overview</h3><p>{job.summary||"Open the employer listing for the complete role description."}</p></div><div className="detail-section"><h3>Skills found in the description</h3>{job.skills.length?<div className="tag-row">{job.skills.map(skill=><span className="tag green" key={skill}>{skill}</span>)}</div>:<p>No specific skills were detected automatically. Review the original posting for requirements.</p>}</div><div className="detail-section"><h3>Requirements found in the description</h3>{job.eligibility.length?job.eligibility.map(item=><p key={item} style={{margin:"0 0 9px"}}>• &nbsp;{item}</p>):<p>Check the employer’s post for degree, graduation date, location, and work-authorization requirements.</p>}</div><div className="detail-section"><h3>A practical way to prepare</h3><p>Connect one project to the role’s skills, prepare a concise story about the impact you made, then review the company’s product and bring thoughtful questions.</p><button className="tiny-link" style={{border:0,background:"none",padding:"12px 0 0",cursor:"pointer"}} onClick={()=>{onClose();document.getElementById("company-name")?.focus();document.getElementById("prep")?.scrollIntoView({behavior:"smooth"});onNotify(`Create a ${job.company} prep sheet below`)}}>Add a company prep sheet <ArrowRight size={10}/></button></div><div className="detail-section"><h3>Employer source & contact</h3><p>Listing from {job.source}. Verify the role and contact details on the employer’s official site before applying or emailing.</p><div className="detail-actions"><a className="button-primary" href={job.sourceUrl} target="_blank" rel="noreferrer">View employer posting <ArrowRight size={12}/></a><a className="button-light" href={mailto??"#hr-email"} onClick={event=>{if(!mailto){event.preventDefault();document.getElementById("hr-email")?.focus();onNotify("Enter the verified HR email from the official posting")}}}><Mail size={12}/> Draft HR email</a></div><label style={{display:"block",fontSize:9,color:"#758079",marginTop:14}}>HR email from the official posting<input id="hr-email" type="email" value={contactEmail} onChange={event=>setContactEmail(event.target.value)} placeholder="name@company.com" style={{display:"block",width:"100%",marginTop:6,padding:"10px 11px",border:"1px solid #e8ebe6",borderRadius:6,fontSize:11,outlineColor:"#75a987"}}/></label><div className="detail-actions"><button className="button-light" onClick={onTrack}><BriefcaseBusiness size={12}/> Track application</button><button className="button-light" onClick={onSave}><Bookmark size={12} fill={saved?"currentColor":"none"}/>{saved?"Saved":"Save role"}</button></div></div></section></div>;
}

function matchScore(job:Opportunity,profile:Profile){
  const title=`${job.title} ${job.skills.join(" ")} ${job.tags.join(" ")}`.toLowerCase();
  const location=`${job.location} ${job.workMode}`.toLowerCase();
  const roleMatches=profile.preferredRoles.filter(role=>role.length>1&&title.includes(role.toLowerCase())).length;
  const cityMatches=profile.preferredCities.filter(city=>city.length>1&&location.includes(city.toLowerCase())).length;
  return roleMatches+cityMatches;
}
function relativeTime(value:string){
  const hours=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/3_600_000));
  if(hours<1)return "just now";
  if(hours<24)return `${hours}h ago`;
  const days=Math.floor(hours/24);return `${days}d ago`;
}
