import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { analyzeJobDescription } from "@/lib/jd-analysis";

const TextField = z.string().max(200_000);
const ShortField = z.string().max(500);
const GreenhouseResponse = z.object({ jobs: z.array(z.object({ id: z.number(), title: ShortField, location: z.object({ name: ShortField }).nullable().optional(), absolute_url: z.string().url(), updated_at: z.string().optional(), content: TextField.optional() })) });
const LeverResponse = z.array(z.object({ id: z.string().max(200), text: ShortField, hostedUrl: z.string().url(), workplaceType: ShortField.optional(), categories: z.object({ location: ShortField.optional(), commitment: ShortField.optional() }).optional(), createdAt: z.number().optional(), descriptionPlain: TextField.optional(), description: TextField.optional(), additional: TextField.optional() }));
const AshbyResponse = z.object({ jobs: z.array(z.object({ id: z.string().max(200), title: ShortField, location: ShortField.optional(), department: ShortField.optional(), employmentType: ShortField.optional(), workplaceType: ShortField.optional(), isRemote: z.boolean().optional(), jobUrl: z.string().url(), applyUrl: z.string().url().optional(), descriptionHtml: TextField.optional(), descriptionPlain: TextField.optional(), publishedAt: z.string().optional(), isListed: z.boolean().optional() })) });
const SmartList = z.object({ totalFound: z.number().optional(), content: z.array(z.object({ id: z.string(), name: z.string(), company: z.object({ identifier: z.string().optional(), name: z.string().optional() }).optional(), releasedDate: z.string().optional(), location: z.object({ city: z.string().optional(), region: z.string().optional(), country: z.string().optional(), remote: z.boolean().optional() }).optional() })) });
const SmartDetail = z.object({ id: z.string().max(200), name: ShortField, company: z.object({ name: ShortField.optional() }).optional(), applyUrl: z.string().url().optional(), releasedDate: z.string().optional(), location: z.object({ city: ShortField.optional(), region: ShortField.optional(), country: ShortField.optional(), remote: z.boolean().optional() }).optional(), typeOfEmployment: z.object({ label: ShortField.optional() }).optional(), jobAd: z.object({ sections: z.record(z.string().max(200), z.object({ title: ShortField.optional(), text: TextField.optional() }).passthrough()).optional() }).optional() });

const MAX_SOURCES_PER_PROVIDER = 6;
const MAX_JOBS_PER_SOURCE = 100;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8_000;
const SOURCE_CONCURRENCY = 4;

type JobRecord = { externalId: string; company: string; title: string; location: string | null; workplaceType: string | null; employmentType: string | null; description: string; sourceUrl: string; postedAt: Date | null };

export async function refreshPublicFeeds() {
  const configured = [
    ...parseBoards("GREENHOUSE_BOARD_TOKENS").map(boardToken => ({ provider: "GREENHOUSE", boardToken })),
    ...parseBoards("LEVER_SITES").map(boardToken => ({ provider: "LEVER", boardToken })),
    ...parseBoards("ASHBY_BOARD_NAMES").map(boardToken => ({ provider: "ASHBY", boardToken })),
    ...parseBoards("SMARTRECRUITERS_COMPANIES").map(boardToken => ({ provider: "SMARTRECRUITERS", boardToken })),
  ];
  const results: Array<{ provider: string; board: string; count: number; ok: boolean }> = [];
  for (let index = 0; index < configured.length; index += SOURCE_CONCURRENCY) {
    const batch = configured.slice(index, index + SOURCE_CONCURRENCY);
    results.push(...await Promise.all(batch.map(refreshSource)));
  }
  return { configured: configured.length, results };
}

