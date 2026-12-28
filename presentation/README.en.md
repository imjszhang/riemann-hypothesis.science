# The Critical Line · Classroom and player

**English** · [简体中文](README.md)

## Build a portable page

Use Node.js 22.13 or later from the repository root.

```sh
npm run presentation:build
```

Open `.local/build/presentation.html`. Copying this one file carries the scene, 3D model, mathematics tables, study guides, research snapshot and three films. The adjacent `build-record.json` records inputs and hashes. `content-coverage.json` describes the content mapping. Neither file is needed for viewing.

Run `npm run preview` to connect an Agent. The command prints the local address. Use `npm run preview -- --port 4174 --lang en` to request a particular port and an English link. If the server chooses another port, set `RIEMANN_BRIDGE_URL` to its actual base URL as described in the [Agent guide](../mcp/README.en.md).

| Feature | Opening the HTML file | Local preview |
|---|---|---|
| Story, five stops, books, dashboard, film visuals and captions | Built in | Built in |
| Agent hints and prompt copying | Built in | Built in |
| Narration | Depends on the browser and OS. Playback may require a click. | Can also use a configured speech backend |
| Live Agent commands, personal cards and film library | Unavailable | Provided by the local service |
| External courses and papers | Require a network connection | Require a network connection |

The preview stores personal cards in `.local/research-board.json` and films and speech caches in `.local/user-films/` by default. [Python experiments](../research/starters/README.en.md) run separately. Viewing the page requires no Python installation.

## Using the Agent orb

The orb above the desk shows one suggestion at a time. Suggestions change as you explore the boards, browse the shelf, turn a page, watch a film or use the iPad. Hover over a suggestion or focus it with the keyboard to pause the rotation.

**Click the orb for the next suggestion. Click the bubble to copy it.** Open your AI assistant, paste the question into the chat and send it. For a request about the current page or film, use an assistant connected to this classroom.

Copying works offline, leaves playback running and sends nothing. If your browser blocks copying, the question is selected so you can copy it manually.

## Choose a language

The page contains English and Simplified Chinese. A supported `lang` parameter takes priority over the last manual or Agent choice in `cl-locale`. First visits default to English regardless of browser language. Following a shared link does not overwrite the saved preference. Switching works with storage disabled.

- `?story=0&lang=en` opens the English prologue. `?story=3&lang=zh-CN` opens Act III in Chinese. Scene indices run from 0 to 7.
- `?place=room&lang=en` and `?place=room&lang=zh-CN` enter the same room. `zh` is an alias for `zh-CN`.
- Use **中文** or **EN** to keep your place in a story, open book or film. The cinema also has a separate caption and narration selector. User-authored cards, personal film text and quotations stay in their original language unless an alternate track is supplied.
- Search in either language. Try `零点`, `Alpoge` or `7／8`. The library retains the query and filters. A guide retains its expanded credits and reading position. A running calculation continues while its labels change.
- In the page, call `window.PresentationApp.setLanguage('zh-CN')` and inspect `window.PresentationApp.getClassroomState().language`. A connected Agent can use [MCP or CLI](../mcp/README.en.md).

## Maintain translations

The [message files](i18n/) pair English (`en`) with Simplified Chinese (`zh-CN`) by component. Use a literal key such as `uiText('books.next')` or a static `data-i18n` attribute. Keep the same placeholders in both editions. Their order may differ.

When a count changes the wording, use a plural entry such as `{"count":0,"one":"{0} zero","other":"{0} zeros"}`. The number in `count` identifies the argument, starting at zero. Give every form required by `Intl.PluralRules` the same placeholders. Chinese can use a single string. Check 0, 1 and 2 in context.

