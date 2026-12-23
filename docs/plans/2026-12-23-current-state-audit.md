# Current-state audit

- Date: 2026-12-23
- Scope: LSP MKS Certification Intelligence on `main` (`6e271f1`)
- Method: `just setup`, `just check`, then a live walk of the five core flows with the demo accounts. No product code was changed.
- Screenshots: [`2026-12-23-audit/`](2026-12-23-audit/)

## Overall state

The product is a working prototype. All five core flows can be completed with the demo accounts, delivery stays simulated, and the CI gate is green. A client demo is possible today if the presenter stays on the happy path and does not open inbox replies or campaigns after a lead has already engaged.

What is not ready: human-approval is inconsistent, campaign sending can rewind a lead, role-blocked pages look broken, and several day-to-day edits (candidate profile, assign an alternative assessor, unassign) are missing. Signup is still open even though the login page no longer links to it.

## Gate: setup and `just check`

| Step | Result |
|---|---|
| `just setup` | Passed. Postgres 18, migrations, demo seed (20 candidates, 8 assessors, 10 leads). |
| API on `:8000`, web on `:3000` | Passed. `GET /health/ready` returned `{"status":"ready"}`. Login page returned 200. |
| `just check` | Passed. |

`just check` detail:

- API: ruff, format, pyrefly (0 errors, 1 warning not shown), import-linter (2 contracts kept), pytest **69 passed**.
- Web: Orval, Biome, 600-line check, `tsc`, Vitest **12 files / 30 tests passed**.

Workspace at runtime (`GET /api/v1/workspace`): `ai_engine` = `Mesin deterministik`, `demo_mode` = true, `provider` = `Pengiriman simulasi`. No `APP_OPENAI_API_KEY` was set, so matching and screening explanations used the rules.

`npm audit` reported 10 vulnerabilities (8 moderate, 2 critical). The critical ones are in `cross-spawn` and `vite` (dev tooling). `npm audit --omit=dev` still reported 9 (8 moderate, 1 critical).

## Demo accounts and roles

Password for every demo account: `Demo@123!`. The login page lists Owner, Admin, Tim Sertifikasi and Marketing in development.

| Surface | certification | marketing | owner | admin |
|---|---|---|---|---|
| Dashboard, activity, members (read), settings | yes | yes | yes | yes |
| Candidates, assessors, matching | yes | API 403 | yes | yes |
| Leads, inbox, campaigns | API 403 | yes | yes | yes |
| Invite / change members, audit log, demo reset | no | no | yes | yes |

API role checks hold: marketing `GET /candidates` returned 403 `Anda tidak memiliki izin untuk aksi ini`; certification `GET /leads` returned the same. The web pages for those URLs still render the shell and action buttons, then a red "Gagal memuat data" panel. See [forbidden-marketing-candidates.png](2026-12-23-audit/forbidden-marketing-candidates.png).

## Core flows

Status key: **works** = a relevant role can finish the flow; **partly works** = the flow finishes but a product rule or a demo-critical step is wrong; **missing** = the capability is not there; **broken** = the flow cannot be finished.

| # | Flow | Status | Who |
|---|---|---|---|
| 1 | Screen a candidate and explain the result | **Works** | certification, owner, admin |
| 2 | Recommend assessors and assign within capacity | **Partly works** | certification, owner, admin |
| 3 | Score the lead and hand it to marketing | **Works** | certification creates/hands off; marketing works the board |
| 4 | Review a message, approve it, track the reply | **Partly works** | marketing, owner, admin |
| 5 | Import the assessor database from Excel or CSV | **Works** | certification, owner, admin |

### 1. Screen a candidate and explain the result — works

Evidence:

- `/candidates` listed the 20 seeded candidates with search and filters. [B1-candidates-list.png](2026-12-23-audit/B1-candidates-list.png)
- Andi Pratama: screening **Layak 92%**, explanation, four met requirements, one weak point ("Bukti kerangka risiko operasional masih terbatas"), engine label "Mesin deterministik". [B2-candidate-andi-pratama.png](2026-12-23-audit/B2-candidate-andi-pratama.png)
- "Jalankan ulang analisis" toasted "Analisis diperbarui".
- New eligible candidate (Risk Manager, 8 years, CV with risk/audit/compliance) screened **Layak 89%**, lead score 82. [B5-candidate-audit-eligible-result.png](2026-12-23-audit/B5-candidate-audit-eligible-result.png)
- New ineligible candidate (Intern, 1 year, no risk keywords) screened **Belum layak 28%**. Matching stayed empty and "Buat lead marketing" was disabled. [B5-candidate-audit-ineligible-result.png](2026-12-23-audit/B5-candidate-audit-ineligible-result.png)
- CV text is pasted, which matches the out-of-scope note on file parsing.

