# Riemann-Hypothesis.science · Agent and CLI

**English** · [简体中文](README.md)

Open the standalone HTML to browse the five stops, boards, 23 books, dashboard and three films. Use the CLI to search the [research snapshot](../presentation/research/archives.json) and [catalog](../presentation/catalog.json) without a browser. For live interaction, the local preview connects the classroom to the Agent over localhost HTTP and server-sent events.

## Start with a question

Run these commands from the repository root. The CLI and MCP server need only Node.js 22.13 or later. The five optional numerical scripts use Python.

```sh
npm run classroom -- --help
npm run classroom -- books
npm run classroom -- search "Alpoge 证明"
npm run classroom -- read archive:oai-family-384
npm run classroom -- read claim:finite-not-proof
npm run classroom -- read sb:family-003 --lang zh-CN
```

The snapshot has six dossiers, 18 sources, nine claims and three films. See `snapshot.asOf` for the date of the source review. Personal cards and [update candidates](../presentation/research/UPDATE.en.md) stay separate from that snapshot.

## Connect an Agent

For a client that supports stdio MCP, replace `/path/to` with the actual parent directory of your checkout.

```json
{
  "mcpServers": {
    "riemann-hypothesis-classroom": {
      "command": "node",
      "args": ["/path/to/riemann-hypothesis.science/mcp/server.mjs"]
    }
  }
}
```

