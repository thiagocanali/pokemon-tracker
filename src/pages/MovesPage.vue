<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import PokemonMovesLookup from "../components/PokemonMovesLookup.vue";
import { getMovesCatalog, type MoveRow } from "../data/moves";
import { formatSourceDate, formatSourceRecordCount, formatSourceStatus, getDataSourceHealth, type DataSourceHealth } from "../data/health";
import { formatCollectedAt, formatSourceUpdatedAt, formatDataVersion, formatSourceName } from "../data/provenance";

const moves = ref<MoveRow[]>([]);
const sources = ref<DataSourceHealth[]>([]);
const loading = ref(true);
const error = ref("");
const cacheNotice = ref("");
const sourceHealthError = ref("");
const sourceFreshnessNotice = ref("");
const query = ref("");
const category = ref("all");
const filteredMoves = computed(() => moves.value.filter((move) => {
  const label = move.names?.["pt-BR"] || move.names?.en || move.slug;
  const matchesQuery = `${label} ${move.slug} ${move.type_id}`.toLowerCase().includes(query.value.trim().toLowerCase());
  return matchesQuery && (category.value === "all" || move.category === category.value);
}));
const moveName = (move: MoveRow) => move.names?.["pt-BR"] || move.names?.en || move.slug;
const typeName = (move: MoveRow) => move.pokemon_types?.names?.["pt-BR"] || move.pokemon_types?.names?.en || move.type_id;

async function loadData() {
  try {
    const [moveResult, sourceResult] = await Promise.allSettled([
      getMovesCatalog(),
      getDataSourceHealth(),
    ]);
    if (moveResult.status === "rejected") throw moveResult.reason;

    moves.value = moveResult.value.data;
    sourceFreshnessNotice.value = moveResult.value.sourceFreshness.status === "fresh"
      ? "Frescor da fonte: timestamps upstream dentro da política de 7 dias."
      : moveResult.value.sourceFreshness.status === "stale"
        ? "Frescor da fonte: há registros com atualização upstream além da política de 7 dias."
        : "Frescor da fonte: a origem não informa timestamp upstream suficiente para confirmar atualização.";
    if (sourceResult.status === "fulfilled") {
      sources.value = sourceResult.value;
    } else {
      sourceHealthError.value = "Não foi possível verificar o estado das fontes; os dados do catálogo continuam disponíveis quando houver cache.";
    }

    if (moveResult.value.status === "offline") {
      cacheNotice.value = `Exibindo cache local offline (última atualização: ${new Date(moveResult.value.cachedAt).toLocaleString("pt-BR")}).`;
    }
  } catch {
    error.value = "Não foi possível consultar o catálogo de moves. Ainda não há cache local disponível.";
  } finally { loading.value = false; }
}
onMounted(loadData);
</script>

<template>
  <main class="moves-page page-shell">
    <section class="page-intro"><div><p class="eyebrow">DATABASE / MOVES</p><h1>Moves de Pokémon GO</h1><p>Dano, energia e duração são exibidos somente quando registrados por uma fonte rastreável.</p></div><div class="result-count"><strong>{{ moves.length }}</strong><span>moves catalogados</span></div></section>
    <PokemonMovesLookup />
    <section class="tool-panel"><label class="search-field"><span>⌕</span><input v-model="query" type="search" placeholder="Buscar move ou tipo" aria-label="Buscar move" /></label><select v-model="category" aria-label="Filtrar categoria"><option value="all">Todas as categorias</option><option value="fast">Rápidos</option><option value="charged">Carregados</option></select></section>
    <section class="source-panel" aria-labelledby="sources-title"><div><p class="eyebrow">PROVENIÊNCIA</p><h2 id="sources-title">Fontes conectadas</h2></div><div v-if="sources.length" class="source-list"><article v-for="source in sources" :key="source.id" class="source-item"><div><strong>{{ source.name }}</strong><span>{{ source.scope }}</span></div><span class="source-status" :class="source.lastStatus">{{ formatSourceRecordCount(source) }} · {{ formatSourceStatus(source.lastStatus) }}</span><p>Última tentativa: {{ formatSourceDate(source.lastCheckedAt) }}</p><p>Último sucesso: {{ formatSourceDate(source.lastSuccessAt) }}</p><p v-if="source.limitations">{{ source.limitations }}</p></article></div><p v-else class="source-empty">{{ sourceHealthError || "Nenhuma fonte cadastrada está habilitada." }}</p></section>
    <p v-if="cacheNotice" class="empty-state" role="status">{{ cacheNotice }}</p>
    <p v-if="sourceFreshnessNotice" class="empty-state" role="status">{{ sourceFreshnessNotice }}</p>
    <section class="moves-table" aria-label="Catálogo de moves">
      <p v-if="loading" class="empty-state">Carregando catálogo...</p>
      <p v-else-if="error" class="empty-state">{{ error }}</p>
      <p v-else-if="!filteredMoves.length" class="empty-state">{{ moves.length ? "Nenhum move corresponde ao filtro." : "Ainda não há moves de Pokémon GO catalogados. A PokéAPI não fornece os dados de batalha deste jogo." }}</p>
      <template v-else>
        <div class="table-head"><span>Move</span><span>Tipo</span><span>Categoria</span><span>Dano PvE</span><span>Energia PvE</span><span>Dano PvP</span><span>Fonte</span></div>
        <article v-for="move in filteredMoves" :key="move.id" class="move-row">
          <div class="move-name"><span class="move-icon" :class="move.type_id"></span><strong>{{ moveName(move) }}</strong></div>
          <span class="type-pill">{{ typeName(move) }}</span><span class="class-label">{{ move.category === "fast" ? "Rápido" : "Carregado" }}</span>
          <span>{{ move.pve_damage ?? "—" }}</span><span>{{ move.pve_energy_delta ?? "—" }}</span><span>{{ move.pvp_damage ?? "—" }}</span>
          <div class="move-source"><a :href="move.source_url" target="_blank" rel="noreferrer">{{ formatSourceName(move.data_sources) }}</a><small>Coletado: {{ formatCollectedAt(move.collected_at) }}</small><small>{{ formatSourceUpdatedAt(move.source_updated_at) }} · {{ formatDataVersion(move.data_version) }}</small></div>
        </article>
      </template>
    </section>
  </main>