Gaps on this flow: after "Simpan & saring" the dialog closes and the user stays on the list; the result is only visible after opening the candidate. There is no edit or delete for a candidate. Pendidikan is required in the browser (`required` on the input) but the label does not say so, and the empty-field message is the browser's English "Please fill out this field."

### 2. Recommend assessors and assign within capacity — partly works

Evidence:

- Eligible candidate page showed Dr. Budi Santoso at 94% with the six-dimension breakdown, plus Dewi Kartika 88% and Arif Hidayat 85%. [C1-eligible-assessor-recommendation-before.png](2026-12-23-audit/C1-eligible-assessor-recommendation-before.png)
- "Tugaskan asesor ini" assigned immediately. Toast: "Asesor ditugaskan". Budi's load went from 5/10 to 6/10. [C2-assign-dialog.png](2026-12-23-audit/C2-assign-dialog.png) (the filename is leftover; there was no confirm dialog.)
- `/matching` filters work (certification, industry, availability, minimum score). Assignment from this page **does** open "Tugaskan asesor?". After the assignment, cards showed "Data asesor berubah · hitung ulang". [C3-matching-after.png](2026-12-23-audit/C3-matching-after.png)
- API tests cover capacity: assigning a full assessor returns 409.

Why partly:

- The candidate page assigns with no confirm. `DESIGN.md` says anything that assigns is confirmed. The matching page already has `ConfirmDialog`.
- Alternatives on the candidate page are links only. The user cannot assign Dewi or Arif from that panel.
- After assignment the recommendation text still said "5 slot tersedia" and capacity 5/10, because stored matches are not refreshed on the candidate page.
- There is no unassign.
- Matching can only assign the top match.

### 3. Score the lead and hand it to marketing — works

Evidence:

- Eligible candidate page showed lead score, breakdown and three programs.
- "Buat lead marketing" offered "Buat lead saja" and "Buat & teruskan ke marketing". Creating then "Teruskan ke marketing" toasted "Lead diteruskan ke marketing".
- Marketing `/leads` is a seven-stage board. The new lead appeared under "Diteruskan ke marketing". [D5-marketing-leads-board.png](2026-12-23-audit/D5-marketing-leads-board.png)
- The lead sheet shows contact details and a summary, never CV text. That matches `DESIGN.md`.
- Ineligible candidates cannot get a lead (button disabled; API returns 409).

Gaps: "Penanggung jawab" is free text, not a member picker. A newly handed-off lead has no owner until someone types one. Certification cannot open `/leads` (by role), so they cannot see whether marketing picked the lead up except through activity.

### 4. Review a message, approve it, track the reply — partly works

Evidence:

- From the lead sheet, "Tinjau pesan" opened "Tinjau sebelum mengirim" with the exact text, channel, recipient and "pengiriman simulasi". "Setujui & kirim" toasted "Pesan terkirim (simulasi)" and moved the lead to "Sudah dihubungi". [E1-review-approval-ui.png](2026-12-23-audit/E1-review-approval-ui.png)
- Inbox listed conversations. Demo "Simulasi balasan kandidat" added an incoming message. [E5-inbox-reply-after-click.png](2026-12-23-audit/E5-inbox-reply-after-click.png)
- Campaigns: audience preview showed full message text, "Buat draf pesan" created a campaign waiting for approval, "Setujui & kirim" confirmed "3 pesan akan dikirim melalui penyedia simulasi", then "Kampanye terkirim (simulasi)".
- No WhatsApp or email left the app. Provider is `MockWhatsAppProvider` / `MockEmailProvider`.

Why partly:

