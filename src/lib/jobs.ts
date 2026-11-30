export type Opportunity = {
  id: string;
  company: string;
  mark: string;
  title: string;
  location: string;
  type: "Internship" | "Full-time";
  workMode: string;
  posted: string;
  postedOrder: number;
  tags: string[];
  source: "Greenhouse" | "Lever";
  sourceUrl: string;
  summary: string;
  skills: string[];
  eligibility: string[];
};

export type JobRecord = {
  id: string;
  company: string;
  title: string;
  location: string | null;
  workplaceType: string | null;
  employmentType: string | null;
  description?: string;
  summary?: string;
  sourceUrl: string;
  postedAt: string | Date | null;
  firstSeenAt: string | Date;
  skills: string[];
  qualifications: string[];
  feedSource: { provider: string };
};

export function toOpportunity(job: JobRecord): Opportunity {
  const postedValue=job.postedAt??job.firstSeenAt;
  const postedDate=postedValue instanceof Date?postedValue:new Date(postedValue);
  const ageHours=Math.max(0,Math.floor((Date.now()-postedDate.getTime())/3_600_000));
  const posted=ageHours<1?"Just now":ageHours<24?`${ageHours}h ago`:`${Math.floor(ageHours/24)}d ago`;
  const description=job.description??"";
  const inferredMode=job.workplaceType??( /remote/i.test(`${job.location??""} ${description.slice(0,900)}`)?"Remote":/hybrid/i.test(description.slice(0,900))?"Hybrid":"Not specified");
  return {
    id:job.id,
    company:job.company,
    mark:job.company.trim().slice(0,1).toUpperCase()||"?",
    title:job.title,
    location:job.location??"Location not specified",
    type:/intern/i.test(`${job.employmentType??""} ${job.title}`)?"Internship":"Full-time",
    workMode:inferredMode,
    posted,
    postedOrder:postedDate.getTime()||0,
    tags:job.skills.slice(0,3),
    source:job.feedSource.provider==="GREENHOUSE"?"Greenhouse":"Lever",
    sourceUrl:job.sourceUrl,
    summary:job.summary??description.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,360),
    skills:job.skills,
    eligibility:job.qualifications.slice(0,5)
  };
}
