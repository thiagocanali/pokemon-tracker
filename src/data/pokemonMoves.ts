import { supabase } from "../lib/supabase";
import { readPersistentCache, writePersistentCache } from "./cache/indexedDb";
import { isCacheFresh } from "./cache/freshness";
import type { MoveRow } from "./moves";

export type CompatibleMove = {
  move_id: string;
  learn_method: string | null;
  event_limited: boolean;
  moves: MoveRow | null;
};

export async function getPokemonMoves(formId: string): Promise<{
  data: CompatibleMove[];
  status: "fresh" | "cached" | "offline";
  cachedAt: string;
}> {
  if (!formId.trim()) throw new Error("Forma inválida.");
  const key = "pokego:form-moves:v1:" + formId;
  const cachedEntry = await readPersistentCache<CompatibleMove[]>(key);
  const cached = cachedEntry && Array.isArray(cachedEntry.value) && cachedEntry.value.every(row => row?.moves?.id === row.move_id && (row.moves.category === "fast" || row.moves.category === "charged")) ? cachedEntry : null;
  if (cached && isCacheFresh(cached.cachedAt, 3600000)) {
    return { data: cached.value, status: "cached", cachedAt: cached.cachedAt };
  }
  try {
    if (!supabase) throw new Error("Banco indisponível.");
    const { data, error } = await supabase.from("pokemon_moves")
      .select("move_id,learn_method,event_limited,moves(id,slug,names,type_id,category,pve_damage,pve_energy_delta,pve_duration_ms,pvp_damage,pvp_energy_delta,pvp_duration_turns,source_id,source_url,collected_at,source_updated_at,data_version,pokemon_types(names),data_sources(name))")
      .eq("form_id", formId).order("move_id").order("event_limited");
    if (error) throw error;
    const rows = (data ?? []) as unknown as CompatibleMove[];
    if (rows.some(row => !row.moves || row.moves.id !== row.move_id || (row.moves.category !== "fast" && row.moves.category !== "charged"))) throw new Error("Relações de movimentos incompletas.");
    if (!rows.length && cached?.value.length) throw new Error("Consulta vazia; preservando cache anterior.");
    const cachedAt = new Date().toISOString();
    if (rows.length) await writePersistentCache(key, rows);
    return { data: rows, status: "fresh", cachedAt };
  } catch (error) {
    if (cached) return { data: cached.value, status: "offline", cachedAt: cached.cachedAt };
    throw error;
  }
}
