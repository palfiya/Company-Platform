import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { summarizeJobDescription } from "@/lib/jd-analysis";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim().slice(0, 100);
  const kind = url.searchParams.get("type")?.trim();
  const workMode = url.searchParams.get("workMode")?.trim();
  const requestedSize=Number(url.searchParams.get("limit")??"40");
  const take=Number.isInteger(requestedSize)?Math.max(1,Math.min(requestedSize,100)):40;
  const cursor=url.searchParams.get("cursor")?.slice(0,100);
  const filters: Prisma.JobWhereInput[] = [{ active: true }];
  if (q) filters.push({ OR: [{ title: { contains: q, mode: "insensitive" } }, { company: { contains: q, mode: "insensitive" } }, { location: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }] });
  const internship: Prisma.JobWhereInput = { OR: [{ title: { contains: "intern", mode: "insensitive" } }, { employmentType: { contains: "intern", mode: "insensitive" } }] };
  if (kind === "Internship") filters.push(internship);
  if (kind === "Full-time") filters.push({ NOT: internship });
  if (workMode === "Remote") filters.push({ OR: [{ workplaceType: { contains: "remote", mode: "insensitive" } }, { location: { contains: "remote", mode: "insensitive" } }, { description: { contains: "remote", mode: "insensitive" } }] });
  const where: Prisma.JobWhereInput = { AND: filters };
  const [records, total, feeds] = await Promise.all([prisma.job.findMany({
    where,
    orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }, { id: "asc" }], take: take+1,
    ...(cursor?{cursor:{id:cursor},skip:1}:{}),
    select: { id: true, company: true, title: true, location: true, workplaceType: true, employmentType: true, description: true, sourceUrl: true, postedAt: true, lastSeenAt: true, firstSeenAt: true, skills: true, qualifications: true, feedSource: { select: { provider: true } } }
  }), prisma.job.count({ where }), prisma.feedSource.findMany({ where: { active: true }, select: { provider: true, company: true, lastChecked: true } })]);
  const hasMore=records.length>take;
  const jobs=records.slice(0,take);
  const latestCheck = feeds.reduce<Date | null>((latest, feed) => feed.lastChecked && (!latest || feed.lastChecked > latest) ? feed.lastChecked : latest, null);
  return NextResponse.json({ data: jobs.map(({ description, ...job }) => ({ ...job, workplaceType: job.workplaceType ?? inferWorkplace(job.location,description), summary: summarizeJobDescription(description) })), total, nextCursor:hasMore?jobs[jobs.length-1]?.id??null:null, feeds, refreshedAt: latestCheck?.toISOString() ?? null }, { headers: { "Cache-Control": "private, no-store" } });
}

function inferWorkplace(location:string|null,description:string){
  const evidence=`${location??""} ${description.slice(0,1800)}`;
  if(/\bremote\b/i.test(evidence))return "Remote";
  if(/\bhybrid\b/i.test(evidence))return "Hybrid";
  if(/\bon[- ]site\b|in[- ]office/i.test(evidence))return "On-site";
  return null;
}
