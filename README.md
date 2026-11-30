# CampusSignal

**The next move, made clear.** CampusSignal is a campus placement and internship intelligence workspace for discovering sourced openings, understanding job descriptions, preparing deliberately, and keeping applications moving.

## Stages

1. **Signal desk** — responsive opportunity dashboard, search and filters, grounded example listings, source links, and saved roles.
2. **Intelligence** — PostgreSQL data model, Auth.js sign-in foundation, job feed adapters for public Greenhouse and Lever boards, and JD analysis.
3. **Preparation** — company playbooks, preparation checklist, application pipeline, and HR contact drafts.

## Run locally

Requirements: Node.js 22+, PostgreSQL 15+, npm.

```bash
npm install
Copy-Item .env.example .env.local
npx prisma generate
npx prisma migrate dev
npm run dev
```

The first screen works with curated preview records. Listings are not represented as live employer inventory until connected feeds are configured. Set `GREENHOUSE_BOARD_TOKENS` and `LEVER_SITES` to public board identifiers; refresh with `/api/jobs/refresh` using a configured `CRON_SECRET`. Feed records retain their source URL and check time.

## Stack

Next.js 16 App Router, React 19, TypeScript, PostgreSQL, Prisma ORM, Auth.js, Zod, and Lucide. Authentication uses GitHub OAuth when credentials are configured. Keep secrets in environment variables; never commit `.env.local`.

## Data and trust

Public ATS job board APIs power refreshable listings. Do not scrape login-only pages or bypass access controls. JD extraction is deterministic and source-grounded; future generative summaries must keep evidence linked to the original description and label uncertain inferences. HR email links open a prefilled draft for the user to review and send.

See `docs/ROADMAP.md` for staged delivery and deployment notes.
