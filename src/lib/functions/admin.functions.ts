import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const DAY = 86400000;
const dayKey = (value: unknown) => String(value || "").slice(0, 10);
const withinDays = (value: unknown, days: number) => {
  const time = new Date(String(value || 0)).getTime();
  return Number.isFinite(time) && Date.now() - time <= days * DAY;
};

type AdminInput = {
  action?: string;
  account?: Record<string, unknown>;
  id?: string;
  config?: unknown;
  range?: Record<string, unknown>;
};

/** Admin portal backend (ported from the Base44 `adminApi` function). Every action re-checks access. */
export const adminApi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: AdminInput) => input ?? {})
  .handler(async ({ data: body, context }) => {
    const { resolveAccessLevel, isEmail } = await import("@/lib/server/admin-access");
    const action = String(body.action || "");
    const email = String((context.claims as Record<string, unknown>)["email"] || "").toLowerCase();

    const { data: isAppAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
    const { data: accountRows } = await admin.from("admin_accounts").select("*").ilike("email", email).limit(1);
    const account = accountRows?.[0] ?? null;
    const access = resolveAccessLevel(!!isAppAdmin, account);
    if (!access) throw new Error("Forbidden");
    const isOwner = access === "owner";

    const latest = async (table: "app_config" | "app_config_draft"): Promise<any> => {
      const { data } = await admin.from(table).select("*").order("created_date", { ascending: false }).limit(1);
      return data?.[0] ?? null;
    };
    const saveSingleton = async (table: "app_config" | "app_config_draft", row: Record<string, unknown>) => {
      const existing = await latest(table);
      const q = existing
        ? admin.from(table).update(row as never).eq("id", existing.id).select().single()
        : admin.from(table).insert(row as never).select().single();
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return data;
    };
    const { data: profileRow } = await admin.from("profiles").select("full_name").eq("id", context.userId).maybeSingle();

    switch (action) {
      case "session":
        return { access, email, name: profileRow?.full_name || "", account };

      case "listAccounts": {
        if (!isOwner) throw new Error("Owner access required");
        const { data } = await admin.from("admin_accounts").select("*").order("created_date", { ascending: false }).limit(200);
        return { accounts: data ?? [] };
      }

      case "saveAccount": {
        if (!isOwner) throw new Error("Owner access required");
        const raw = body.account || {};
        const targetEmail = String(raw["email"] || "").trim().toLowerCase();
        if (!isEmail(targetEmail)) throw new Error("Enter a valid email address");
        const role = raw["role"] === "owner" ? "owner" : "admin";
        const status = raw["status"] === "disabled" ? "disabled" : "active";
        if (targetEmail === email && status === "disabled") throw new Error("You can't disable your own access");
        const row = { email: targetEmail, role, status, note: String(raw["note"] || "") };
        const { data: existing } = await admin.from("admin_accounts").select("id").ilike("email", targetEmail).limit(1);
        const q = existing?.[0]
          ? admin.from("admin_accounts").update(row).eq("id", existing[0].id).select().single()
          : admin.from("admin_accounts").insert({ ...row, created_by_id: context.userId, created_by: email }).select().single();
        const { data, error } = await q;
        if (error) throw new Error(error.message);
        return { account: data };
      }

      case "deleteAccount": {
        if (!isOwner) throw new Error("Owner access required");
        const id = String(body.id || "");
        if (!id) throw new Error("id is required");
        const { data: record } = await admin.from("admin_accounts").select("*").eq("id", id).maybeSingle();
        if (!record) throw new Error("Administrator not found");
        if (String(record.email || "").toLowerCase() === email) throw new Error("You can't remove your own access");
        await admin.from("admin_accounts").delete().eq("id", id);
        return { ok: true };
      }

      case "getDraft":
        return { draft: await latest("app_config_draft") };

      case "saveDraft": {
        const config = body.config;
        if (!config || typeof config !== "object") throw new Error("config is required");
        return { draft: await saveSingleton("app_config_draft", { config, updated_by: email }) };
      }

      case "publishDraft": {
        const draft = await latest("app_config_draft");
        if (!draft?.config) throw new Error("Nothing to publish yet");
        const published = await saveSingleton("app_config", {
          config: draft.config,
          published_at: new Date().toISOString(),
          published_by: email,
        });
        return { published };
      }

      case "discardDraft": {
        const published = await latest("app_config");
        const draft = await latest("app_config_draft");
        if (!published?.config) {
          if (draft) await admin.from("app_config_draft").delete().eq("id", draft.id);
          return { ok: true, draft: null };
        }
        return { ok: true, draft: await saveSingleton("app_config_draft", { config: published.config, updated_by: email }) };
      }

      case "analytics": {
        const [{ data: users }, { data: subs }, { data: results }] = await Promise.all([
          admin.from("profiles").select("id, email, full_name, created_date").order("created_date", { ascending: false }).limit(400),
          admin.from("subscriptions").select("*").order("created_date", { ascending: false }).limit(400),
          admin.from("test_results").select("id, marker_name, value, unit, status, attachment_url, created_date").order("created_date", { ascending: false }).limit(500),
        ]);
        const userList = users ?? [];
        const subList = subs ?? [];
        const resultList = results ?? [];

        const paid = subList.filter((s) => s.status === "active" && s.plan !== "trial");
        const trials = subList.filter((s) => s.status === "active" && s.plan === "trial");
        const revenue = subList.filter((s) => s.payment_status === "paid").reduce((sum, s) => sum + Number(s.amount_usd || 0), 0);
        const reports = new Set(resultList.filter((r) => r.attachment_url).map((r) => r.attachment_url)).size;

        const series: Array<{ date: string; label: string; results: number; users: number }> = [];
        for (let i = 13; i >= 0; i--) {
          const date = new Date(Date.now() - i * DAY).toISOString().slice(0, 10);
          series.push({ date, label: date.slice(5), results: 0, users: 0 });
        }
        const byDate = new Map(series.map((p) => [p.date, p]));
        for (const r of resultList) {
          const p = byDate.get(dayKey(r.created_date));
          if (p) p.results += 1;
        }
        for (const u of userList) {
          const p = byDate.get(dayKey(u.created_date));
          if (p) p.users += 1;
        }

        const statusCounts: Record<string, number> = { OPTIMAL: 0, SLIGHTLY_OUTSIDE: 0, NEEDS_ATTENTION: 0 };
        for (const r of resultList) {
          if (r.status && statusCounts[r.status] !== undefined) statusCounts[r.status] = (statusCounts[r.status] ?? 0) + 1;
        }

        const events: Array<{ id: string; type: string; title: string; detail: string; date: string }> = [];
        for (const u of userList.slice(0, 8)) {
          events.push({ id: `user-${u.id}`, type: "user", title: `${u.full_name || u.email || "New user"} registered`, detail: u.email || "", date: u.created_date });
        }
        for (const s of subList.slice(0, 8)) {
          events.push({ id: `sub-${s.id}`, type: "subscription", title: `Subscription · ${s.plan}`, detail: s.status || "", date: s.created_date });
        }
        for (const r of resultList.slice(0, 12)) {
          events.push({ id: `result-${r.id}`, type: "result", title: `${r.marker_name} · ${r.value}${r.unit ? " " + r.unit : ""}`, detail: r.status || "", date: r.created_date });
        }
        events.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

        const published = await latest("app_config");
        const draft = await latest("app_config_draft");
        const { count: adminCount } = await admin.from("admin_accounts").select("id", { count: "exact", head: true });

        return {
          totals: {
            users: userList.length,
            newUsers30: userList.filter((u) => withinDays(u.created_date, 30)).length,
            paidSubscribers: paid.length,
            trialUsers: trials.length,
            results: resultList.length,
            reports,
            revenue,
          },
          series,
          statusBreakdown: [
            { name: "OPTIMAL", value: statusCounts["OPTIMAL"] ?? 0 },
            { name: "SLIGHTLY_OUTSIDE", value: statusCounts["SLIGHTLY_OUTSIDE"] ?? 0 },
            { name: "NEEDS_ATTENTION", value: statusCounts["NEEDS_ATTENTION"] ?? 0 },
          ],
          recent: events.slice(0, 8),
          system: [
            { name: "Database", status: "operational", detail: `${resultList.length} results stored` },
            { name: "Accounts", status: "operational", detail: `${userList.length} users · ${adminCount ?? 0} admins` },
            {
              name: "Published content",
              status: published ? "operational" : "pending",
              detail: published?.published_at ? `Published ${dayKey(published.published_at)}` : "Using defaults",
            },
            {
              name: "Draft changes",
              status: draft?.config ? "pending" : "operational",
              detail: draft?.config ? `Saved by ${draft.updated_by || "admin"}` : "No unpublished changes",
            },
          ],
        };
      }

      // Standard reference ranges: the catalogue defaults used for manual entry
      // and as the report fallback. Defaults themselves are never changed here.
      case "saveRange":
      case "resetRange": {
        const { normalizeRangeInput, defaultRangeRow } = await import("@/lib/catalogue");
        const id = String(body.id || "");
        const { data: marker } = await admin.from("markers").select("*").eq("id", id).maybeSingle();
        if (!marker || !(marker as any).catalogue_key) throw new Error("Marker not found");
        let row: Record<string, unknown> | null;
        if (action === "resetRange") {
          row = defaultRangeRow(marker) ?? null;
        } else {
          const res = normalizeRangeInput(marker, body.range || {});
          if (!res.ok) throw new Error(res.error);
          row = res.row ?? null;
        }
        if (!row) throw new Error("This marker has no default range");
        const { data, error } = await admin.from("markers").update(row as never).eq("id", id).select().single();
        if (error) throw new Error(error.message);
        return { marker: data };
      }

      case "resetAllRanges": {
        const { defaultRangeRow } = await import("@/lib/catalogue");
        const { data: rows, error } = await admin.from("markers").select("*").not("catalogue_key", "is", null);
        if (error) throw new Error(error.message);
        let reset = 0;
        for (const marker of rows ?? []) {
          const row = defaultRangeRow(marker);
          if (!row) continue;
          const { error: updateError } = await admin.from("markers").update(row as never).eq("id", marker.id);
          if (updateError) throw new Error(updateError.message);
          reset++;
        }
        return { reset };
      }

      // Retest timing: the general knobs and the per-marker intervals the
      // "Plan retest" sheet suggests from.
      case "getRetest": {
        const [{ data: config }, { data: rows }] = await Promise.all([
          admin.from("retest_config").select("*").eq("id", "general").maybeSingle(),
          admin.from("retest_settings").select("*").order("marker_id")
        ]);
        return { config: config ?? null, settings: rows ?? [] };
      }

      case "saveRetestConfig": {
        const patch = body.range || {};
        const read = (key: string, minimum: number) => {
          const raw = patch[key];
          if (raw === "" || raw == null) return undefined;
          const n = Number(raw);
          if (!Number.isFinite(n) || n < minimum) throw new Error("Timing values must be whole numbers");
          return Math.round(n);
        };
        const { data: current } = await admin.from("retest_config").select("*").eq("id", "general").maybeSingle();
        const keep = (value: unknown, fallback: number) => Number(value ?? fallback);
        const row = {
          id: "general",
          default_interval_weeks_needs_attention: read("default_interval_weeks_needs_attention", 1) ?? keep(current?.default_interval_weeks_needs_attention, 4),
          default_interval_weeks_slightly_outside: read("default_interval_weeks_slightly_outside", 1) ?? keep(current?.default_interval_weeks_slightly_outside, 8),
          default_window_days: read("default_window_days", 1) ?? keep(current?.default_window_days, 5),
          minimum_weeks: read("minimum_weeks", 1) ?? keep(current?.minimum_weeks, 2),
          grouping_gap_days: read("grouping_gap_days", 0) ?? keep(current?.grouping_gap_days, 7),
          reminder_first_day_offset_days: read("reminder_first_day_offset_days", 0) ?? keep(current?.reminder_first_day_offset_days, 0),
          reminder_before_last_day_offset_days: read("reminder_before_last_day_offset_days", 0) ?? keep(current?.reminder_before_last_day_offset_days, 1)
        };
        const { data, error } = await admin
          .from("retest_config")
          .upsert(row, { onConflict: "id" })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return { config: data };
      }

      case "resetRetestConfig": {
        const { RETEST_APP_DEFAULTS } = await import("@/lib/retest");
        const row = {
          id: "general",
          default_interval_weeks_needs_attention: RETEST_APP_DEFAULTS.intervalWeeksNeedsAttention,
          default_interval_weeks_slightly_outside: RETEST_APP_DEFAULTS.intervalWeeksSlightlyOutside,
          default_window_days: RETEST_APP_DEFAULTS.windowDays,
          minimum_weeks: RETEST_APP_DEFAULTS.minimumWeeks,
          grouping_gap_days: RETEST_APP_DEFAULTS.groupingGapDays,
          reminder_first_day_offset_days: RETEST_APP_DEFAULTS.reminderFirstDayOffsetDays,
          reminder_before_last_day_offset_days: RETEST_APP_DEFAULTS.reminderBeforeLastDayOffsetDays
        };
        const { data, error } = await admin.from("retest_config").upsert(row, { onConflict: "id" }).select().single();
        if (error) throw new Error(error.message);
        return { config: data };
      }

      case "saveRetestInterval": {
        const id = String(body.id || "");
        const { data: marker } = await admin.from("markers").select("id, catalogue_key").eq("id", id).maybeSingle();
        if (!marker || !(marker as any).catalogue_key) throw new Error("Marker not found");
        const [{ data: existing }, { data: configRow }] = await Promise.all([
          admin.from("retest_settings").select("*").eq("marker_id", id).maybeSingle(),
          admin.from("retest_config").select("*").eq("id", "general").maybeSingle()
        ]);
        const patch = body.range || {};
        const { retestConfigFromRow } = await import("@/lib/retest");
        const general = retestConfigFromRow(configRow);
        const fallback = {
          interval_weeks_needs_attention: existing?.interval_weeks_needs_attention ?? general.intervalWeeksNeedsAttention,
          interval_weeks_slightly_outside: existing?.interval_weeks_slightly_outside ?? general.intervalWeeksSlightlyOutside,
          window_days: existing?.window_days ?? general.windowDays
        };
        const read = (key: string, whenMissing: number) => {
          const raw = patch[key];
          if (raw === "" || raw == null) return Math.round(Number(whenMissing));
          const n = Number(raw);
          if (!Number.isFinite(n) || n < 1) throw new Error("Weeks and days must be whole numbers of at least 1");
          return Math.round(n);
        };
        const row = {
          marker_id: id,
          interval_weeks_needs_attention: read("intervalWeeksNeedsAttention", fallback.interval_weeks_needs_attention),
          interval_weeks_slightly_outside: read("intervalWeeksSlightlyOutside", fallback.interval_weeks_slightly_outside),
          window_days: read("windowDays", fallback.window_days),
          default_interval_weeks_needs_attention: Number(
            existing?.default_interval_weeks_needs_attention ?? general.intervalWeeksNeedsAttention
          ),
          default_interval_weeks_slightly_outside: Number(
            existing?.default_interval_weeks_slightly_outside ?? general.intervalWeeksSlightlyOutside
          ),
          default_window_days: Number(existing?.default_window_days ?? general.windowDays)
        };
        const { data, error } = await admin
          .from("retest_settings")
          .upsert(row, { onConflict: "marker_id" })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return { setting: data };
      }

      case "resetRetestInterval": {
        const id = String(body.id || "");
        const { data: row } = await admin.from("retest_settings").select("*").eq("marker_id", id).maybeSingle();
        if (!row) throw new Error("This marker has no retest entry");
        const { data, error } = await admin
          .from("retest_settings")
          .update({
            interval_weeks_needs_attention: row.default_interval_weeks_needs_attention,
            interval_weeks_slightly_outside: row.default_interval_weeks_slightly_outside,
            window_days: row.default_window_days
          })
          .eq("marker_id", id)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return { setting: data };
      }

      case "resetAllRetestIntervals": {
        const { data: rows, error } = await admin.from("retest_settings").select("*");
        if (error) throw new Error(error.message);
        let reset = 0;
        for (const row of rows ?? []) {
          const { error: updateError } = await admin
            .from("retest_settings")
            .update({
              interval_weeks_needs_attention: row.default_interval_weeks_needs_attention,
              interval_weeks_slightly_outside: row.default_interval_weeks_slightly_outside,
              window_days: row.default_window_days
            })
            .eq("marker_id", row.marker_id);
          if (updateError) throw new Error(updateError.message);
          reset++;
        }
        return { reset };
      }

      default:
        throw new Error("Unknown action");
    }
  });
