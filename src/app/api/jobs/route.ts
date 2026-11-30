import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim().slice(0, 100);
  const kind = url.searchParams.get("type")?.trim();
  const jobs = await prisma.job.findMany({
    where: { active: true, ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { company: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }] } : {}), ...(kind ? { employmentType: kind } : {}) },
    orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }], take: 50,
    select: { id: true, company: true, title: true, location: true, workplaceType: true, employmentType: true, sourceUrl: true, postedAt: true, lastSeenAt: true, skills: true, qualifications: true, feedSource: { select: { provider: true } } }
  });
  return NextResponse.json({ data: jobs, refreshedAt: new Date().toISOString() }, { headers: { "Cache-Control": "private, no-store" } });
}