- Inbox "Kirim balasan" sends at once. There is no review step. Settings copy says "Setiap pengiriman memerlukan tinjauan dan persetujuan manusia." `DESIGN.md` says never send without showing the exact text first. The inbox composer does show the draft in the textarea, but it does not use the two-step review used on the lead sheet. The API comment on `send_reply` treats the Send click as the approval.
- Campaign audience is every lead whose status is not `not_interested` or `converted`. A high-potential CRMP Banking preview included Putri Wulandari and Dimas Saputra, who were already in play, plus a lead that had just replied. [E6-campaign-audience-preview.png](2026-12-23-audit/E6-campaign-audience-preview.png)
- `approve_action` always sets the lead to `contacted`. Inbox replies restore `interested` / `converted` / `not_interested` afterwards; campaign send does not. After the campaign, Dimas Saputra moved from "Berminat" to "Sudah dihubungi". [E6-inbox-after-campaign.png](2026-12-23-audit/E6-inbox-after-campaign.png)
- Re-opening "Tinjau pesan" creates another proposed action. Pending proposals are not shown when the lead is reopened.

### 5. Import the assessor database from Excel or CSV — works

Evidence:

- Template download: `template-asesor.xlsx`, 11 columns, 5094 bytes.
- CSV upload auto-mapped columns, previewed rows, validated, and imported. A file with one invalid row (blank name, years `abc`) reported "Baris 4: Nilai tidak valid: name, years_experience" and left "Konfirmasi impor" disabled. [F4-import-invalid-row-confirm-disabled.png](2026-12-23-audit/F4-import-invalid-row-confirm-disabled.png)
- A clean two-row CSV imported with "2 asesor diimpor". [F5-assessors-list-after-import.png](2026-12-23-audit/F5-assessors-list-after-import.png)
- Excel path, checked through the API with the downloaded template: upload 201, validate 1 valid row, confirm `{"imported":1}`, assessor "Dr. Surya Wijaya" appeared. API tests also cover xlsx map/confirm and replay 409.

Gaps: one invalid row blocks the whole file (tested and intended in `test_invalid_rows_block_the_whole_import`). The dialog copy says 1,000 rows; the API allows 2,000. There is no "add one assessor" form; new assessors come from import. Assessors can be edited after they exist.

## Other surfaces checked

