export const SITE_NAME = "Biomira";
export const CANONICAL_ORIGIN = "https://biomira-eg.com";
export const INDEXABLE_PATHS = ["/", "/terms", "/privacy"] as const;

export function searchPolicy(path?: string) {
  const indexable = INDEXABLE_PATHS.some((publicPath) => publicPath === path);
  return {
    meta: [
      { name: "robots", content: indexable ? "index, follow" : "noindex, follow" },
      ...(indexable ? [{ property: "og:url", content: `${CANONICAL_ORIGIN}${path}` }] : []),
    ],
    links: indexable ? [{ rel: "canonical", href: `${CANONICAL_ORIGIN}${path}` }] : [],
  };
}

/** Per-page head tags: unique title and description plus Open Graph / Twitter basics. */
export function pageHead(title: string, description: string, path?: string) {
  const fullTitle = title === SITE_NAME ? SITE_NAME : `${title} · ${SITE_NAME}`;
  const policy = searchPolicy(path);
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      ...policy.meta,
    ],
    links: policy.links,
  };
}
