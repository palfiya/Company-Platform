import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "../../../../auth";
import { prisma } from "@/lib/prisma";

const profileInput = z.object({
  university: z.string().trim().max(160).nullable(),
  degree: z.string().trim().max(120).nullable(),
  graduationYear: z.number().int().min(2020).max(2045).nullable(),
  preferredRoles: z.array(z.string().trim().min(1).max(80)).max(8),
  preferredCities: z.array(z.string().trim().min(1).max(80)).max(8)
});

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = profileInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check your profile details and try again" }, { status: 400 });
  const data = {
    university: parsed.data.university || null,
    degree: parsed.data.degree || null,
    graduationYear: parsed.data.graduationYear,
    preferredRoles: [...new Set(parsed.data.preferredRoles.map(value => value.trim()).filter(Boolean))],
    preferredCities: [...new Set(parsed.data.preferredCities.map(value => value.trim()).filter(Boolean))]
  };
  const profile = await prisma.studentProfile.upsert({ where: { userId: session.user.id }, create: { userId: session.user.id, ...data }, update: data });
  return NextResponse.json({ data: profile });
}
