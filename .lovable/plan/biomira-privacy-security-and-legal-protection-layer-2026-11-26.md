# Biomira privacy, security and legal-protection layer

This is a large job, so it is split into 4 phases. Each phase is delivered, tested and committed on its own, so nothing breaks partway and you can stop after any phase. No user data is deleted except through the new deletion flow.

## Phase 1 - Security audit and lock-down
- Check every table, the `lab-reports` file store and every server action. Produce a before/after access list.
- Make sure every user-data table lets people see and change only their own rows, with no public reads.
- Report files: private only, opened through 15-minute links for the owner. Remove any lasting public links.
- Admin actions (ranges, retest, consents, deletion queue, privacy requests) are checked on the server against the separate roles table.
- Search the code for exposed keys. AI stays server-side only (Gemini).
- Uploads: allowed types and size limit (configurable), real file-type check, remove GPS/EXIF from images.
- Usage limits on upload, AI, export and deletion, stored in the database (same method as the existing AI allowance). Sign-in/sign-up limits use the sign-in service's built-in protection.
- Turn on the leaked-password check, a password rules hint, and a "Sign out of all devices" button. Members must verify their email before uploading.
- Remove health values and names from logs and error messages.
- Replace banned claims ("HIPAA compliant", "medically accurate", "diagnosis", "doctor recommended").

## Phase 2 - Consents and legal pages
- New consent screen (EN/AR, nothing pre-ticked): Terms+Disclaimer, Privacy Policy, health data storage, AI processing, 18+ (all required except AI), plus optional marketing and optional analytics.
- Each choice saved as its own permanent record (type, text version, language, time, granted/withdrawn, app version). Text versions kept as history.
- Existing members, and anyone after a text version change, see the screen once and cannot continue until they answer. Social sign-in included.
- If AI consent is declined or withdrawn: AI buttons hidden, server blocks every AI call, manual entry/charts/calendar keep working.
- Settings > Privacy & Consents: status, date and withdraw buttons. Withdrawing health-data consent opens account deletion.
- Draft Privacy Policy and stronger Terms (EN/AR) with version, "Last updated", lawyer-review note and [PLACEHOLDER] fields. Links from sign-up, Settings and footer.
- Medical disclaimer at sign-up, on AI Insights and on the retest planner. "Biomira does not replace your doctor" in the footer.
- One-time notice before the first scan that the report image goes to the AI provider; acceptance recorded.

## Phase 3 - Data rights
- Download my data: re-enter password, then a ZIP with profile, results, insights, calendar/retest items, consent history and report files. The link works for 24 hours, with a few exports per day.
- Delete my account: list of what is removed, re-enter password, type "DELETE", account hidden right away, 14-day grace period (signing in cancels it), then everything is removed permanently. Only an anonymous proof record and any billing records the law requires are kept.
- Edit profile and delete single results or whole reports (already partly there; finish it).
- Privacy request and "Report a problem" forms, with a 30-day due date and an admin queue.
- AI data minimisation: only values, units, limits, status, dates, age band and gender are sent. For scans, only a match/mismatch name result is stored. Each AI call logs which provider handled it, never the content.

## Phase 4 - Audit log, admin compliance screen, retention jobs
- Audit log that cannot be edited: sign-ins, failed sign-ins, consent changes, exports, deletion requests, report deletions, admin config changes, permission failures. Records country and device only, never the full IP.
- Admin screens show counts only, never members' values or files.
- Admin "Security & Compliance" screen: consent statistics, privacy requests, deletion queue, failed-login alerts, breach checklist with an incident log, and an in-app notice to affected members.
- Daily scheduled cleanup (1 run/day): expired exports, finished grace periods, stray failed uploads, old audit logs, inactive-account warnings and deletion. Every run is logged. Retention values can be edited in config and appear in the Privacy Policy.

## Needs your decision / limits
- PDF uploads: the brief lists only JPG/PNG/HEIC/WebP, but members can upload PDF reports today. I plan to keep PDF unless you say otherwise.
- Emails to you (alerts, complaints) and to members need an email sender domain set up. Until then these alerts show only in the admin screen.
- App lock (PIN/biometric) and blurring in the app switcher are only partly possible in a website: I can add an optional in-app PIN lock, but not real biometrics.
- Sign-in limits and automatic sign-out after inactivity follow the sign-in service's settings. The 30-day inactivity sign-out is done in the app.
- Backups are handled by the platform. I will report what it does, but I cannot change how long backups are kept.

## Owner action items (in the final report)
Hosting/database region, DPAs with Google (Gemini), hosting and XPay, confirming no model training, backup restore test, 2FA on all your accounts, Egyptian data-protection registration, lawyer review and filling in the placeholders, DPIA/records of processing, store privacy labels, support email and a 30-day process, insurance and a penetration test. Plus the full list of third-party services and the data each one receives.

## Technical notes
- New tables: consent_records, legal_texts, privacy_requests, account_deletions, data_exports, audit_log, incidents, privacy_config, ai_processing_log, usage counters. All with RLS and GRANTs; audit_log is insert-only through a security-definer function.
- Server work stays in `src/lib/server/` and is exposed through `*.functions.ts`. Data access stays in `src/api/client.js`.
- EXIF stripping on the server; magic-byte checks; consent check inside `ai.server.ts` before any Gemini call.
- Retention runs from a `/api/public/cron/retention` route protected by `LOVABLE_CRON_SECRET`, scheduled daily.
- Tests for consent gating, the AI block, deletion grace logic, upload validation and usage limits.
