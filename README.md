# CampusSignal

**The next move, made clear.** CampusSignal is a campus placement and internship intelligence workspace for discovering sourced openings, understanding job descriptions, preparing deliberately, and keeping applications moving.

## Stages

1. **Signal desk** — responsive opportunity dashboard, search and filters, grounded example listings, source links, and saved roles.
2. **Intelligence** — PostgreSQL data model, Auth.js sign-in foundation, job feed adapters for public Greenhouse and Lever boards, and JD analysis.
3. **Preparation** — company playbooks, preparation checklist, application pipeline, and HR contact drafts.

## Run locally

Requirements: Node.js 20.9+ (Node 22 or 24 recommended), PostgreSQL 15+, npm.

```bash
npm install
Copy-Item .env.example .env.local
npx prisma generate
npx prisma migrate dev
npm run dev
```

The opportunities list shows only records fetched from employer boards; it does not mix in sample jobs. Configure public boards in `GREENHOUSE_BOARD_TOKENS`, `LEVER_SITES`, `ASHBY_BOARD_NAMES`, and `SMARTRECRUITERS_COMPANIES` (comma-separated board/company identifiers, up to six per provider). These are official public ATS endpoints; CampusSignal does not claim to index every employer on the internet, and coverage grows as you connect more boards. `vercel.json` schedules the protected `GET /api/jobs/refresh` route every 15 minutes after deployment. Manual refresh accepts `POST /api/jobs/refresh` with `Authorization: Bearer $CRON_SECRET`. Each refresh bounds upstream time, response bytes, source count, and concurrency, and only deactivates missing postings after a complete feed response. Feed records retain their source URL and check time. The `/api/jobs` endpoint only returns records fetched into your configured database.

Create a GitHub OAuth app for local development and set its callback URL to `http://localhost:3000/api/auth/callback/github`. Set `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, and a strong random `AUTH_SECRET`. Auth.js stores users, OAuth accounts, and database sessions in PostgreSQL. `/workspace`, saved-role, application, and prep API routes require a signed-in session.

## Stack

Next.js 16 App Router, React 19, TypeScript, PostgreSQL, Prisma ORM, Auth.js, Zod, and Lucide. Authentication uses GitHub OAuth when credentials are configured. Keep secrets in environment variables; never commit `.env.local`.

## Data and trust

Public ATS job board APIs power refreshable listings. Do not scrape login-only pages or bypass access controls. JD extraction and summaries are deterministic and source-grounded; compare them with the employer description. Enter an HR email only after verifying it on an official employer source; CampusSignal opens a prefilled draft for review and the user sends it from their mail client.

The private workspace supports saved roles, application status and follow-up dates, editable company preparation checklists, and student preferences for ranking jobs by role and location. The overview uses database counts and only shows employer listings fetched from connected public boards. See `docs/API.md` for request shapes and `docs/ROADMAP.md` for staged delivery and deployment notes.
