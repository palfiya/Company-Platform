import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "../../../../auth";
import { prisma } from "@/lib/prisma";
import { summarizeJobDescription } from "@/lib/jd-analysis";

const input = z.object({ jobId: z.string().min(1).max(100) });

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const saved = await prisma.savedJob.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" }, include: { job: { include: { feedSource: { select: { provider: true } } } } } });
  const data=saved.map(({job,...item})=>{const {description,...details}=job;return {...item,job:{...details,summary:summarizeJobDescription(description)}};});
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const job = await prisma.job.findUnique({ where: { id: parsed.data.jobId }, select: { id: true, active: true } });
  if (!job?.active) return NextResponse.json({ error: "Opportunity unavailable" }, { status: 404 });
  const saved = await prisma.savedJob.upsert({ where: { userId_jobId: { userId: session.user.id, jobId: job.id } }, create: { userId: session.user.id, jobId: job.id }, update: {} });
  return NextResponse.json({ data: saved }, { status: 201 });
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  await prisma.savedJob.deleteMany({ where: { userId: session.user.id, jobId: parsed.data.jobId } });
  return NextResponse.json({ ok: true });
}
