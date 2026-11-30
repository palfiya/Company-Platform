import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "../../../../auth";
import { prisma } from "@/lib/prisma";

const createInput = z.object({ company: z.string().trim().min(1).max(100), roleTitle: z.string().trim().max(160).optional() });
const taskInput = z.object({ sheetId: z.string().min(1), title: z.string().trim().min(1).max(200), category: z.enum(["RESEARCH","SKILLS","INTERVIEW","APPLICATION","NETWORKING"]) });
const updateTaskInput = z.object({ taskId: z.string().min(1), completed: z.boolean() });

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const sheets = await prisma.prepSheet.findMany({ where: { userId: session.user.id }, include: { tasks: { orderBy: { sortOrder: "asc" } } }, orderBy: { updatedAt: "desc" } });
  return NextResponse.json({ data: sheets });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = createInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const roleTitle = parsed.data.roleTitle ?? "";
  const sheet = await prisma.prepSheet.upsert({ where: { userId_company_roleTitle: { userId: session.user.id, company: parsed.data.company, roleTitle } }, create: { userId: session.user.id, company: parsed.data.company, roleTitle }, update: {} });
  return NextResponse.json({ data: sheet }, { status: 201 });
}

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = taskInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const sheet = await prisma.prepSheet.findFirst({ where: { id: parsed.data.sheetId, userId: session.user.id }, select: { id: true, _count: { select: { tasks: true } } } });
  if (!sheet) return NextResponse.json({ error: "Prep sheet not found" }, { status: 404 });
  const task = await prisma.prepTask.create({ data: { prepSheetId: sheet.id, title: parsed.data.title, category: parsed.data.category, sortOrder: sheet._count.tasks } });
  return NextResponse.json({ data: task }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = updateTaskInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const result = await prisma.prepTask.updateMany({ where: { id: parsed.data.taskId, prepSheet: { is: { userId: session.user.id } } }, data: { completed: parsed.data.completed } });
  if (!result.count) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
