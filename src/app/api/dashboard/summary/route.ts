import { NextResponse } from "next/server";
import { auth } from "../../../../../auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const userId = session.user.id;
  const [newOpportunities, applications, prepSheets, followUps] = await Promise.all([
    prisma.job.count({ where: { active: true, firstSeenAt: { gte: new Date(Date.now() - 7 * 86_400_000) } } }),
    prisma.application.groupBy({ by: ["status"], where: { userId }, _count: { _all: true } }),
    prisma.prepSheet.findMany({ where: { userId }, select: { id: true } }),
    prisma.application.count({ where: { userId, followUpAt: { lte: new Date() }, status: { notIn: ["OFFER","REJECTED","WITHDRAWN"] } } })
  ]);
  const taskCounts = await prisma.prepTask.groupBy({ by: ["completed"], where: { prepSheetId: { in: prepSheets.map(sheet => sheet.id) } }, _count: { _all: true } });
  const applicationCounts = Object.fromEntries(applications.map(item => [item.status, item._count._all]));
  const taskCountsByState = Object.fromEntries(taskCounts.map(item => [String(item.completed), item._count._all]));
  const tracked = Object.values(applicationCounts).reduce((sum, count) => sum + Number(count), 0);
  const completedTasks = taskCountsByState.true ?? 0;
  const totalTasks = completedTasks + (taskCountsByState.false ?? 0);
  return NextResponse.json({ data: { newOpportunities, tracked, applied: applicationCounts.APPLIED ?? 0, inReview: (applicationCounts.ASSESSMENT ?? 0) + (applicationCounts.INTERVIEW ?? 0), interviews: applicationCounts.INTERVIEW ?? 0, companies: prepSheets.length, completedTasks, totalTasks, followUps } }, { headers: { "Cache-Control": "private, no-store" } });
}
