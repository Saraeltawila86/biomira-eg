// Data, auth, file and function access for the migrated Biomira screens.
// It keeps the call shapes the screens were written against
// (api.entities.X.filter(...), api.auth.me(), api.functions.invoke(...)) but
// everything now runs on Lovable Cloud: tables with row-level security,
// Cloud auth, private storage and server functions.
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { extractLabResults, generateCollectiveInsights, generateHealthInsights } from "@/lib/functions/ai.functions";
import { createXPayCheckout, ensureSubscription, getExchangeRates, getVisitorCountry, syncXPayTransaction } from "@/lib/functions/billing.functions";
import { adminApi } from "@/lib/functions/admin.functions";
import { requestPasswordReset } from "@/lib/functions/account.functions";
import { deleteUploadedReport, removeDuplicateForReplacement, resolveDuplicateResult } from "@/lib/functions/reports.functions";
import { adminComplianceSummary, cancelAccountDeletion, exportMyData, requestAccountDeletion, signOutAllDevices } from "@/lib/functions/privacy.functions";
import { APP_VERSION, CONSENTS, CONSENT_VERSION } from "@/lib/consents";

const BUCKET = "lab-reports";
export const OAUTH_RETURN_KEY = "biomira_oauth_return_to";

// Entity -> table, with the writable columns of each table.
const ENTITIES = {
  Marker: {
    table: "markers",
    columns: ["name", "name_ar", "subtitle", "category", "subcategory", "group_key", "family_key", "marker_form", "unit", "aliases", "alt_units", "sex_specific", "applies_to", "male_lower", "male_upper", "female_lower", "female_upper", "optimal_lower", "optimal_upper", "suboptimal_lower", "suboptimal_upper", "icon", "icon_bg", "icon_color", "display_order", "good_direction"],
  },
  TestResult: {
    table: "test_results",
    owned: true,
    columns: ["marker_id", "marker_name", "subtitle", "category", "subcategory", "value", "unit", "printed_value", "printed_unit", "unit_note", "lab_comment", "test_date", "test_time", "time_of_day", "context_tag", "status", "source", "laboratory_name", "notes", "lower_limit", "upper_limit", "reference_type", "reference_label", "category_used", "full_reference_text", "reference_uncertain", "reference_range", "reference_categories", "uncertain", "range_source", "attachment_url", "reference_lower", "reference_upper", "reference_tiers", "tier_label"],
  },
  TestReminder: {
    table: "test_reminders",
    owned: true,
    ownerScoped: true,
    columns: ["marker_name", "test_date", "test_time", "status", "status_label", "kind", "start_date", "end_date", "title", "description", "parent_event_id"],
  },
  RetestConfig: {
    table: "retest_config",
    columns: ["default_interval_weeks_needs_attention", "default_interval_weeks_slightly_outside", "default_window_days", "minimum_weeks", "grouping_gap_days", "reminder_first_day_offset_days", "reminder_before_last_day_offset_days", "reminder_week_before_offset_days", "reminder_time"],
  },
  RetestSetting: {
    table: "retest_settings",
    columns: ["marker_id", "interval_weeks_needs_attention", "interval_weeks_slightly_outside", "window_days", "default_interval_weeks_needs_attention", "default_interval_weeks_slightly_outside", "default_window_days"],
  },
  RetestPackageItem: {
    table: "retest_package_items",
    owned: true,
    ownerScoped: true,
    columns: ["event_id", "marker_id", "marker_name", "status", "value", "unit", "state", "done_result_id", "done_date"],
  },
  Insight: {
    table: "insights",
    owned: true,
    ownerScoped: true,
    columns: ["scope", "marker_id", "input_fingerprint", "payload", "generated_at", "language"],
  },
  TermsAcceptance: {
    table: "terms_acceptances",
    owned: true,
    columns: ["user_id", "user_email", "version", "accepted_at", "language"],
  },
  Subscription: { table: "subscriptions", columns: [] },
  AppConfig: { table: "app_config", columns: [] },
};