- Owner and admin: members list, invite dialog, role menu, settings, audit log, demo reset control. Reset was not clicked.
- `/activity` loads for certification and marketing.
- `/signup` is live ("Daftarkan perusahaan"). `POST /api/v1/auth/signup` returned 200 and created a new tenant. Login no longer links to signup (PR #2), but the page and endpoint remain. [G-signup-page.png](2026-12-23-audit/G-signup-page.png)
- Mobile (390×844): bottom tabs for the certification role; the candidates table scrolls sideways and cuts the certification column. [M2-mobile-candidates-list-viewport.png](2026-12-23-audit/M2-mobile-candidates-list-viewport.png)
- Unknown routes show Next's English 404. A missing candidate id shows "Kandidat tidak ditemukan".

## Gaps, bugs, UX, tests, debt

Effort: **S** = a small focused change, **M** = a few related files across API and web, **L** = a new slice or a provider-sized piece of work.

### P0 — blocks a confident client demo

| Item | Why it matters | Effort |
|---|---|---|
| Inbox reply skips the review step | Breaks the product promise on the screen marketing uses after a candidate answers. | S |
| Campaign send rewinds engaged leads to `contacted` | A lead marked "Berminat" moved back to "Sudah dihubungi" after a campaign. Demo data looks corrupted. | S |
| Campaign audience includes leads already in conversation | Cold intro copy goes to people who already replied. | S |
| Candidate-page assign has no confirm, and capacity stays stale | Assignment is a capacity decision. The matching page already confirms; the candidate page does not. After assign, the panel still shows the old slot count. | S |
| Forbidden role URLs render the page chrome and a 403 error | Marketing opening `/candidates` still sees "Tambah kandidat". Looks unfinished if anyone types a URL or uses a dashboard link. | S |

### P1 — important before a wider pilot

| Item | Why it matters | Effort |
|---|---|---|
| Close or hide public signup | Anyone who knows `/signup` can create a tenant. PR #2 left this open on purpose. | S |
| Assign an alternative assessor, and unassign | Matching shows alternatives; the only assign action is the top match. Capacity mistakes cannot be undone in the UI. | M |
| Edit a candidate and re-screen | A typo in CV text or years cannot be fixed. Screening is otherwise solid. | M |
| Import: align the 1,000 vs 2,000 row copy; decide whether invalid rows should block the file | Operators will hit this on the first real spreadsheet. | S |
| Pending message proposals | Re-opening review creates extra "Pesan diusulkan" activity; the pending text is easy to lose. | S |
| Lead owner as a member picker | Free-text "Penanggung jawab" drifts from real users. | S |
| Role-aware 403 page and hide actions the role cannot use | Same issue as the P0 URL item, applied across matching, campaigns, assessors. | S |
| After create, open the new candidate | Screening is the point of the form; the result is currently one click away. | S |
| Indonesian field errors, including required markers | Empty Pendidikan shows an English browser tooltip. | S |
| Live OpenAI check | PR #2 noted that no real OpenAI call had been made. This audit also ran without a key. | S |
| Browser / end-to-end tests for the five flows | API tests are strong (69). Web tests are 30 unit tests of filters, nav and helpers. No Playwright (or similar) covers login → screen → assign → handoff → approve. | M |
| `npm audit` critical/moderate advisories | Two critical findings in the current lockfile, mostly tooling. Worth a dedicated bump, not mixed into feature work. | M |

### P2 — nice to have

| Item | Why it matters | Effort |
|---|---|---|
| Pagination for candidates, assessors, leads, activity | Lists load every row and filter in the browser. Fine for the demo set; not for a real database. Comments in the API already mark this. | M |
| Add one assessor without a spreadsheet | Import is the only create path. | S |
| Mobile table columns and tab bar (Anggota / Pengaturan missing on small screens) | Usable, but the certification column is cut off. | S |
| Label simulated sends in the thread, not only on the review step | Easy to forget delivery is a mock during a demo. | S |
| Account menu `aria-label` on desktop | Accessibility polish. | S |
| Seed data: some candidates are assigned to assessors who are not the current top match | Confusing on `/matching` ("Ditugaskan: Dr. Budi Santoso" next to a different top recommendation). | S |
| Custom 404 in Indonesian | Unknown URLs show Next's English page. | S |
| Open signup leftover vs invite-only story | Product copy and README describe a company workspace; public signup still creates one. | S |

Out of scope, correctly absent: real WhatsApp/email, payments, candidate self-service, CV file parsing.

## Proposed plan (next build)

Goal: make the five flows demo-safe and consistent, then close the holes a pilot user will hit in the first week.

### Phase 1 — demo hardening

1. Inbox reply uses the same review-then-approve step as the lead sheet.
2. Campaign audience defaults to leads that have not already been contacted, or at least excludes `interested` / `converted` / `not_interested` and anyone with a reply. Campaign send must not rewind those statuses.
3. Confirm assignment on the candidate page; refresh match capacity after assign; allow assigning an alternative.
4. Role-blocked routes show a clear "Anda tidak memiliki izin" page and hide create/import actions.
5. Hide `/signup` unless a flag enables it.

Exit: a presenter can run all five flows, including an inbox reply and a campaign, without the UI contradicting itself.

### Phase 2 — operator completeness

1. Edit candidate (and re-screen).
2. Unassign / reassign with capacity restored.
3. Import copy and invalid-row behaviour agreed with the product owner; keep all-or-nothing unless they ask for partial import.
4. Lead owner picker; open the candidate after create; Indonesian validation.
5. One live OpenAI run with a key, confirming fallback still works.

Exit: certification can correct data and fix a wrong assignment without a demo reset.

### Phase 3 — confidence

1. Playwright (or equivalent) covering the five flows and the two role walls.
2. Dependency audit bump on its own branch.
3. Pagination only if a real assessor file is larger than the demo set.

Exit: `just check` plus a short browser suite is enough to trust a change before a client session.

## What this audit did not do

- No production deploy, no real email or WhatsApp.
- Demo reset was not clicked.
- OpenAI-assisted matching was not exercised (no API key in this environment).
- Excel import was confirmed through the API and existing tests; the browser walk imported CSV.
- The local database now also contains records created during the walk (audit candidates, imported assessors, one extra signup tenant). `Reset data demo` on Settings restores the demo company.
