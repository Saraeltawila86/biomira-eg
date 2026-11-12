import { api } from "@/api/client";

async function call(action, payload = {}) {
  const response = await api.functions.invoke("adminApi", { action, ...payload });
  const data = response?.data || {};
  if (data.error) throw new Error(data.error);
  return data;
}

export const adminSession = () => call("session");

export const listAdmins = () => call("listAccounts");
export const saveAdmin = (account) => call("saveAccount", { account });
export const deleteAdmin = (id) => call("deleteAccount", { id });

export const getDraft = () => call("getDraft");
export const saveDraft = (config) => call("saveDraft", { config });
export const publishDraft = () => call("publishDraft");
export const discardDraft = () => call("discardDraft");

export const getAnalytics = () => call("analytics");
export const saveStandardRange = (id, range) => call("saveRange", { id, range });
export const resetStandardRange = (id) => call("resetRange", { id });
export const resetAllStandardRanges = () => call("resetAllRanges");

export const getRetestRules = () => call("getRetest");
export const saveRetestConfig = (range) => call("saveRetestConfig", { range });
export const resetRetestConfig = () => call("resetRetestConfig");
export const saveRetestInterval = (id, range) => call("saveRetestInterval", { id, range });
export const resetRetestInterval = (id) => call("resetRetestInterval", { id });
export const resetAllRetestIntervals = () => call("resetAllRetestIntervals");
