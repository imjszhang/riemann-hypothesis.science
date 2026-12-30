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
| Four floors, six guided routes, source comparisons, plots, relief and seminar slides | Built in, including flat controls | Available |
| Notebook, projects, selected materials and briefs | Browser storage and in-page drafts | Sharing a brief adds a file to the local service |
| Research updates and paper revisions | Import candidate JSON or read the snapshot | Also check online on demand or read the local cache |
| Checking linked runs and marking original figures | Read saved notes | Requires the original experiment files and linked reply cards |
| Narration | Depends on the browser and OS. Playback may require a click. | Can also use a configured speech backend |
| Live Agent commands, personal cards and film library | Unavailable | Provided by the local service |
| External courses and papers | Require a network connection | Require a network connection |

The preview stores personal cards in `.local/research-board.json` and films and speech caches in `.local/user-films/` by default. [Python experiments](../research/starters/README.en.md) run separately. Viewing the page requires no Python installation.

## Explore the research building

Inside the classroom, click the architectural model to the left of the desk or press **M**. Choose a question for a guided reading, or jump straight to a floor or instrument. From outside, select a floor on the façade. The newspaper stand on the right opens the **Reading room**. It brings together bookmarks, project review dates, leads and replies. Refreshing it reads existing records only.

| Question | Where to start |
| --- | --- |
| What has changed since my last visit? | **2F · Observatory**. Select topics at the telescope. Use the armillary sphere to check sources, compare observations in the log and take leads to the typewriter. Put two papers or two versions on the reading desk. The evidence astrolabe traces claims to sources in the dated archive. |
| Do more waves reduce error everywhere? | **3F · Laboratory**. Compare two truncations at one sample. Inspect zero spacings or open **Run a study → ζ relief** to select a point on the surface or flat chart. Export the CSV, prepare a plan and have an Agent run it. Use Run review when the reply arrives. |
| How can someone else check this? | **4F · Seminar room**. Compare archive entries, open a source through the card catalog and organize notes into a project. Present selected material as questions. Space reveals evidence and the arrow keys change slides. Turn open questions into a follow-up brief. |

**Move around.** In an upper-floor overview press **V** to walk. Drag to look around, use WASD or the touch joystick to move, and press **E** to inspect a nearby instrument. Use **1–4** in the guide or upstairs to change floors. Ground-floor number keys still select boards. **Esc** takes you back one step. Flat controls remain available without WebGL.

**Share a position.** Use the link icon to copy a location or Agent command, or add a stop to the route workshop. Arrange up to eight stops, write cues and save the route to the notebook or a JSON file. A location contains public settings including paper IDs you put on display and any local observation times you pin. Review your captions before sharing a route file.

**Compare one moment.** In the check log, select a cell or press a brass key under the cabinet. The gold column holds the same batch across sources. Separate skipped and failed checks from changes. You can pin a digest edition before copying its link. Download the digest to keep the evidence after local history rolls over.

**Ask an Agent.** Open **4F → Ask an Agent → Connect**. Copy the invitation to an Agent with access to your machine. An echo confirms that the page received a command. Review the question, materials and expected output. Choose **Share with local Agent**, then pass the receipt or request ID to the Agent. The page does not call a model. A linked reply appears in the notebook and on the iPad. Withdrawing deletes the shared request file only. Previously read copies, cards and runs remain separate.

**Follow a suggestion.** Ask the Agent to “leave me a slip with suggest and keep my place.” Click the sign beside the owl or press **M** to see up to three slips. Choose one to inspect its exact instrument settings, or follow the slips in order. Save the route to the notebook before refreshing the page.

**Exchange seminar material.** [Open Guest slides](http://127.0.0.1:4173/presentation.html?place=room&floor=4&station=journal&panel=guest&lang=en) and choose **Play the sample · Two points and a region**. In the 4F notebook, select records, open Materials and review the text before downloading its JSON. A reader opens `reading-notes.json` using **Guest slides** above the projector or under Materials. Files support 1–32 slides, up to 256 references and 1 MiB. Present them separately, write questions or try supported settings in the lab. Ejecting the file or reloading clears the temporary questions. Check quotations and citation numbers in the draft before sharing. The file stays separate from the notebook and run records. Switch languages in the projector to change the sample, its handout and the source text in a new Agent draft. Your questions and imported files keep their original wording.

**Inspect a figure.** Check one or two linked runs at Run review. For a verified prime-wave or critical-strip PNG, click a dial or **Inspect original figures**. Mark a region. Arrow keys move the box, Shift resizes it and Alt steps by one pixel. Notes retain the run IDs, digests and selections. Reopening checks the files again. Pixel ranges start at the top left and exclude the bottom and right edges. Use the numerical output to check mathematical values.

Try [the research watch](http://127.0.0.1:4173/presentation.html?place=room&trail=latest&lang=en) or [the ζ relief](http://127.0.0.1:4173/presentation.html?place=room&trail=relief.2&lang=en) on the default preview port. Browser storage depends on the profile and address. A different port, a private window or a standalone file may show a different notebook. Export materials and retain run directories for long-term work. See [research updates](research/UPDATE.en.md) and [Agent commands](../mcp/README.en.md).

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
