import { api } from "@/api/client";

/** Every saved result, paged so long histories are never truncated at 1,000 rows. */
export async function loadAllSavedResults(userId) {
  const rows = [];
  for (let skip = 0; skip < 100000; skip += 1000) {
    const page = await api.entities.TestResult.filter(
      { created_by_id: userId },
      { sort: "-test_date", limit: 1000, skip }
    );
    const items = page.items || [];
    rows.push(...items);
    if (items.length < 1000) break;
  }
  return rows;
}
