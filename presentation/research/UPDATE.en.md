# Updating the research snapshot

**English** · [简体中文](UPDATE.md)

[archives.json](archives.json) supplies the classroom, shelf and Agent. The bundled snapshot covers material checked through 2026-12-27. It contains six dossiers, 18 sources, nine claims, seven updates and three films. The revision date `updatedAt` and source review date `snapshot.asOf` serve different purposes.

The iPad overview displays the snapshot date, research paths, comparison, timeline and relationships. The feed shows cards supplied by an Agent. Cards, personal films and update candidates remain separate from the reviewed snapshot.

## Follow a lead in the observatory

Open the observatory on 2F in the local preview. Entering it or opening the reading room uses local data. Select public sources and request a check when you want fresh data. These commands use the same preview service, even with no open page.

```sh
node scripts/classroom-cli.mjs frontier latest --lang en
node scripts/classroom-cli.mjs frontier check --only lean-community,arxiv --lang en
node scripts/classroom-cli.mjs frontier digest --only lean-community,arxiv --lang en
node scripts/classroom-cli.mjs papers 2612.41354 2612.44114 --lang en
```

- `latest` returns the last report, individual observations and up to 12 batches. `check` queries the [registered sources](watch-sources.json), all eight by default. Each source has a latest attempt and a last success. `first` establishes a baseline. `changed` means the observed fingerprint changed. A partial check preserves earlier observations for other sources. Read each timestamp. A `frontier-not-saved` warning means this response did not enter the history.
- `digest` compares retained observations locally. Optional `--since` and `--until` use exact `generatedAt` strings from the history. The interval excludes the start and includes the end. Distinguish failed, unknown and unchecked observations. An expired reading mark cannot reconstruct lost history.
- Select a cell or press a brass key under the cabinet to hold a column across sources. Return to the latest check to release it. Pinning a digest also records the earliest retained batch so that a lost baseline is detected. The link includes the selected times, with no observation contents. Times from imported files stay out of the link.
- In **Papers**, start from the archive, the recent search, an imported report or a typed ID. The browser keeps up to 12 tracked papers and the 12 latest checks for each. An explicit lookup sends the displayed unversioned IDs to arXiv. This also works for papers that have left the recent 25 results. An assumption cue in an abstract is a reason to check the actual theorem and its hypotheses.
- **Reading desk** accepts versioned IDs. Only IDs explicitly put on display travel in location links and page state. Private watchlists and staging fields stay separate. Current metadata for a different version appears separately. A missing response cannot establish withdrawal.
- Checks normally use `.local/frontier/recent.json`. Individual paper lookups stay out of this cache. A separate throttle file records only the request time. Previews sharing a directory reject overlapping checks. Search and paper lookups share a minimum four-second interval between arXiv requests.

The standalone updater below writes its own outputs and state. Import a candidate JSON file at the review desk to inspect it separately from preview observations. Reviews, notes, requests and replies leave `archives.json` unchanged.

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
