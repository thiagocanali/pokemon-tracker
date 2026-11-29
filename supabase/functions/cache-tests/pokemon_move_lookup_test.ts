import { isValidCompatibleMoves, parsePokemonLookup } from "../../../src/data/pokemonMoveLookup.ts";
function expect(condition: boolean, reason: string) { if (!condition) throw new Error(reason); }
Deno.test("MOVES search parses name and National Dex safely", () => {
  const dex = parsePokemonLookup(" #0384 ");
  expect(dex.kind === "dex" && dex.dexNumber === 384, "Dex 384");
  const name = parsePokemonLookup(" Rayquaza ");
  expect(name.kind === "name" && name.query === "Rayquaza", "Name");
  expect(parsePokemonLookup("0").kind === "invalid", "Invalid dex zero");
  expect(parsePokemonLookup("999999999999999999").kind === "invalid", "Reject unsafe integer");
  expect(parsePokemonLookup(" ").kind === "empty", "Empty search");
});
Deno.test("MOVES validates only consistent synthetic GO move relationships", () => {
  const row = { move_id: "synthetic-fast", learn_method: null, event_limited: false,
    moves: { id: "synthetic-fast", slug: "synthetic-fast", names: { en: "Synthetic Test Move" },
      type_id: "dragon", category: "fast", source_id: "synthetic",
      source_url: "https://example.test/source", collected_at: "2026-01-01T00:00:00Z" } };
  expect(isValidCompatibleMoves([row]), "Valid join");
  expect(isValidCompatibleMoves([]), "Empty collection");
  expect(!isValidCompatibleMoves({value:[row]}), "Reject object");
  expect(!isValidCompatibleMoves([{...row,move_id:"wrong"}]), "Reject mismatched ID");
  expect(!isValidCompatibleMoves([{...row,moves:null}]), "Reject missing join");
  expect(!isValidCompatibleMoves([{...row,moves:{...row.moves,category:"unknown"}}]), "Reject category");
  expect(!isValidCompatibleMoves([{...row,event_limited:"false"}]), "Reject event flag");
});