const NUMERIC_EMPTY_TO_NULL = new Set(["value", "printed_value", "lower_limit", "upper_limit", "optimal_lower", "optimal_upper", "suboptimal_lower", "suboptimal_upper", "reference_lower", "reference_upper", "display_order"]);
const DATE_COLUMNS = new Set(["test_date", "date_of_birth", "started_date", "ends_date"]);

function apiError(message, status) {
  const err = new Error(message || "Request failed");
  err.status = status;
  return err;
}

function pick(def, data) {
  const row = {};
  for (const key of def.columns) {
    if (!(key in (data || {}))) continue;
    let value = data[key];
    if (value === "" && (NUMERIC_EMPTY_TO_NULL.has(key) || DATE_COLUMNS.has(key))) value = null;
    if (value === undefined) continue;
    row[key] = value;
  }
  return row;
}

async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id || null;
}

function applySort(query, sort) {
  if (!sort || typeof sort !== "string") return query;
  const desc = sort.startsWith("-");
  const column = desc ? sort.slice(1) : sort;
  return query.order(column, { ascending: !desc, nullsFirst: false });
}

function applyFilters(query, filters) {
  for (const [key, value] of Object.entries(filters || {})) {
    if (value === undefined) continue;
    if (value === null) query = query.is(key, null);
    else if (Array.isArray(value)) query = query.in(key, value);
    else if (typeof value === "object" && ("$gte" in value || "$lte" in value)) {
      // Date ranges, e.g. { test_date: { $gte: "2026-11-01", $lte: "2026-12-31" } }.
      if (value.$gte !== undefined) query = query.gte(key, value.$gte);
      if (value.$lte !== undefined) query = query.lte(key, value.$lte);
    }
    else query = query.eq(key, value);
  }
  return query;
}

