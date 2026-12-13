<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules (Biomira, migrated from Base44)

- Account screens reuse the existing auth API adapter and shared AuthLayout; branding changes must not replace session handling or OAuth integrations, so member credentials and provider login remain compatible.
- Authentication context identity lives in a separate HMR-stable module so refreshing auth components cannot disconnect mounted providers from consumers.
- Screens live in `src/views/` and are mounted by thin TanStack route files in `src/routes/`; migrated code imports routing helpers from `@/lib/router` (a react-router-style shim over TanStack) so source screens stay unchanged.
- All data access goes through `src/api/client.js`, which keeps the old Base44 call shapes over Lovable Cloud tables; add new entity mappings there rather than calling the database ad hoc in screens.
- AI calls go through `src/lib/server/ai.server.ts` (single Gemini model constant, chat-completions surface) so every AI feature shares one server-side model choice.
- Server-only logic (AI, XPay, admin) lives in `src/lib/server/` and is exposed only via `src/lib/functions/*.functions.ts`; client code must never import `src/lib/server/`.
- Old-app members are linked by verified email: a database trigger on email confirmation claims the matching `legacy_users` row and reassigns its records, so never link accounts from client-supplied IDs.
- Plan prices live in USD in `src/lib/server/plans.ts`; `src/lib/currency.js` `quotePlan` converts them with the shared daily rates for both the plans screen and the XPay checkout, so the shown price always equals the charged amount.
- Plan selection and checkout reuse `planAllowanceDetails` from the display plan catalogue so capacity wording stays consistent; display configuration does not enforce quotas.
- XPay uses the hosted Checkout Sessions API (api.xpay.app); a plan only activates after the server re-reads the session from XPay as paid at the billed amount (on return, on the next app load, or via the signed webhook), never from browser input.
- Lab report files go in the private `lab-reports` bucket under `<user id>/`; extraction re-checks that path server-side before reading the file.
- The biomarker catalogue is the `markers` rows with a `catalogue_key`; `src/lib/catalogue.js` holds the category tree, alias matching, standard-range and count helpers shared by every screen, the server and the AI prompt, so totals never come from hardcoded lists.
- Lab report extraction maps each test to a catalogue marker by name/alias and never creates markers; unmatched tests are saved on the result under Other / Uncategorized (or a group the member picks), and the standard range is used only when the report has none and the unit matches.
- Standard ranges are edited only through the admin `adminApi` range actions, which keep the original `default_*` columns untouched so per-marker and global reset are always possible.
- Visitor country comes from the edge country header, else an IP lookup in `src/lib/server/geo.ts`, so local-currency pricing follows the connection rather than device settings.
- Trend-chart normal shading uses explicit numeric endpoints from `src/lib/chartReference.js`: missing minimum extends to the axis floor and missing maximum to the ceiling, preventing null range endpoints from reversing one-sided bands.
- Shared retest timing is readable only by admins or members with a current active plan/trial (has_active_access); keep administrator-only write policies so planning works without exposing timing to unpaid sign-ups.
- Category label text uses the semantic category-label token separately from category icon tones so wording can stay consistent without recolouring icons or status graphics.
- Page/section headings and immediate subtitle paragraphs share the heading token; category-label aliases it and non-heading marker titles use text-heading, keeping text styling separate from status/icon colours.
- Keep the static public sitemap limited to the SEO helper's indexable-path allowlist; other page heads default to noindex so member, account, admin and splash pages stay out of search without changing access controls.
- Consents are append-only `consent_records` rows (one per choice, versioned via `src/lib/consents.js` CONSENT_VERSION); TermsGate blocks the app until current-version answers exist and every AI server function calls `assertAiConsent` first, so withdrawal is enforced server-side, not just hidden in the UI.
- Members' health rows (results, reminders, retest items) are owner-only under RLS with no admin read; admin screens get counts/status only, so admins can never open lab values or report files.
- Account deletion is a 14-day grace record in `account_deletions`, purged by the daily `/api/public/jobs/privacy-retention` cron; signing in during the grace period cancels it.
- Scheduled-test status (Upcoming/Tested/Missed), report-dot grouping and month swipe live in `src/lib/scheduleStatus.js` and are computed in code from dates and saved results, so Calendar, Dashboard and reminders always agree without AI.

- AI insight prose follows the selected language while catalogue marker names remain English; use the shared insightMarkerNames helper for generated and cached displays to preserve names without rewriting stored records.
