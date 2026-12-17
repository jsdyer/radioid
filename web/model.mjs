// Only normalize for comparison. Keep the spelling and punctuation in the record.
const prefix = /^(?:CONTAINS\s+)?(?:IC|ISED)(?:\s+ID)?\s*(?::|#|\s)\s*/i;
export const clean = (text) =>
  text
    .trim()
    .toUpperCase()
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(prefix, '');
const fold = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
export function splitLabel(text) {
  const parts = clean(text).match(/^(\d{1,5}[A-Z]{0,2})\s*-\s*([A-Z0-9]{1,11})$/);
  return parts ? parts.slice(1) : null;
}
export function search(rows, query) {
  if (!query.trim()) return rows;
  const q = clean(query);
  const needle = fold(q);
  if (!needle) return [];
  // Never turn a partial or unfamiliar IC number into another product's ID.
  const parts = splitLabel(q);
  const byId = parts
    ? rows.filter((r) => r.id === parts.join('-'))
    : /^[A-Z0-9]+$/.test(q)
      ? rows.filter((r) => fold(r.id) === needle)
      : [];
  if (byId.length || prefix.test(query.trim())) return byId;
  const models = (r) => [r.model, ...(r.aliases || [])];
  const exact = rows.filter((r) => models(r).some((m) => fold(m) === needle));
  if (exact.length || /^\d{1,5}[A-Z]{0,2}\s*-/.test(q)) return exact;
  const words = q.split(/\s+/).map(fold).filter(Boolean);
  return rows.filter((r) =>
    words.every((word) =>
      [...r.id.split('-'), ...models(r), r.name, r.holder, r.hardware, r.kind].some(
        (v) => v && fold(v).includes(word),
      ),
    ),
  );
}
export const key = (row) => row.id + '/' + row.model;
export function groups(ranges) {
  return [2, 5]
    .map((ghz) => ranges.filter(([lo]) => Math.floor(lo / 1000) === ghz))
    .filter((g) => g.length);
}
