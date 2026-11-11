// Finds the visitor's country from their internet connection (IP address).
// The hosting edge usually tells us directly; otherwise we look the IP up.

const VALID = /^[A-Z]{2}$/;
const cache = new Map<string, { country: string | null; at: number }>();
const CACHE_MS = 6 * 60 * 60 * 1000;

export function cleanCountry(raw: unknown): string | null {
  const code = String(raw || "").trim().toUpperCase();
  return VALID.test(code) && code !== "XX" && code !== "T1" ? code : null;
}

export function firstPublicIp(header: string | undefined | null): string | null {
  for (const part of String(header || "").split(",")) {
    const ip = part.trim();
    if (!ip) continue;
    if (/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80)/i.test(ip)) continue;
    return ip;
  }
  return null;
}

async function lookup(url: string, pick: (j: any) => unknown): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500), headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return cleanCountry(pick(await res.json()));
  } catch {
    return null;
  }
}

export async function countryForIp(ip: string): Promise<string | null> {
  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.country;
  const country =
    (await lookup(`https://api.country.is/${encodeURIComponent(ip)}`, (j) => j?.country)) ||
    (await lookup(`https://ipwho.is/${encodeURIComponent(ip)}?fields=country_code`, (j) => j?.country_code));
  cache.set(ip, { country, at: Date.now() });
  return country;
}