</template>

<style scoped>
.moves-page{max-width:1240px;margin:auto;padding:60px clamp(20px,5vw,72px) 80px}.page-intro{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:32px}.eyebrow{color:var(--accent-bright);font-size:10px;letter-spacing:.16em;font-weight:800}.page-intro h1{margin:9px 0 8px;font-size:clamp(34px,5vw,58px);letter-spacing:-.07em}.page-intro p:last-child{color:var(--muted);font-size:14px}.result-count{display:flex;flex-direction:column;text-align:right;color:var(--muted);font-size:11px}.result-count strong{color:var(--text);font-size:28px}.tool-panel{display:flex;gap:12px;padding:14px;margin-bottom:20px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}.source-panel{display:grid;grid-template-columns:minmax(180px,.7fr) 1.3fr;gap:24px;padding:22px;margin-bottom:20px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}.source-panel h2{margin:6px 0 0;font-size:20px;letter-spacing:-.04em}.source-list{display:grid;gap:10px}.source-item{padding:13px;border:1px solid var(--line);border-radius:10px;background:var(--surface-strong)}.source-item>div{display:flex;justify-content:space-between;gap:12px;align-items:center}.source-item strong{font-size:13px}.source-item span:not(.source-status){display:block;color:var(--muted);font-size:11px}.source-item p,.source-empty{margin:8px 0 0;color:var(--muted);font-size:11px}.source-status{padding:4px 7px;border-radius:5px;background:#3a321a;color:#e7c869;font-size:10px;text-transform:capitalize}.source-status.updated{background:#193a2d;color:#83d6a9}.source-status.offline,.source-status.unavailable{background:#40272b;color:#f08e99}.search-field{display:flex;align-items:center;gap:10px;flex:1;color:var(--muted)}input,select{border:1px solid var(--line-strong);border-radius:9px;background:var(--surface-strong);color:var(--text);padding:12px 14px;font:inherit;font-size:12px}input{width:100%;border:0;background:transparent;outline:0}.search-field span{font-size:22px}.moves-table{overflow:hidden;border:1px solid var(--line);border-radius:14px;background:var(--surface)}.table-head,.move-row{display:grid;grid-template-columns:2fr 1fr .9fr .7fr .8fr .7fr 1fr;align-items:center;gap:14px;padding:17px 22px}.table-head{color:var(--muted);font-size:10px;text-transform:uppercase;letter-spacing:.12em;border-bottom:1px solid var(--line)}.move-row{min-height:65px;border-bottom:1px solid var(--line);font-size:12px}.move-name{display:flex;align-items:center;gap:12px}.move-icon{width:8px;height:25px;border-radius:5px;background:var(--accent-bright)}.type-pill{width:max-content;padding:5px 9px;border-radius:6px;background:#383052;color:#c7b9ff;font-size:10px}.class-label{color:var(--muted)}.move-row a{color:var(--accent-bright);font-size:11px}.move-source{display:grid;gap:3px}.move-source small{color:var(--muted);font-size:9px;line-height:1.4}.empty-state{padding:34px;text-align:center;color:var(--muted)}@media(max-width:760px){.page-intro{align-items:flex-start;gap:20px}.tool-panel{flex-wrap:wrap}.search-field{flex-basis:100%}.table-head{display:none}.move-row{grid-template-columns:1.5fr 1fr 1fr;padding:16px}.move-row>:nth-child(n+4){display:none}}@media(max-width:640px){.page-intro{display:block}.result-count{text-align:left;margin-top:18px}.moves-page{padding:36px 16px 56px}.source-panel{display:block;padding:18px}.source-list{margin-top:18px}.source-item>div{align-items:flex-start}.moves-table{overflow-x:auto}}
</style>
