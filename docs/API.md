# API reference

All timestamps are ISO 8601 in JSON responses. Account endpoints require an Auth.js session cookie and operate only on records owned by the signed-in user.

## Opportunities

- `GET /api/jobs?q=react&type=Internship&workMode=Remote&limit=40&cursor=...` searches active records from configured Greenhouse and Lever public boards. Responses include the employer URL, provider, extraction results, feed freshness, total matches, and a cursor for loading more. The dashboard only displays fetched employer listings; it does not mix in sample jobs.
- `POST /api/jobs/refresh` fetches the configured boards. Send `Authorization: Bearer <CRON_SECRET>`. Requests to each provider have a 12-second timeout. Source errors are recorded per board.

## Personal workspace

- `GET /api/saved`, `POST /api/saved` with `{ "jobId": "..." }`, and `DELETE /api/saved` with the same body manage saved live opportunities.
- `GET /api/applications` lists the account's pipeline. `POST /api/applications` with `{ "jobId": "..." }` tracks an opportunity. `PATCH /api/applications` accepts `{ "id": "...", "status": "APPLIED", "notes": "...", "followUpAt": "2026-12-04T10:00:00Z" }`; all fields except `id` are optional.
- `GET /api/prep` lists owned company prep sheets and tasks. `POST /api/prep` accepts `{ "company": "Stripe", "roleTitle": "Product Intern" }`. `PUT /api/prep` adds a task with `{ "sheetId": "...", "title": "Review product case studies", "category": "RESEARCH" }`. `PATCH /api/prep` toggles task completion with `{ "taskId": "...", "completed": true }`.
- `PUT /api/profile` saves student preferences. It accepts `{ "university": "...", "degree": "...", "graduationYear": 2027, "preferredRoles": ["Product"], "preferredCities": ["Bengaluru"] }`. The overview ranks roles using matching title/skill and location terms; it does not infer eligibility.
- `GET /api/dashboard/summary` returns the signed-in user's profile and real counts used by the overview cards.

Invalid input receives `400`; missing session receives `401`; writes targeting unavailable or unowned records receive `404`. Saved-role deletion is idempotent. Avoid putting applicant notes or personal data in logs.
