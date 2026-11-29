# MOVES — Local-first priority P0

Goal: search by Pokémon name or dex number, select exact form, display all compatible GO moves and contextual best movesets, without requiring external providers at query time.

## Delivery order
1. Read-only lookup by canonical form ID from pokemon_moves joined to moves; separate fast/charged and event-limited status.
2. Search and form selection in MovesPage; keep global move catalog available.
3. Persistent per-form IndexedDB cache with last successful timestamp; preserve good data on network errors.
4. Read-only rankings by exact form, source and league; do not mix species variants or incomparable ranks.
5. Define versioned JSON snapshot envelope with schema version, dataset version, collection/upstream timestamps, source URL, rights status, completeness and checksum. Validate before accepting; publish atomically; retain previous known-good version.
6. Add server-side import/export and authorized source adapters with synthetic tests. Database is primary, validated packaged snapshot is fallback, browser cache is additional fallback. Never replace known-good data with partial or malformed results.
7. Calculate transparent PvE estimates with documented assumptions; PvP rankings must be contextual. Unknown metrics remain unknown.
8. Test search, variants, legacy status, offline, corrupt snapshots, stale sources and empty data; run required CI.

## Boundaries
Do not store or redistribute third-party datasets without verified rights. PoGoAPI live ingestion remains disabled pending review. GO Hub is a functional reference, not permission to scrape. PokéAPI identity only, never GO combat moves. Do not commit secrets, user data, or unlicensed payloads. No remote migrations or synchronization without production authorization. Use synthetic fixtures for tests, never present them as real game data.

## Current status
Existing global moves cache and normalized PostgreSQL schema available; per-form lookup, snapshot fallback and UI are pending. Prioritize this workstream before unrelated backlog. Reuse one PR and batch changes to avoid unnecessary Vercel previews.

## First implementation: read-only GO lookup
- MOVES now offers Pokémon name/form-slug or National Dex search, exact form selection, fast/charged groups and source metadata.
- Pokémon detail links to MOVES with its verified species Dex number when available.
- Cached join results are validated before display; tests use synthetic examples only. Network failure falls back to last valid browser cache.
- No GO data is invented, no external ingestion or remote writes were added. Empty datasets are explicitly identified and best-moveset algorithms remain pending.
