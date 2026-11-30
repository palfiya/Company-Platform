import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "../../../../auth";
import { prisma } from "@/lib/prisma";

const createInput = z.object({ jobId: z.string().min(1).max(100) });
const updateInput = z.object({ id: z.string().min(1), status: z.enum(["SAVED","APPLIED","ASSESSMENT","INTERVIEW","OFFER","REJECTED","WITHDRAWN"]).optional(), notes: z.string().max(5000).optional(), followUpAt: z.string().datetime().nullable().optional() });

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const applications = await prisma.application.findMany({ where: { userId: session.user.id }, orderBy: { updatedAt: "desc" }, include: { job: { select: { id: true, company: true, title: true, location: true, sourceUrl: true } } } });
  return NextResponse.json({ data: applications });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = createInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const job = await prisma.job.findFirst({ where: { id: parsed.data.jobId, active: true }, select: { id: true } });
  if (!job) return NextResponse.json({ error: "Opportunity unavailable" }, { status: 404 });
  const application = await prisma.application.upsert({ where: { userId_jobId: { userId: session.user.id, jobId: job.id } }, create: { userId: session.user.id, jobId: job.id }, update: {} });
  return NextResponse.json({ data: application }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = updateInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { id, followUpAt, ...fields } = parsed.data;
  const result = await prisma.application.updateMany({ where: { id, userId: session.user.id }, data: { ...fields, ...(followUpAt !== undefined ? { followUpAt: followUpAt ? new Date(followUpAt) : null } : {}), ...(fields.status === "APPLIED" ? { appliedAt: new Date() } : {}) } });
  if (!result.count) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