function makeEntity(name) {
  const def = ENTITIES[name];
  const table = () => supabase.from(def.table);

  async function run(filters, sort, limit, skip) {
    let query = table().select("*");
    const scoped = { ...(filters || {}) };
    if (def.ownerScoped && scoped.created_by_id === undefined) {
      const uid = await currentUserId();
      if (!uid) return [];
      scoped.created_by_id = uid;
    }
    query = applyFilters(query, scoped);
    query = applySort(query, sort);
    if (limit) {
      const from = skip || 0;
      query = query.range(from, from + Number(limit) - 1);
    }
    const { data, error } = await query;
    if (error) throw apiError(error.message, 400);
    return data || [];
  }

  return {
    async list(sort, limit, skip) {
      return run({}, sort, limit, skip);
    },
    async filter(filters, sortOrOptions, limit, skip) {
      if (sortOrOptions && typeof sortOrOptions === "object") {
        const items = await run(filters, sortOrOptions.sort, sortOrOptions.limit, sortOrOptions.skip);
        return { items, total: items.length };
      }
      return run(filters, sortOrOptions, limit, skip);
    },
    async get(id) {
      const { data, error } = await table().select("*").eq("id", id).maybeSingle();
      if (error) throw apiError(error.message, 400);
      if (!data) throw apiError("Not found", 404);
      return data;
    },
    async create(data) {
      const row = pick(def, data);
      if (def.owned) {
        const { data: session } = await supabase.auth.getSession();
        if (!session.session) throw apiError("Please sign in first.", 401);
        row.created_by_id = session.session.user.id;
        row.created_by = session.session.user.email || null;
      }
      const { data: created, error } = await table().insert(row).select().single();
      if (error) throw apiError(error.message, 400);
      return created;
    },
    async bulkCreate(list) {
      const { data: session } = await supabase.auth.getSession();
      const rows = (list || []).map((item) => {
        const row = pick(def, item);
        if (def.owned && session.session) {
          row.created_by_id = session.session.user.id;
          row.created_by = session.session.user.email || null;
        }
        return row;
      });
      if (!rows.length) return [];
      const { data, error } = await table().insert(rows).select();
      if (error) throw apiError(error.message, 400);
      return data || [];
    },
    async update(id, data) {
      const { data: updated, error } = await table().update(pick(def, data)).eq("id", id).select().single();
      if (error) throw apiError(error.message, 400);
      return updated;
    },
    async delete(id) {
      const { error } = await table().delete().eq("id", id);
      if (error) throw apiError(error.message, 400);
      return { success: true };
    },
    async deleteMany(filters) {
      const { error } = await applyFilters(table().delete(), filters);
      if (error) throw apiError(error.message, 400);
      return { success: true };
    },
    // Live updates; row-level security limits events to rows the user may read.
    subscribe(callback) {
      const channel = supabase
        .channel(`${def.table}-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: def.table }, (payload) => {
          const type = payload.eventType === "INSERT" ? "create" : payload.eventType === "UPDATE" ? "update" : "delete";
          const data = type === "delete" ? payload.old : payload.new;
          callback({ type, id: data?.id, data });
        })
        .subscribe();
      return () => {
        supabase.removeChannel(channel);
      };
    },
  };
}

const entities = Object.fromEntries(Object.keys(ENTITIES).map((name) => [name, makeEntity(name)]));

// ------------------------------------------------------------------ auth

const PROFILE_COLUMNS = ["full_name", "language", "currency", "date_of_birth", "gender"];

async function me() {
  const { data: sessionData } = await supabase.auth.getSession();
  const authUser = sessionData.session?.user;
  if (!authUser) throw apiError("Not signed in", 401);
  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", authUser.id),
  ]);
  const isAdmin = (roles || []).some((r) => r.role === "admin");
  return {
    id: authUser.id,
    email: authUser.email || profile?.email || "",
    full_name: profile?.full_name || authUser.user_metadata?.full_name || authUser.user_metadata?.name || "",
    role: isAdmin ? "admin" : "user",
    language: profile?.language || null,
    currency: profile?.currency || null,
    date_of_birth: profile?.date_of_birth || null,
    gender: profile?.gender || null,
    created_date: profile?.created_date || authUser.created_at,
  };
}

function rememberReturnTo(returnTo) {
  try {
    const path = typeof returnTo === "string" && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";
    sessionStorage.setItem(OAUTH_RETURN_KEY, path);
  } catch {
    /* storage unavailable */
  }
}

const auth = {
  me,
  async isAuthenticated() {
    const { data } = await supabase.auth.getSession();
    return !!data.session;
  },
  async updateMe(patch) {
    const uid = await currentUserId();
    if (!uid) throw apiError("Not signed in", 401);
    const row = {};
    for (const key of PROFILE_COLUMNS) {
      if (patch && key in patch) row[key] = patch[key] === "" ? null : patch[key];
    }
    const { error } = await supabase.from("profiles").update(row).eq("id", uid);
    if (error) throw apiError(error.message, 400);
    return me();
  },
  async logout(redirectUrl) {
    await supabase.auth.signOut();
    if (typeof redirectUrl === "string") window.location.href = "/login";
    else window.location.reload();
  },
  async loginViaEmailPassword(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    const device = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "mobile" : "desktop";
    supabase.rpc("log_audit", { _action: error ? "sign_in_failed" : "sign_in", _device: device }).then(() => {}, () => {});
    if (error) {
      const message = /invalid login credentials/i.test(error.message)
        ? "Invalid email or password"
        : /email not confirmed/i.test(error.message)
          ? "Please confirm your email first — check your inbox for the verification link."
          : error.message;
      throw apiError(message, 401);
    }
    await supabase.rpc("claim_my_legacy_account").then(() => null, () => null);
    return data;
  },
  async register({ email, password, data, returnTo }) {
    const redirect = `${window.location.origin}${typeof returnTo === "string" && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/"}`;
    const { data: result, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirect, data: data || {} },
    });
    if (error) throw apiError(error.message, 400);
    return result;
  },
  async verifyOtp({ email, otpCode }) {
    const { data, error } = await supabase.auth.verifyOtp({ email, token: otpCode, type: "signup" });
    if (error) throw apiError(error.message, 400);
    return { access_token: data.session?.access_token || null };
  },
  async resendOtp(email) {
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: window.location.origin } });
    if (error) throw apiError(error.message, 400);
  },
  async resetPasswordRequest(email) {
    await requestPasswordReset({ data: { email, redirectTo: `${window.location.origin}/reset-password` } });
  },
  async resetPassword({ newPassword }) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw apiError(error.message, 400);
    await supabase.rpc("claim_my_legacy_account").then(() => null, () => null);
  },
  async loginWithProvider(provider, returnTo) {
    rememberReturnTo(returnTo);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result?.error) throw apiError(result.error.message || "Sign-in failed", 400);
    if (result?.redirected) return;
    await supabase.rpc("claim_my_legacy_account").then(() => null, () => null);
    const target = sessionStorage.getItem(OAUTH_RETURN_KEY) || "/";
    sessionStorage.removeItem(OAUTH_RETURN_KEY);
    window.location.href = target;
  },
  setToken() {
    /* sessions are managed by Lovable Cloud auth */
  },
  redirectToLogin(returnTo) {
    let path = "/";
    try {
      const url = new URL(returnTo || "/", window.location.origin);
      if (url.origin === window.location.origin) path = url.pathname + url.search;
    } catch {
      /* keep "/" */
    }
    window.location.href = `/login?returnTo=${encodeURIComponent(path)}`;
  },
};