async function refreshSource(source: { provider: string; boardToken: string }) {
  const sourceRecord = await prisma.feedSource.upsert({ where: { provider_boardToken: source }, create: { ...source, company: companyFromBoard(source.boardToken) }, update: { active: true } });
  try {
    const { jobs, complete: responseComplete } = await fetchSourceJobs(source);
    const validJobs = jobs.filter(job => validJobUrl(job.sourceUrl, source.provider));
    const complete = responseComplete && validJobs.length === jobs.length;
    const uniqueJobs = [...new Map(validJobs.map(job => [job.externalId, job])).values()];
    for (const job of uniqueJobs) {
      const extracted = analyzeJobDescription(job.description);
      const normalized = { ...job, company: job.company || sourceRecord.company || companyFromBoard(source.boardToken) };
      await prisma.job.upsert({
        where: { feedSourceId_externalId: { feedSourceId: sourceRecord.id, externalId: job.externalId } },
        create: { ...normalized, feedSourceId: sourceRecord.id, skills: extracted.skills, qualifications: extracted.qualifications.map(q => q.text) },
        update: { ...normalized, skills: extracted.skills, qualifications: extracted.qualifications.map(q => q.text), lastSeenAt: new Date(), active: true },
      });
    }
    // Never close unseen records if the provider response was capped or incomplete.
    if (complete) {
      const seenIds = uniqueJobs.map(job => job.externalId);
      await prisma.job.updateMany({ where: { feedSourceId: sourceRecord.id, active: true, ...(seenIds.length ? { externalId: { notIn: seenIds } } : {}) }, data: { active: false } });
    }
    await prisma.feedSource.update({ where: { id: sourceRecord.id }, data: { lastChecked: new Date(), lastError: null } });
    return { provider: source.provider, board: source.boardToken, count: uniqueJobs.length, ok: true };
  } catch (error) {
    // Do not expose upstream response bodies or credentials in API results/logged DB errors.
    await prisma.feedSource.update({ where: { id: sourceRecord.id }, data: { lastChecked: new Date(), lastError: safeError(error) } });
    return { provider: source.provider, board: source.boardToken, count: 0, ok: false };
  }
}