1. **Records.** Keep the IDs, numbers, URLs and evidence codes in the [shelf](shelf.json), [snapshot](research/archives.json) and [catalog](catalog.json). Match each [English translation](i18n/en/content.json) by record ID and field path. Put only the Chinese fields that need editing in [Chinese corrections](i18n/zh-CN/content.json). Check both editions when a source changes. Each `sourceSha256` is the SHA-256 of the UTF-8 bytes of `JSON.stringify` applied to the original field object in [visitText](i18n/locale.cjs) order.
2. **Built-in films.** Keep the original tracks in the snapshot. In the English record for each film, `tracksSha256` covers the original shots in order. Hash the UTF-8 bytes of `JSON.stringify` applied to the list of `[id, narration, narrationEn]` arrays. Edit [the classroom scripts](i18n/narration.json) by film and shot ID. Put the two spoken lines in `en` and `zh-CN` and the on-screen questions in `title.en` and `title.zh-CN`. The player, speech service and MP4/SRT exporter use the same script. Two shots in Family 003 also use `cue`. The question mark in `hypothetical-zero` illustrates a possible position at 3/4. The label in `formal-scope` identifies applications left out of the Lean proof. [Node entry points](i18n/content.mjs) load the same editions as the browser. Personal films and cards keep their author’s wording.
3. **Guides.** Align the second-level headings of the three [English guides](i18n/en/guides/) with the Chinese originals so that switching languages preserves the current page. Record both file hashes in the [guide manifest](i18n/en/guides.json).

Run `npm run i18n:check` to check message references, plural forms, placeholders, untranslated text, source hashes, default labels, both brand names and the film scripts. The build runs these checks too. Review mathematical scope separately. Test long captions, equations, map labels and reading notes on a narrow screen and in landscape.

Check the diagram labels as you listen to the narration. The [source digest](i18n/locale.cjs) covers each `label` under `shots.<shot ID>.visual.params`, including labels that were already in English. The Chinese edition translates “Corollary 1.2” on screen. It keeps MIT in the diagram and reads the full name of the institute aloud in Chinese.

## Export an MP4 and subtitles

The [renderer](../scripts/render-storyboard.mjs) uses local Chrome, FFmpeg and FFprobe. Use separate paths for different editions.

```sh
node scripts/render-storyboard.mjs --archive archive:oai-family-003 --lang en --out .local/video/003.en.mp4
node scripts/render-storyboard.mjs --archive archive:oai-family-003 --lang zh-CN --orientation portrait --out .local/video/003.zh-CN.mp4
```

Use `--storyboard FILE` to render an exported personal film instead. English is the default. `--language` is an alias for `--lang`. The renderer selects a track per shot and writes matching `.srt` subtitles alongside the MP4.

Set `--chrome PATH` if needed. On macOS, `say` supplies narration. Use `--voice NAME` to select a voice or `--no-voice` for silence. Check `voiceUsed`, `silentShots` and each shot's `narrationLanguage` in the result to see what was actually used.

Watch each film at normal speed. Does each spoken cue match what the viewer can see? Leave time to look at the diagram. Compare `audioDuration` with the source shot length, since the exporter can extend a shot to fit a long recording. A still image should show the completed chart. The local macOS speech service and the exporter use the same [speech rates](i18n/locale.cjs). Other voices and browsers can take a different amount of time.

To check Chinese line breaks, switch just the audio track to Chinese in the English classroom. Then inspect the portrait export. Look for breaks inside mathematical terms and for closing parentheses stranded on a line of their own.

## Walk through the page

Append a query to the page URL. Use `?view=2d` for the flat reading view.

| Stop | Query | Try this |
|---|---|---|
| Overview | `?place=front` | Choose the story or free exploration |
| 01 Steps | `?place=isles` | Find a prime and compare the gaps around it |
| 02 Waves | `?place=waves` | Vary the number of waves and examine the approximation |
| 03 Lamps | `?place=lamps` | Select a lamp and compare neighboring gaps |
| 04 Red line | `?place=sea` | Move the first lamp and distinguish a thought experiment from the data |
| 05 Classroom | `?place=room` | Inspect six boards, the east shelf, the cinema and the iPad |

## Where to edit

- The [catalog](catalog.json) declares guides, books, courses and links. Update the corresponding SHA-256 when an [embedded original](guides/) changes.
- [Runtime assets](assets/) include `classroom.glb`, Three.js, `zeros-100.csv` and `primes.csv`. The [asset adapter](adapters/runtime-assets.mjs) reads these directly. The repository's `data/` directory is historical.
- Check the [research update guide](research/UPDATE.en.md) and [library index](library-map.en.md) before changing the snapshot.
- The [template](unified/page.html) and [entry point](unified/app.js) tie together [navigation](unified/place-state.js), the [story](unified/world-story.js), the [classroom](unified/scene.js), the [reader](unified/book-reader.js) and [film graphics](unified/research-media.js).
- Record human comprehension using the [viewer test](viewer-test.en.md). Keep those results separate from browser checks and the [historical archive](../docs/archive/open-science/README.md).
