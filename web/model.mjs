// Only normalize for comparison. Keep the spelling and punctuation in the record.
export const clean = (text) =>
  text
    .trim()
    .toUpperCase()
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/^(?:CONTAINS\s+)?IC\s*(?::|#|\s)\s*/, '');
const fold = (text) => clean(text).replace(/[^A-Z0-9]/g, '');
export function splitLabel(text) {
  const parts = clean(text).match(/^(\d{1,5}[A-Z]?)\s*-\s*([A-Z0-9]{1,11})$/);
  return parts ? parts.slice(1) : null;
}
export function search(rows, query) {
  const q = clean(query);
  if (!q) return rows;
  if (!fold(q)) return [];
  const exact = rows.filter(
    (r) => fold(r.id) === fold(q) || fold(r.model) === fold(q),
  );
  if (exact.length) return exact;
  return rows.filter((r) =>
    q
      .split(/\s+/)
      .every((word) =>
        [r.id, r.model, r.name, r.holder, r.hardware, r.kind].some(
          (v) => v && fold(v).includes(fold(word)),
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
