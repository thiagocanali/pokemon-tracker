export type PokemonLookup = { kind: "empty" } | { kind: "invalid" } | { kind: "dex"; dexNumber: number } | { kind: "name"; query: string };
/** Parse the search without conflating GO forms with PokéAPI resource IDs. */
export function parsePokemonLookup(input: string): PokemonLookup {
  const term = input.trim().replace(/^#/, "").trim();
  if (!term) return { kind: "empty" };
  if (/^\d+$/.test(term)) {
    const dexNumber = Number(term);
    return Number.isSafeInteger(dexNumber) && dexNumber > 0 ? { kind: "dex", dexNumber } : { kind: "invalid" };
  }
  return { kind: "name", query: term };
}
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
/** Reject partial, malformed or mismatched GO move joins before accepting a cached snapshot. */
export function isValidCompatibleMoves<T extends { move_id: string; event_limited: boolean; learn_method: string | null; moves: { id: string; category: string } | null }>(value: unknown): value is T[] {
  if (!Array.isArray(value)) return false;
  return value.every((row: unknown) => {
    if (!isRecord(row) || typeof row.move_id !== "string" || typeof row.event_limited !== "boolean"
      || (row.learn_method !== null && typeof row.learn_method !== "string") || !isRecord(row.moves)) return false;
    const move = row.moves;
    return move.id === row.move_id && typeof move.slug === "string" && isRecord(move.names)
      && typeof move.type_id === "string" && (move.category === "fast" || move.category === "charged")
      && typeof move.source_id === "string" && typeof move.source_url === "string"
      && typeof move.collected_at === "string";
  });
}