async function fetchSourceJobs(source: { provider: string; boardToken: string }): Promise<{ jobs: JobRecord[]; complete: boolean }> {
  const encoded = encodeURIComponent(source.boardToken);
  if (source.provider === "GREENHOUSE") {
    const payload = GreenhouseResponse.parse(await getJson(`https://boards-api.greenhouse.io/v1/boards/${encoded}/jobs?content=true`));
    return { jobs: payload.jobs.slice(0, MAX_JOBS_PER_SOURCE).map(job => ({ externalId: String(job.id), company: "", title: job.title, location: job.location?.name ?? null, workplaceType: null, employmentType: null, description: job.content ?? "", sourceUrl: job.absolute_url, postedAt: safeDate(job.updated_at) })), complete: payload.jobs.length <= MAX_JOBS_PER_SOURCE };
  }
  if (source.provider === "LEVER") {
    const payload = LeverResponse.parse(await getJson(`https://api.lever.co/v0/postings/${encoded}?mode=json`));
    return { jobs: payload.slice(0, MAX_JOBS_PER_SOURCE).map(job => ({ externalId: job.id, company: "", title: job.text, location: job.categories?.location ?? null, workplaceType: job.workplaceType ?? null, employmentType: job.categories?.commitment ?? null, description: [job.descriptionPlain, job.description, job.additional].filter(Boolean).join(" "), sourceUrl: job.hostedUrl, postedAt: job.createdAt ? safeDate(new Date(job.createdAt).toISOString()) : null })), complete: payload.length <= MAX_JOBS_PER_SOURCE };
  }
  if (source.provider === "ASHBY") {
    const payload = AshbyResponse.parse(await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encoded}?includeCompensation=true`));
    const publicJobs = payload.jobs.filter(job => job.isListed !== false).slice(0, MAX_JOBS_PER_SOURCE);
    return { jobs: publicJobs.map(job => ({ externalId: job.id, company: "", title: job.title, location: job.location ?? null, workplaceType: job.workplaceType ?? (job.isRemote ? "Remote" : null), employmentType: job.employmentType ?? job.department ?? null, description: [job.descriptionPlain, job.descriptionHtml].filter(Boolean).join(" "), sourceUrl: job.applyUrl ?? job.jobUrl, postedAt: safeDate(job.publishedAt) })), complete: payload.jobs.filter(job => job.isListed !== false).length <= MAX_JOBS_PER_SOURCE };
  }
  const list = await getSmartRecruitersList(source.boardToken);
  const truncated = list.totalFound !== undefined ? list.totalFound > list.content.length : list.content.length >= MAX_JOBS_PER_SOURCE;
  const postings = list.content.slice(0, MAX_JOBS_PER_SOURCE);
  const details = await mapLimit(postings, 16, async posting => SmartDetail.parse(await getJson(`https://api.smartrecruiters.com/v1/companies/${encoded}/postings/${encodeURIComponent(posting.id)}`)));
  return { jobs: details.map(job => {
    const sections = Object.values(job.jobAd?.sections ?? {}).map(section => section.text).filter((value): value is string => Boolean(value));
    const location = [job.location?.city, job.location?.region, job.location?.country].filter(Boolean).join(", ");
    return { externalId: job.id, company: job.company?.name ?? "", title: job.name, location: location || null, workplaceType: job.location?.remote ? "Remote" : null, employmentType: job.typeOfEmployment?.label ?? null, description: sections.join("\n\n"), sourceUrl: job.applyUrl ?? `https://careers.smartrecruiters.com/${encoded}`, postedAt: safeDate(job.releasedDate) };
  }), complete: !truncated };
}

async function getSmartRecruitersList(company: string) {
  const items: z.infer<typeof SmartList>["content"] = [];
  let totalFound: number | undefined;
  for (let offset = 0; offset < MAX_JOBS_PER_SOURCE; offset += 100) {
    const url = new URL(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(company)}/postings`);
    url.searchParams.set("destination", "PUBLIC"); url.searchParams.set("limit", "100"); url.searchParams.set("offset", String(offset));
    const page = SmartList.parse(await getJson(url.toString()));
    totalFound = page.totalFound ?? totalFound; items.push(...page.content);
    if (!page.content.length || page.content.length < 100 || (totalFound !== undefined && items.length >= totalFound)) break;
  }
  return { content: items, totalFound };
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { Accept: "application/json" }, cache: "no-store", redirect: "error" });
  if (!response.ok) throw new Error(`Upstream returned HTTP ${response.status}`);
  const declaredSize = Number(response.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_RESPONSE_BYTES) throw new Error("Upstream response exceeded the size limit");
  if (!response.body) throw new Error("Upstream response had no body");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) { await reader.cancel(); throw new Error("Upstream response exceeded the size limit"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

async function mapLimit<T, R>(items: T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const output = new Array<R>(items.length); let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) { const index = cursor++; output[index] = await fn(items[index]); }
  }));
  return output;
}

function parseBoards(name: string) {
  return (process.env[name] ?? "").split(",").map(value => value.trim()).filter(value => /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(value)).slice(0, MAX_SOURCES_PER_PROVIDER);
}
function validJobUrl(value: string, provider: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const hosts: Record<string, string[]> = { GREENHOUSE: ["boards.greenhouse.io", "job-boards.greenhouse.io"], LEVER: ["jobs.lever.co", "jobs.eu.lever.co"], ASHBY: ["jobs.ashbyhq.com"], SMARTRECRUITERS: ["www.smartrecruiters.com", "jobs.smartrecruiters.com", "careers.smartrecruiters.com"] };
    return hosts[provider]?.includes(url.hostname.toLowerCase()) ?? false;
  } catch { return false; }
}
function safeDate(value?: string) { if (!value) return null; const date = new Date(value); return Number.isNaN(date.getTime()) ? null : date; }
function safeError(error: unknown) {
  if (error instanceof z.ZodError) return "Upstream response did not match the expected job feed format";
  if (error instanceof Error && /timeout/i.test(error.name + error.message)) return "Upstream request timed out";
  if (error instanceof Error && /HTTP \d+/.test(error.message)) return error.message.slice(0, 100);
  if (error instanceof Error && /size limit/.test(error.message)) return "Upstream response exceeded the size limit";
  return "Feed refresh failed; check provider configuration and upstream availability";
}
function companyFromBoard(board: string) { return board.replace(/[-_]+/g, " ").replace(/\b\w/g, letter => letter.toUpperCase()); }
