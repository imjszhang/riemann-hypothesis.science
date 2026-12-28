# Updating the research snapshot

**English** · [简体中文](UPDATE.md)

[archives.json](archives.json) supplies the classroom, shelf and Agent. The bundled snapshot covers material checked through 2026-12-27. It contains six dossiers, 18 sources, nine claims, seven updates and three films. The revision date `updatedAt` and source review date `snapshot.asOf` serve different purposes.

The iPad overview displays the snapshot date, research paths, comparison, timeline and relationships. The feed shows cards supplied by an Agent. Cards, personal films and update candidates remain separate from the reviewed snapshot.

## Collect candidates

Run the [updater](../../scripts/update-research.mjs) manually from the repository root. This contacts the selected online sources. Browsing, offline search and building work independently.

```sh
node scripts/update-research.mjs --lang en
node scripts/update-research.mjs --only arxiv,clay \
  --out .local/research-updates/selected.en.json \
  --state .local/research-updates/state.json --timeout 20000
```

- Without `--out`, output goes to `.local/research-updates/candidates-YYYY-MM-DD.en.json` by UTC date. Use `--lang zh-CN` for `.zh-CN.json`. Source titles and commit messages stay in their original language. The two editions share the visible-text hash for the Clay page in `state.json`. With a custom output path, pass `--state` to compare the page across runs.
- `--archives` selects a baseline, normally the adjacent `archives.json`. Give the report and state distinct paths away from the official snapshot.
- `--timeout` applies per source and defaults to 20,000 ms. `--only` accepts comma-separated source IDs.
- Reusing a path merges candidates by `key`. Prior entries retain a `carriedFrom` field, even if only some sources were queried this time.

| Source IDs | Signals to check |
|---|---|
| `openai-math`, `openai-history` | Recent commits, history entries and the Family 384 heading in OpenAI/math |
| `lean-community`, `lean-short` | New commits in the community and shorter-proof repositories |
| `mit-main`, `mit-short` | Dates and identifying text on the two pages about Alpöge's work |
| `clay` | Visible text changes after the initial baseline |
| `arxiv` | New or revised papers among 25 recent matches, filtered by title, abstract and known version |

## Review and incorporate

Inspect `ok`, `error` and the check time for each source before reviewing `added`, `modified` and `stale`. A failed request, changed page layout or missing heading warrants a source review. Those signals alone cannot establish a withdrawal. Empty results can hide failed checks.

A historical local run under `.local/acceptance/2026-12-27-research-room/update/` recorded seven successful sources out of eight. `openai-history` timed out. One item required review with zero additions or revisions. That result applies only to that run.

1. Inspect the original version and exact location. Separate author claims, preprints, formalization scope, external verification and local execution. Keep Family 003, Family 384 and Alpöge distinct. The MIT pages about Alpöge cannot support verification of Family 384.
2. Update the affected sources, anchors, dossiers, claims, shots, graph references and counts. Update dossier versions and revision dates. Advance the source review date only after actual review. Use `presentation/assets/` for page data.
3. Review the English translation, any Chinese corrections and both original narration tracks. Update the [classroom scripts](../i18n/narration.json) for the affected shots. Follow the [translation guide](../README.en.md) for content and guide hashes. Then check links, dates, counts, assets and update logic.

```sh
npm run i18n:check
node --test tests/research-room.test.mjs tests/update-research.test.mjs
npm run presentation:build:local
npm run classroom -- read archive:oai-family-384 --lang en
npm run classroom -- read archive:oai-family-384 --lang zh-CN
```

Reopen the page and check affected book pages, sources and films. Restart long-running MCP processes to refresh cached data. Scientific conclusions require their own review.