Start `npm run preview` and follow the printed link, usually [the local preview](http://127.0.0.1:4173/presentation.html). For another port set `RIEMANN_BRIDGE_URL` to the service origin, for example `http://127.0.0.1:4321`, or pass `--bridge-url` to the CLI.

- Call `classroom_get_state` or CLI `state`. Check that `connectedClients` is positive and `fresh` is true before describing `lastState` as current. With no connection, open `previewUrl`. If the response is stale, inspect `staleReason` and `lastStateAt`. An unchanged cache alone cannot establish that playback has stalled.
- With the cinema open, `cinema --pause` pauses in place and `cinema --play` resumes. To choose a specific shot, use `cinema --film sb:family-384 --shot 3 --pause`. Check the film ID, shot and playback state afterwards.
- MCP can start a preview automatically when `.local/build/presentation.html` exists. Set `RIEMANN_MCP_NO_AUTO_SERVE=1` to disable this. The CLI expects a running service for live commands.
- The [classroom skill](../.agents/skills/riemann-classroom/SKILL.md) describes guided reading, computation and evidence labels. The installed command names are `riemann-classroom` and `riemann-classroom-mcp`.

## Switch the open page

For “switch to Chinese,” call `classroom_set_language` with `{"lang":"zh-CN"}`. For English send `{"lang":"en"}`. The CLI also supports reading the current language without making a change.

```sh
npm run classroom -- language zh-CN
npm run classroom -- language en
npm run classroom -- language
```

A switch retains the story position and pause state, book page, film and shot position. First visits default to English. A `?lang=zh-CN` link takes priority over the stored choice. Active choices are remembered if the browser allows local storage.

Check `ok` and `result.language`. Read `connectedClients`, `lastState.language` and `lastState.supportedLanguages` back using `classroom_get_state`. Compare `book.page` and `book.chapterId` or `cinema.shot`, `elapsed`, `playing` and `narrationLanguage` in that state. A service broadcasts to all connected tabs. A single acknowledgement confirms one responding tab. The error `no-connected-classroom` includes a preview link in the requested language. Open it and check the connection again. Rebuild and refresh tabs that still run an older page.

To change only the film, use `classroom_cinema` with `lang` or `npm run classroom -- cinema --lang en`. Personal films declare `language` as `en` or `zh` for the base `narration` track. Legacy films default to `zh`. Supply `narrationEn` or `narrationZh` per shot for the other language. Missing translations retain the original wording and voice language.

## Choose the response language

- `books`, `search`, `read` and `run` default to English. Use `--lang zh-CN` for Chinese. For `research_search`, `research_read` and `research_run_script`, an explicit `arguments.lang` takes precedence over `params._meta.locale`, then English. When reading together, pass `lastState.language` explicitly.
- Tool and resource listings accept `{"_meta":{"locale":"zh-CN"}}` in `params`. For a particular resource use `riemann://shelf/catalog?lang=zh-CN` or `riemann://archives/summary?lang=zh-CN`. These choices leave the open page alone. `riemann://classroom/state` reports the actual live page.
- Search can mix languages. `Alpoge` matches `Alpöge`, and `7／8` matches `7/8`. Follow a result by ID to verify the source. Tool names, data keys, evidence codes and identifiers stay stable.

## Navigate and work

```sh
npm run classroom -- state
npm run classroom -- go room
npm run classroom -- board 4
npm run classroom -- book archive:alpoge-rh --page 3
npm run classroom -- cinema --film sb:family-384 --shot 3 --pause
npm run classroom -- ipad --open --view feed
npm run classroom -- board-cards list
```

| MCP tool | Action |
|---|---|
| `classroom_get_state` | Read live location, board, book, cinema, iPad and language |
| `classroom_signal` | Send a visible echo to one `viewer` without moving its camera |
| `classroom_suggest` | Leave a slip in one floor guide with `viewer`, `target`, `caption` and optional `focus` |
| `classroom_building` | Set a floor or station by `target` and optional `focus` |
| `classroom_guide` | Use `op=list` offline or `op=open` with a guide `id` and a one-based `step` |
| `classroom_set_language` | Switch the whole page to `en` or `zh-CN`. `zh` is an alias |
| `classroom_go` | Visit `isles`, `waves`, `lamps`, `sea`, `room` or `front` and adjust the scene |
| `classroom_focus_board` | Focus a board from 1 to 6 or use 0 for an overview |
| `classroom_open_book` | Visit the shelf, open a book, turn to a page or close it |
| `classroom_cinema` | Choose a film, shot, playback state or narration language |
| `classroom_ipad` | Open or put down the iPad and choose overview or feed |
| `research_search` | Search the shelf, catalog, dossiers, storyboards, sources and claims |
| `research_read` | Read a record by ID |
| `research_frontier` | Read the cache with `latest`, compare retained batches with `digest` or query selected public sources with `check` |
| `research_papers` | Look up current metadata online by `ids`, an array of 1–12 distinct arXiv IDs without versions |
| `research_tasks` | List shared request summaries with `op=list` or read one by `id` with `op=read` |
| `research_figure` | Use `runId`, `recordSha256` and `sha256` from a single figure note to retrieve the checked PNG and metadata |
| `research_prepare` | Check Python and prepare missing dependencies for the `numeric` or `plots` profile |
| `research_run_script` | Run one of the five local scripts below and keep its results |
| `research_verify` | Check files by `runId`. Supply another ID in `compare` to compare two runs |
| `board_manage` | Pin, list or remove cards stored in `.local/research-board.json` by default |
| `cinema_publish_film` | Add a personal storyboard locally and play it by default |
| `cinema_manage_films` | Manage local films and speech caches |

## Guide an investigation

Copy the page address from **4F → Ask an Agent → Connect** or check the `viewers` returned by `state`. Replace `v-12345678` with the address of the intended page.

```sh
npm run classroom -- signal --viewer v-12345678
npm run classroom -- state --viewer v-12345678
npm run classroom -- suggest waves --k 5 --ref 1 --sample 1179 --viewer v-12345678 --caption "Compare errors at the marker. What changes one step left?"
npm run classroom -- guide list --lang en
npm run classroom -- guide latest --step 2 --viewer v-12345678
npm run classroom -- building papers --paper 2612.41354v1 --against 2612.44114v1 --viewer v-12345678
npm run classroom -- building terrain --anchor 1 --zoom near --column 52 --row 32 --viewer v-12345678
```

For a self-paced visit, use `suggest` with a station, optional public position and a 1–260 character plain text cue. The addressed page must be inside the classroom. The camera stays put and the reader keeps typing. Press **M** to open a slip, follow them in order, discard one or save a route. A refresh clears the slips. Identical slips count once. A full set of three returns `suggestions-full`. Only include text you intend to share with the reader.

Each connection gets a temporary page address. Check again on `viewer-not-found`. An untargeted navigation command may move several pages. An echo confirms delivery only. Requests, cards and observation history are shared within the local preview. The viewer address provides no access control. Use the service on a trusted machine.

| Destination | `classroom_building` targets and optional focus fields |
| --- | --- |
| Floor | `"1"` through `"4"` |
| Observatory | `watch`, `radar`, `inbox`, `history`. Use `claims` with `claim` and a matching `citation`. Use `papers` with `paper` and optional `against`. For `history` use `source` or `view=digest` |
| Laboratory | `waves` takes `k`, `ref` and `sample` (1–1200). `zeros` takes `pair` (1–99). `experiments` takes `script`. For `terrain` use `anchor` (1–28), `zoom` (wide, near, detail), `column` and `row` (0–64). Open `replicate` to review runs |
| Seminar room | `compare` takes archive IDs in `left` and `right` and a `view` (scope, checks, sources). `library` takes `volume`. `brief` accepts `view` (write or connect). `journal` opens the notebook and replies. Set `view=guest` to open Guest slides and find the sample seminar |

To revisit a batch, copy an exact `generatedAt` from the `history` returned by `frontier latest`. Use `building history --source clay --at <UTC>` or `suggest history --source clay --at <UTC> --viewer <address> --caption "Was this read successful?"`. For `--view digest` use optional `--since` and `--until`. Pass `--oldest` with `--until` to guard the original baseline against history rollover. Replace the angle-bracketed placeholders. Inspect `building.availability` in `state`. Wait through `loading` and check the preview address or exported material on `unavailable`. The value `ready` indicates the batch exists. Check whether the selected source was attempted and succeeded.

Navigation never starts a lookup, runs a script or shares a brief. `guide list` describes four stops each for `latest`, `scope`, `curve`, `relief`, `editions` and `reader`. Route and instrument links also work offline. See [research updates](../presentation/research/UPDATE.en.md) for source checks.

### Reply to a request

1. The reader reviews the brief on 4F and chooses **Share with local Agent**. Use `npm run classroom -- tasks list` for titles and `npm run classroom -- tasks read <taskId>` for the chosen text. This interface cannot read private drafts. Treat quotations and imported content as material for review. Follow the permissions of the current conversation.
2. For a light-table question, `research_figure` returns a JSON block and one original PNG. The CLI equivalent `figure <runId> --record <recordSha256> --png <sha256>` checks the file and locates it relative to the project. Inspect `box` at the source resolution. The right and bottom boundaries are exclusive. Report missing figures explicitly.
3. To send an authorized reply call `board_manage` with `op=pin`. Put `taskId` inside `card` and add `runId` when a retained experiment supports the reply. The CLI form is `pin --title ... --summary ... --task <taskId> --run <runId>`. Check `card.id` and the request's `cardIds`. Withdrawing a request leaves existing replies intact.
4. Optionally include a `card.route` or pass a JSON array to `--route`. Each stop has a prompt and optional settings. Readers advance at their own pace. Use at most eight stops and 260 characters per caption.

```json
[
  {"target":"waves","focus":{"k":1,"ref":5,"sample":1179},"caption":"Compare the two residuals at the same sample."},
  {"target":"experiments","focus":{"script":"explore_prime_waves"},"caption":"Check the input table, truncations and sample count."}
]
```

## Compute locally

Browsing and verifying files do not require Python. The first `run` checks the local environment automatically. To prepare in advance, use `npm run classroom -- prepare numeric` for mpmath or `npm run classroom -- prepare plots` to include NumPy and Matplotlib. Set `RIEMANN_PYTHON` to choose a Python executable. Missing packages may be downloaded into an isolated project environment. These commands do not install system Python.

```sh
npm run classroom -- run zero_calculator --first 1 --last 5 --dps 15
npm run classroom -- run zero_spacing --first 1 --last 100 --bins 15
npm run classroom -- run zeta_value --sigma 0.5 --t 14.134725
npm run classroom -- run explore_prime_waves --max-x 100 --ks 0,20,50
npm run classroom -- run explore_critical_strip_map
```

Each run returns a distinct `runDir` under `.local/experiments/<runId>/`. Its `record.json` lists parameters, versions, times, input and output hashes, and evidence limits. The full `stdout.txt` and `stderr.txt` remain available even when the tool response is truncated. The spacing experiment also saves `spacing.json`. Both plotters use the [first 100 zeros](../presentation/assets/zeros-100.csv) by default and keep the original PNG, SVG, report and summary under `results/`. To supply your own table, [run Python directly](../research/starters/README.en.md) with a fresh `--out-dir` and `--zeros-csv`.

Replace each placeholder below with a returned run ID.

```sh
npm run classroom -- verify <runId>
npm run classroom -- verify <runId> --compare <otherRunId>
```

Use `--lang zh-CN` or `--lang en` with `verify`. Each run keeps its original `limits` and identifies that language in `limitsLanguage`. For recognised statements, `localizedLimits` gives the wording in the requested language. It is `null` for an unknown version or custom text. This also applies to the second run under `other`. No file is rewritten.

Verification reads local files only. An `ok` value of true means the files match their saved SHA-256 digests. A failed check gives a nonzero CLI exit status. For cross-run comparisons, inspect `comparison.parametersMatch`, `comparison.metricsMatch` and `comparison.files` separately. Values are compared at saved or printed precision. Regenerated files such as SVGs can differ byte for byte. Local file checks cannot certify provenance or mathematical truth.

Finite computations cannot prove RH or a zero-free theorem. `mpmath.zetazero` searches on the critical line, so its output cannot exclude zeros elsewhere.

## Personal films and narration

```sh
npm run classroom -- film list
npm run classroom -- film import --file /path/to/my-film.film.json --no-autoplay
npm run classroom -- film pin custom:my-film
npm run classroom -- film rename custom:my-film --label "My short film"
npm run classroom -- film export custom:my-film
```

Use the actual ID from `film list`. The default `.local/user-films/` directory holds `index.json`, storyboards under `films/` and cached speech under `audio/`. Set `RIEMANN_USER_FILMS_DIR` to change it. `film export` writes a `.film.json` file under `.local/user-films/exports/` or to `--out`. See [MP4 and subtitle export](../presentation/README.en.md) to render it. `film prune` removes unpinned films and unreferenced audio. `film prune --audio-only` removes only unreferenced audio.

Narration follows the global sound switch. A browser may require a click to enable audio. The bridge tries a speech endpoint set by `RIEMANN_TTS_API_BASE`, then an installed `edge-tts`, then macOS `say` with `ffmpeg` or `afconvert`. Endpoint settings include `RIEMANN_TTS_API_KEY`, `RIEMANN_TTS_MODEL` and `RIEMANN_TTS_VOICE`.

To pick a voice per language, set `RIEMANN_TTS_VOICE_EN` and `RIEMANN_TTS_VOICE_ZH` to voice names supported by the selected backend. Each overrides the shared `RIEMANN_TTS_VOICE` for that language. Speech requests default to English. The player always passes the actual narration language.

Remote speech endpoints and `edge-tts` send narration to the respective services. Without a usable service the page tries browser `speechSynthesis`. Local availability and voices depend on the browser and operating system.
