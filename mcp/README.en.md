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
| `classroom_set_language` | Switch the whole page to `en` or `zh-CN`. `zh` is an alias |
| `classroom_go` | Visit `isles`, `waves`, `lamps`, `sea`, `room` or `front` and adjust the scene |
| `classroom_focus_board` | Focus a board from 1 to 6 or use 0 for an overview |
| `classroom_open_book` | Visit the shelf, open a book, turn to a page or close it |
| `classroom_cinema` | Choose a film, shot, playback state or narration language |
| `classroom_ipad` | Open or put down the iPad and choose overview or feed |
| `research_search` | Search the shelf, catalog, dossiers, storyboards, sources and claims |
| `research_read` | Read a record by ID |
| `research_prepare` | Check Python and prepare missing dependencies for the `numeric` or `plots` profile |
| `research_run_script` | Run one of the five local scripts below and keep its results |
| `research_verify` | Check files by `runId`. Supply another ID in `compare` to compare two runs |
| `board_manage` | Pin, list or remove cards stored in `.local/research-board.json` by default |
| `cinema_publish_film` | Add a personal storyboard locally and play it by default |
| `cinema_manage_films` | Manage local films and speech caches |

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