// ------------------------------------------------------------- functions

const FUNCTIONS = {
  extractLabResults: (payload) => extractLabResults({ data: payload }),
  generateHealthInsights: (payload) => generateHealthInsights({ data: payload }),
  generateCollectiveInsights: (payload) => generateCollectiveInsights({ data: payload }),
  getExchangeRates: () => getExchangeRates(),
  getVisitorCountry: () => getVisitorCountry(),
  ensureSubscription: () => ensureSubscription(),
  createXPayCheckout: (payload) => createXPayCheckout({ data: payload }),
  syncXPayTransaction: (payload) => syncXPayTransaction({ data: payload }),
  adminApi: (payload) => adminApi({ data: payload }),
  deleteUploadedReport: (payload) => deleteUploadedReport({ data: payload }),
  resolveDuplicateResult: (payload) => resolveDuplicateResult({ data: payload }),
  removeDuplicateForReplacement: (payload) => removeDuplicateForReplacement({ data: payload }),
};

const functions = {
  async invoke(name, payload = {}) {
    const fn = FUNCTIONS[name];
    if (!fn) throw apiError(`Unknown function ${name}`, 404);
    const data = await fn(payload);
    return { data };
  },
};

// ----------------------------------------------------------------- files

const ALLOWED_UPLOAD_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

// Re-draws JPG/PNG/WebP photos so location (GPS) and other EXIF data are removed
// before the file ever leaves the phone.
async function stripImageMetadata(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || typeof createImageBitmap !== "function") return file;
  try {
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    canvas.getContext("2d").drawImage(bmp, 0, 0);
    const blob = await new Promise((r) => canvas.toBlob(r, file.type, 0.92));
    return blob ? new File([blob], file.name, { type: file.type }) : file;
  } catch {
    return file;
  }
}

async function uploadToStorage(rawFile) {
  const uid = await currentUserId();
  if (!uid) throw apiError("Please sign in first.", 401);
  if (rawFile.type && !ALLOWED_UPLOAD_TYPES.includes(rawFile.type)) throw apiError("Only PDF, JPG, PNG, WebP or HEIC files are allowed.", 400);
  if (rawFile.size > MAX_UPLOAD_BYTES) throw apiError("This file is larger than 15 MB.", 400);
  const file = await stripImageMetadata(rawFile);
  const safeName = String(file.name || "report").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw apiError(error.message, 400);
  return `${BUCKET}/${path}`;
}

