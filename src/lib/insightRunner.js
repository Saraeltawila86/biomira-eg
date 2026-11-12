import { api } from "@/api/client";
import { loadMarkers } from "@/lib/catalogueClient";
import { generateCollectiveInsights } from "@/lib/insightCache";

const LOCK_KEY = "biomira_insight_run_at";
const LOCK_TTL_MS = 3 * 60 * 1000;
const MERGE_WINDOW_MS = 30000;
const LANG_KEY = "instahealth_lang";

let status = "idle"; // idle | generating | ready | error
let running = null;
let queued = null;
let lastFinishedAt = 0;
let rerun = false;
const listeners = new Set();

function setStatus(next) {
  status = next;
  listeners.forEach((listener) => listener(status));
}

export function getInsightStatus() {
  return status;
}

export function subscribeInsightStatus(listener) {
  listeners.add(listener);
  listener(status);
  return () => listeners.delete(listener);
}

/** Called after a manual generation so the screen stops reporting a background failure. */
export function resetInsightStatus() {
  if (!running && !queued) setStatus("idle");
}

function lockIsFree() {
  const last = Number(localStorage.getItem(LOCK_KEY) || 0);
  return !last || Date.now() - last > LOCK_TTL_MS;
}

async function loadInputs(me) {
  const [markers, page] = await Promise.all([
    loadMarkers(),
    api.entities.TestResult.filter({ created_by_id: me.id }, { sort: "-test_date", limit: 1000 })
  ]);
  return {
    markers,
    results: page.items || [],
    lang: localStorage.getItem(LANG_KEY) || "en",
    profile: { date_of_birth: me.date_of_birth || null, gender: me.gender || null }
  };
}

async function run() {
  if (running) return running;
  const me = await api.auth.me().catch(() => null);
  if (!me?.id) return null;
  // Another tab is already generating for this user.
  if (!lockIsFree()) return null;

  localStorage.setItem(LOCK_KEY, String(Date.now()));
  setStatus("generating");

  running = (async () => {
    try {
      const inputs = await loadInputs(me);
      if (!inputs.results.length) {
        setStatus("idle");
        return;
      }
      await generateCollectiveInsights(inputs);
      setStatus("ready");
    } catch {
      // Previous insights stay stored; the screen offers a manual retry.
      setStatus("error");
    } finally {
      running = null;
      localStorage.removeItem(LOCK_KEY);
      lastFinishedAt = Date.now();
      if (rerun) {
        rerun = false;
        requestInsightGeneration();
      }
    }
  })();

  return running;
}

/**
 * Fired once per successful save. Runs in the background, never in parallel,
 * and merges saves that land close together into a single generation.
 */
export function requestInsightGeneration() {
  if (running) {
    // A save arrived while generating: fold it into one follow-up run.
    rerun = true;
    return;
  }
  if (queued) return;

  const elapsed = Date.now() - lastFinishedAt;
  if (lastFinishedAt && elapsed < MERGE_WINDOW_MS) {
    setStatus("generating");
    queued = setTimeout(() => {
      queued = null;
      run();
    }, MERGE_WINDOW_MS - elapsed);
    return;
  }
  run();
}