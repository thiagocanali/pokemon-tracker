<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { getGoPokemonCore, type GoPokemonCore } from "../data/goPokemonCore";
import { getPokemonMoves, type CompatibleMove } from "../data/pokemonMoves";
import { parsePokemonLookup } from "../data/pokemonMoveLookup";
import { formatCollectedAt, formatSourceName, formatSourceUpdatedAt } from "../data/provenance";

const route = useRoute();
const searchTerm = ref("");
const forms = ref<GoPokemonCore[]>([]);
const selectedFormId = ref("");
const compatibleMoves = ref<CompatibleMove[]>([]);
const searching = ref(false);
const loadingMoves = ref(false);
const searchError = ref("");
const movesError = ref("");
const formsStatus = ref("");
const movesStatus = ref("");
let latestSearch = 0;
let latestMovesRequest = 0;

const selectedForm = computed(() => forms.value.find((form) => form.formId === selectedFormId.value) ?? null);
const fastMoves = computed(() => compatibleMoves.value.filter((row) => row.moves?.category === "fast"));
const chargedMoves = computed(() => compatibleMoves.value.filter((row) => row.moves?.category === "charged"));

const formName = (form: GoPokemonCore) => form.names?.["pt-BR"] || form.names?.en || form.formSlug;
const moveName = (row: CompatibleMove) => row.moves?.names?.["pt-BR"] || row.moves?.names?.en || row.moves?.slug || row.move_id;
const moveType = (row: CompatibleMove) => row.moves?.pokemon_types?.names?.["pt-BR"] || row.moves?.pokemon_types?.names?.en || row.moves?.type_id || "Tipo desconhecido";

async function searchPokemon() {
  const request = ++latestSearch;
  ++latestMovesRequest;
  const parsed = parsePokemonLookup(searchTerm.value);
  selectedFormId.value = "";
  forms.value = [];
  compatibleMoves.value = [];
  searchError.value = "";
  movesError.value = "";
  formsStatus.value = "";
  movesStatus.value = "";
  if (parsed.kind === "empty") return;
  if (parsed.kind === "invalid") {
    searchError.value = "Informe um número válido da Pokédex.";
    return;
  }

  searching.value = true;
  try {
    const result = parsed.kind === "dex"
      ? await getGoPokemonCore("", parsed.dexNumber)
      : await getGoPokemonCore(parsed.query);
    if (request !== latestSearch) return;
    forms.value = result.data;
    formsStatus.value = result.status;
    selectedFormId.value = result.data.find((form) => form.isDefault)?.formId ?? result.data[0]?.formId ?? "";
  } catch {
    if (request === latestSearch) searchError.value = "Não foi possível buscar Pokémon GO nesta consulta.";
  } finally {
    if (request === latestSearch) searching.value = false;
  }
}

async function loadFormMoves(formId: string) {
  const request = ++latestMovesRequest;
  compatibleMoves.value = [];
  movesError.value = "";
  movesStatus.value = "";
  if (!formId) return;

  loadingMoves.value = true;
  try {
    const result = await getPokemonMoves(formId);
    if (request !== latestMovesRequest) return;
    compatibleMoves.value = result.data;
    movesStatus.value = result.status;
  } catch {
    if (request === latestMovesRequest) movesError.value = "Não foi possível consultar os ataques desta forma. Nenhum cache válido está disponível.";
  } finally {
    if (request === latestMovesRequest) loadingMoves.value = false;
  }
}

watch(selectedFormId, (formId) => { void loadFormMoves(formId); });
onMounted(() => {
  const fromRoute = route.query.pokemon;
  if (typeof fromRoute === "string" && fromRoute.trim()) {
    searchTerm.value = fromRoute;
    void searchPokemon();
  }
});
</script>

