import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  getDraft,
  saveDraft as saveDraftApi,
  publishDraft as publishApi,
  discardDraft as discardApi
} from "./adminClient";
import { normalizeConfig } from "./appConfigDefaults";
import { PREVIEW_DRAFT_KEY } from "./AppConfigContext";

const AdminDraftContext = createContext(null);

export function AdminDraftProvider({ children }) {
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [unpublished, setUnpublished] = useState(false);
  const [lastPublished, setLastPublished] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    getDraft().then(({ draft: record }) => {
      setDraft(normalizeConfig(record?.config || {}));
      if (record?.config) localStorage.setItem(PREVIEW_DRAFT_KEY, JSON.stringify(record.config));
    });
  }, []);

  // Draft changes are written to the database as they happen (debounced) and
  // mirrored to localStorage so the in-portal preview can show them.
  const persist = useCallback((next) => {
    localStorage.setItem(PREVIEW_DRAFT_KEY, JSON.stringify(next));
    setSaving(true);
    saveDraftApi(next)
      .then(() => setUnpublished(true))
      .finally(() => setSaving(false));
  }, []);

  const update = useCallback(
    (patch) => {
      setDraft((current) => {
        const next = { ...current, ...patch };
        clearTimeout(timer.current);
        timer.current = setTimeout(() => persist(next), 500);
        return next;
      });
    },
    [persist]
  );

  const publish = useCallback(async () => {
    const result = await publishApi();
    setUnpublished(false);
    setLastPublished(result?.published?.published_at || new Date().toISOString());
    return result;
  }, []);

  const discard = useCallback(async () => {
    clearTimeout(timer.current);
    const result = await discardApi();
    const next = normalizeConfig(result?.draft?.config || {});
    setDraft(next);
    localStorage.setItem(PREVIEW_DRAFT_KEY, JSON.stringify(result?.draft?.config || {}));
    setUnpublished(false);
  }, []);

  return (
    <AdminDraftContext.Provider value={{ draft, update, publish, discard, saving, unpublished, lastPublished }}>
      {children}
    </AdminDraftContext.Provider>
  );
}

export function useAdminDraft() {
  const context = useContext(AdminDraftContext);
  if (!context) throw new Error("useAdminDraft must be used inside AdminDraftProvider");
  return context;
}