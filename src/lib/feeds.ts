import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { analyzeJobDescription } from "@/lib/jd-analysis";

const GreenhouseResponse = z.object({ jobs: z.array(z.object({ id: z.number(), title: z.string(), location: z.object({ name: z.string() }).nullable().optional(), absolute_url: z.string().url(), updated_at: z.string().optional(), content: z.string().optional() })) });
const LeverResponse = z.array(z.object({ id: z.string(), text: z.string(), hostedUrl: z.string().url(), categories: z.object({ location: z.string().optional(), commitment: z.string().optional() }).optional(), createdAt: z.number().optional(), descriptionPlain: z.string().optional(), description: z.string().optional(), additional: z.string().optional() }));

export async function refreshPublicFeeds() {
  const greenhouseTokens = (process.env.GREENHOUSE_BOARD_TOKENS ?? "").split(",").map(v => v.trim()).filter(v => /^[a-z0-9-]{1,80}$/i.test(v)).slice(0,20);
  const leverSites = (process.env.LEVER_SITES ?? "").split(",").map(v => v.trim()).filter(v => /^[a-z0-9-]{1,80}$/i.test(v)).slice(0,20);
  const configured = [...greenhouseTokens.map(boardToken => ({ provider: "GREENHOUSE", boardToken })), ...leverSites.map(boardToken => ({ provider: "LEVER", boardToken }))];
  const results = await Promise.all(configured.map(async source => {
    const sourceRecord = await prisma.feedSource.upsert({ where: { provider_boardToken: source }, create: { ...source, company: companyFromBoard(source.boardToken) }, update: {} });
    try {
      const response = source.provider === "GREENHOUSE"
        ? await fetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(source.boardToken)}/jobs?content=true`, { signal: AbortSignal.timeout(12_000), headers: { Accept: "application/json" }, cache: "no-store" })
        : await fetch(`https://api.lever.co/v0/postings/${encodeURIComponent(source.boardToken)}?mode=json`, { signal: AbortSignal.timeout(12_000), headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(`Feed responded ${response.status}`);
      const json: unknown = await response.json();
      const records = source.provider === "GREENHOUSE" ? normalizeGreenhouse(GreenhouseResponse.parse(json)) : normalizeLever(LeverResponse.parse(json));
      const seenIds = records.map(job => job.externalId);
      for (const job of records) {
        const extracted = analyzeJobDescription(job.description);
        const normalized = { ...job, company: sourceRecord.company ?? companyFromBoard(source.boardToken) };
        await prisma.job.upsert({ where: { feedSourceId_externalId: { feedSourceId: sourceRecord.id, externalId: job.externalId } }, create: { ...normalized, feedSourceId: sourceRecord.id, skills: extracted.skills, qualifications: extracted.qualifications.map(q => q.text) }, update: { ...normalized, skills: extracted.skills, qualifications: extracted.qualifications.map(q => q.text), lastSeenAt: new Date(), active: true } });
      }
      await prisma.job.updateMany({ where: { feedSourceId: sourceRecord.id, active: true, ...(seenIds.length ? { externalId: { notIn: seenIds } } : {}) }, data: { active: false } });
      await prisma.feedSource.update({ where: { id: sourceRecord.id }, data: { lastChecked: new Date(), lastError: null } });
      return { provider: source.provider, board: source.boardToken, count: records.length, ok: true as const };
    } catch (error) {
      await prisma.feedSource.update({ where: { id: sourceRecord.id }, data: { lastChecked: new Date(), lastError: error instanceof Error ? error.message.slice(0, 300) : "Unknown feed error" } });
      return { provider: source.provider, board: source.boardToken, count: 0, ok: false as const };
    }
  }));
  return { configured: configured.length, results };
}

function normalizeGreenhouse(payload: z.infer<typeof GreenhouseResponse>) {
  return payload.jobs.map(job => ({ externalId: String(job.id), company: "", title: job.title, location: job.location?.name ?? null, workplaceType: null, employmentType: null, description: job.content ?? "", sourceUrl: job.absolute_url, postedAt: job.updated_at ? new Date(job.updated_at) : null }));
}
function normalizeLever(payload: z.infer<typeof LeverResponse>) {
  return payload.map(job => ({ externalId: job.id, company: "", title: job.text, location: job.categories?.location ?? null, workplaceType: null, employmentType: job.categories?.commitment ?? null, description: [job.descriptionPlain,job.description,job.additional].filter(Boolean).join(" "), sourceUrl: job.hostedUrl, postedAt: job.createdAt ? new Date(job.createdAt) : null }));
}
function companyFromBoard(board: string) { return board.replace(/[-_]+/g," ").replace(/\b\w/g, letter => letter.toUpperCase()); }
