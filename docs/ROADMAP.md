# Delivery plan

## Stage 1 — Signal desk
Build the visual identity and a responsive opportunity dashboard with search, quick filters, saved roles, urgency cues, and job detail context. The dashboard now displays only sourced employer listings and uses a clear empty state before feeds are connected.

## Stage 2 — Reliable foundations
Connect PostgreSQL through Prisma; use Auth.js OAuth with secure, HTTP-only sessions; enforce ownership checks on user data. Add Greenhouse and Lever public-board adapters with source URL, retrieval time, deduplication, bounded requests, timeouts, and safe error handling. Add deterministic JD extraction for skills, location, work mode, degree, and eligibility clues.

## Stage 3 — Preparation loop
The authenticated APIs support per-company prep sheets, checklists and progress, and a saved/application pipeline. HR contact links open a prefilled mail draft; sending stays in the user's mail client after review. Add resume-to-role matching only after a resume is voluntarily supplied and provide evidence for every match.

## Stage 4 — Personalized live workspace
Connect the overview to live feed search and the signed-in student's actual profile, saved roles, prep sheets, and applications. Rank roles using declared role and location interests; allow profile edits and application status/follow-up updates. Remove static sample listings and use honest loading, empty, and error states. The dashboard now uses this live, account-backed flow.

## Operations
Deploy the included 15-minute Vercel Cron or schedule `/api/jobs/refresh` with another platform and `CRON_SECRET`; store source provenance and expire stale jobs. Add rate limits, audit events for sensitive actions, backups, retention controls, and monitoring before production. OAuth secrets, `AUTH_SECRET`, database credentials, and cron credentials belong in the hosting provider's secret store.

## Stage 5 - Broader, safer job coverage
Expand the public ATS adapters from Greenhouse and Lever to Ashby and SmartRecruiters. Parse and validate provider payloads, keep employer apply links on provider-approved HTTPS hosts, bound source counts, response sizes, timeouts, database work, and concurrency, and preserve old jobs when a feed is incomplete or capped. Configure only employer board identifiers that you trust; coverage is based on connected public boards and is not a universal web-wide job crawler.