const integrations = {
  Core: {
    // Lab reports are medical documents, so every upload stays private and is
    // opened through a short-lived signed link.
    async UploadPrivateFile({ file }) {
      return { file_uri: await uploadToStorage(file) };
    },
    async UploadPublicFile({ file }) {
      return { file_url: await uploadToStorage(file) };
    },
    async CreateFileSignedUrl({ file_uri, expires_in = 3600 }) {
      const path = String(file_uri || "").startsWith(`${BUCKET}/`) ? String(file_uri).slice(BUCKET.length + 1) : String(file_uri || "");
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expires_in);
      if (error || !data?.signedUrl) throw apiError(error?.message || "File not found", 404);
      return { signed_url: data.signedUrl };
    },
  },
};

// ----------------------------------------------------------------- privacy

const privacy = {
  async consents() {
    const uid = await currentUserId();
    if (!uid) return [];
    const { data, error } = await supabase.from("consent_records").select("*").eq("user_id", uid).order("created_at", { ascending: false });
    if (error) throw apiError(error.message, 400);
    return data || [];
  },
  /** Appends one record per choice; records are never edited or removed. */
  async recordConsents(choices, lang) {
    const uid = await currentUserId();
    if (!uid) throw apiError("Please sign in first.", 401);
    const rows = Object.entries(choices).map(([type, granted]) => {
      const def = CONSENTS.find((c) => c.type === type);
      return {
        user_id: uid, consent_type: type, status: granted ? "granted" : "withdrawn",
        version: CONSENT_VERSION, language: lang === "ar" ? "ar" : "en", app_version: APP_VERSION,
        text_shown: def ? [lang === "ar" ? def.introAr : def.introEn, lang === "ar" ? def.ar : def.en].filter(Boolean).join("\n") : type,
      };
    });
    const { error } = await supabase.from("consent_records").insert(rows);
    if (error) throw apiError(error.message, 400);
    supabase.rpc("log_audit", { _action: "consent_change", _detail: rows.map((r) => `${r.consent_type}:${r.status}`).join(",") }).then(() => {}, () => {});
  },
  async pendingDeletion() {
    const uid = await currentUserId();
    if (!uid) return null;
    const { data } = await supabase.from("account_deletions").select("*").eq("user_id", uid).eq("status", "pending").maybeSingle();
    return data || null;
  },
  async submitRequest(request_type, message) {
    const { data: s } = await supabase.auth.getSession();
    const u = s.session?.user;
    if (!u) throw apiError("Please sign in first.", 401);
    const { error } = await supabase.from("privacy_requests").insert({ user_id: u.id, user_email: u.email, request_type, message: String(message).slice(0, 2000) });
    if (error) throw apiError(error.message, 400);
  },
  async reauthenticate(password) {
    const { data: s } = await supabase.auth.getSession();
    const email = s.session?.user?.email;
    if (!email) throw apiError("Please sign in first.", 401);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw apiError("Password is not correct.", 401);
  },
  async isPasswordAccount() {
    const { data } = await supabase.auth.getUser();
    return (data.user?.identities || []).some((i) => i.provider === "email");
  },
  exportData: () => exportMyData(),
  // Privacy activity log entry; never pass health values in `detail`.
  logAudit: (action, detail) =>
    supabase.rpc("log_audit", { _action: action, _detail: detail ?? null }).then(() => {}, () => {}),
  requestDeletion: () => requestAccountDeletion({ data: { confirm: "DELETE" } }),
  cancelDeletion: () => cancelAccountDeletion(),
  signOutAll: async () => {
    await signOutAllDevices();
    await supabase.auth.signOut({ scope: "local" });
  },
  adminSummary: () => adminComplianceSummary(),
  async updateRequest(id, status, admin_note) {
    const { error } = await supabase.from("privacy_requests").update({ status, admin_note, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw apiError(error.message, 400);
  },
  async addIncident(row) {
    const { error } = await supabase.from("incidents").insert(row);
    if (error) throw apiError(error.message, 400);
  },
};

export const api = { entities, auth, functions, integrations, privacy };