<template>
  <section class="pokemon-lookup" aria-labelledby="pokemon-moves-heading">
    <div class="lookup-heading">
      <div>
        <p class="eyebrow">POR POKÉMON · POKÉMON GO</p>
        <h2 id="pokemon-moves-heading">Consultar ataques por Pokémon</h2>
        <p>Selecione a forma exata para visualizar somente os ataques associados a ela em nossa base GO.</p>
      </div>
    </div>

    <form class="lookup-search" @submit.prevent="searchPokemon">
      <label for="go-pokemon-search">Nome ou número da Pokédex</label>
      <div class="search-controls">
        <input id="go-pokemon-search" v-model="searchTerm" type="search" placeholder="Ex.: Rayquaza ou 384" autocomplete="off" />
        <button type="submit" :disabled="searching">{{ searching ? "Buscando..." : "Buscar Pokémon" }}</button>
      </div>
    </form>

    <p v-if="searchError" class="lookup-message" role="alert">{{ searchError }}</p>
    <p v-else-if="formsStatus === 'offline'" class="lookup-message" role="status">Pokémon recuperado do cache offline. A informação pode estar desatualizada.</p>
    <p v-else-if="formsStatus === 'unavailable'" class="lookup-message" role="status">Base GO indisponível. Consulte novamente quando houver dados ou cache local.</p>
    <p v-else-if="formsStatus === 'cached'" class="lookup-message" role="status">Identificação obtida do cache local.</p>
    <p v-if="!searching && formsStatus && !forms.length && formsStatus !== 'unavailable'" class="lookup-message" role="status">Nenhuma forma cadastrada corresponde à busca. Isso não significa que o Pokémon não exista no jogo.</p>

    <template v-if="forms.length">
      <div class="form-selector">
        <label for="go-form">Forma disponível na base</label>
        <select id="go-form" v-model="selectedFormId">
          <option v-for="form in forms" :key="form.formId" :value="form.formId">
            #{{ form.dexNumber }} · {{ formName(form) }} · {{ form.variant }}
          </option>
        </select>
      </div>

      <div v-if="selectedForm" class="form-heading">
        <div>
          <span class="eyebrow">#{{ String(selectedForm.dexNumber).padStart(3, "0") }} · {{ selectedForm.variant }}</span>
          <h3>{{ formName(selectedForm) }}</h3>
          <p>Disponibilidade registrada: {{ selectedForm.availability }}. Ataques consultados pela identidade exata da forma.</p>
        </div>
        <strong>{{ compatibleMoves.length }} relações de ataques</strong>
      </div>

      <p v-if="loadingMoves" class="lookup-message" role="status">Consultando ataques compatíveis...</p>
      <p v-else-if="movesError" class="lookup-message" role="alert">{{ movesError }}</p>
      <p v-else-if="movesStatus === 'offline'" class="lookup-message" role="status">Ataques carregados do último cache válido. A base não pôde ser consultada agora.</p>
      <p v-else-if="movesStatus === 'cached'" class="lookup-message" role="status">Ataques consultados no cache persistente do navegador.</p>
      <p v-if="!loadingMoves && !movesError && movesStatus && !compatibleMoves.length" class="lookup-message" role="status">Esta forma ainda não possui ataques GO registrados na base consultada. Não é uma lista completa de ataques do jogo.</p>

      <div v-if="!loadingMoves && compatibleMoves.length" class="move-groups">
        <section v-for="group in [{ id: 'fast', title: 'Ataques rápidos', rows: fastMoves }, { id: 'charged', title: 'Ataques carregados', rows: chargedMoves }]" :key="group.id" class="move-group">
          <h4>{{ group.title }} <small>({{ group.rows.length }})</small></h4>
          <p v-if="!group.rows.length" class="lookup-message">Nenhum ataque desta categoria foi registrado.</p>
          <article v-for="row in group.rows" :key="row.move_id + ':' + row.event_limited" class="compatible-move">
            <div class="move-title"><strong>{{ moveName(row) }}</strong><span>{{ moveType(row) }}</span></div>
            <div class="move-stats"><span>PvE: {{ row.moves?.pve_damage ?? "—" }} dano</span><span>PvP: {{ row.moves?.pvp_damage ?? "—" }} dano</span></div>
            <p v-if="row.event_limited" class="event-flag">Disponibilidade limitada a evento segundo o cadastro</p>
            <p v-if="row.learn_method" class="move-meta">Método registrado: {{ row.learn_method }}</p>
            <p class="move-meta">
              <a v-if="row.moves?.source_url" :href="row.moves.source_url" target="_blank" rel="noopener noreferrer">{{ formatSourceName(row.moves.data_sources) }}</a>
              <span v-else>Fonte não informada</span>
              · Coletado: {{ formatCollectedAt(row.moves?.collected_at) }}
              · {{ formatSourceUpdatedAt(row.moves?.source_updated_at) }}
            </p>
          </article>
        </section>
      </div>
    </template>
    <p class="disclaimer">Somente dados de Pokémon GO com origem identificada. Ausência de registros não indica ausência de ataques no jogo; rankings e recomendações ainda não são calculados nesta tela.</p>
  </section>
</template>

<style scoped>
.pokemon-lookup{margin-bottom:28px;padding:24px;border:1px solid var(--line);border-radius:18px;background:var(--surface)}
.lookup-heading h2{margin:8px 0;font-size:clamp(20px,3vw,28px);letter-spacing:-.04em}
.lookup-heading p:last-child,.form-heading p,.disclaimer{color:var(--muted);font-size:12px;line-height:1.6}
.lookup-search{display:grid;gap:9px;margin-top:20px}.lookup-search label,.form-selector label{color:var(--muted);font-size:12px}
.search-controls{display:flex;gap:10px}.search-controls input,.form-selector select{min-width:0;flex:1;width:100%;padding:12px 14px;border:1px solid var(--line-strong);border-radius:9px;background:var(--surface-strong);color:var(--text);font:inherit;font-size:13px}
.search-controls button{padding:12px 18px;border:0;border-radius:9px;background:var(--accent-bright);color:#17131c;font:inherit;font-size:12px;font-weight:700;cursor:pointer}.search-controls button:disabled{opacity:.65;cursor:wait}
.lookup-message{padding:12px;margin:14px 0 0;border:1px solid var(--line);border-radius:9px;color:var(--muted);font-size:12px}
.form-selector{display:grid;gap:8px;margin-top:18px}.form-heading{display:flex;justify-content:space-between;align-items:center;gap:14px;margin:18px 0}.form-heading h3{font-size:24px;margin:6px 0}.form-heading strong{color:var(--muted);font-size:12px;white-space:nowrap}
.move-groups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.move-group{min-width:0}.move-group h4{font-size:15px;margin:0 0 12px}.move-group h4 small{color:var(--muted);font-weight:400}
.compatible-move{padding:14px;margin-bottom:10px;border:1px solid var(--line);border-radius:10px;background:var(--surface-strong)}.move-title,.move-stats{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.move-title{font-size:13px}.move-title span,.move-stats,.move-meta{font-size:11px;color:var(--muted)}.move-stats{margin-top:9px}.move-meta{margin:8px 0 0;overflow-wrap:anywhere}.move-meta a{color:var(--accent-bright)}.event-flag{display:inline-block;margin:10px 0 0;color:#e7c869;font-size:11px}.disclaimer{margin:18px 0 0}
@media(max-width:700px){.pokemon-lookup{padding:16px}.move-groups{grid-template-columns:1fr}.form-heading{align-items:flex-start;flex-direction:column}.search-controls{flex-direction:column}}
</style>
