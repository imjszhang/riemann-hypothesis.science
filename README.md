# Riemann-Hypothesis.science · The Critical Line

**English** · [简体中文](README.zh-CN.md)

Why does the prime staircase rise at 4 and 9? Add waves from the zeros of the Riemann zeta function and watch the steps take shape. Compare the gaps between 100 lamps, then open a book in the classroom and trace a claim back to its source.

**The whole classroom fits in one HTML file.** Open `presentation.html` in your browser to explore the built-in scenes, guides, tables and three short films. Start the local preview if you want an Agent to turn pages, move the camera or send results to the iPad.

## Open the classroom

Already installed the official 0.2.0-alpha.1 classroom? Select **Copy upgrade prompt** under [How it works](https://riemann-hypothesis.science/?lang=en#start) and paste it into your local agent. Keep the same browser profile and preview address to see your saved work.

[Local classroom releases](classroom/README.md) · Use the versioned package to open the offline page, verify the download or return to an earlier version.

From a source checkout, use Node.js 22.13 or later and run this command at the repository root.

```sh
npm run preview
```

Follow the printed link, usually [the local preview](http://127.0.0.1:4173/presentation.html). Press Ctrl+C to stop the server. The build and preview use Node.js alone. Run `npm ci` for the full test suite or the archive tools.

The first visit starts in English. Use **中文** or **EN** to switch in place. The browser remembers your choice where local storage is available. For a link in a specific language, use [English](http://127.0.0.1:4173/presentation.html?story=0&lang=en) or [简体中文](http://127.0.0.1:4173/presentation.html?story=0&lang=zh-CN) on the default port, or run `npm run preview -- --lang zh-CN`.

| Destination | How to reach it |
|---|---|
| Opening story | The story starts from the beginning every time you open the main page. Select **Skip** to explore on your own or **Story** to watch it again. |
| Compare two lamps | Append `?place=lamps` |
| Books, blackboards and films | Append `?place=room` |
| Flat reading view | Append `?view=2d` |
| A file you can copy | Run `npm run presentation:build` and open `.local/build/presentation.html` |

## Work with an Agent

Ask a connected Agent to “switch to Chinese and keep my place” or “switch back to English.” The tool is `classroom_set_language`. The language control inside the cinema changes only the film’s captions and narration.

List the 23 books or search in either language, even with the browser closed. The last four commands below use the live preview.

```sh
npm run classroom -- books
npm run classroom -- search "零点" --lang en
npm run classroom -- state
npm run classroom -- language en
npm run classroom -- board 3
npm run classroom -- book archive:oai-family-003 --page 1
```

Offline queries and calculations have their own `--lang` option. Personal cards, films and audio caches stay on the computer. External papers and courses require a network connection.

- [Build, languages and film export](presentation/README.en.md) · [Agent tools and CLI](mcp/README.en.md) · [Python experiments](research/starters/README.en.md)
- [Research guide](research/README.en.md) · [Library index](presentation/library-map.en.md) · [Claim register](research/CLAIMS.en.md)

## What the classroom can establish

The OpenAI/math Family 003 claim concerns the open half-plane `Re(s) > 7/8`. The boundary is excluded. The classroom treats Alpöge’s proof of the Riemann hypothesis (RH), the external checks of that proof and the Family 384 claim about number fields separately. Check the source, authors and verification status for each. The 100 lamps represent a precomputed sample. A finite sample cannot prove RH or a zero-free theorem.

See the [project goals](PROJECT.en.md), [roadmap](ROADMAP.en.md), [contributing guide](CONTRIBUTING.en.md), [work log](STATUS.md) and [historical archive](docs/archive/open-science/README.md). The work log and [website deployment guide](website/README.md) are primarily in Chinese.

This is an independently maintained project. Original code and documentation are licensed under [Apache-2.0](LICENSE). Third-party sources, models, data and code retain their respective credits and licenses, including the [NOTICE](NOTICE) and [Three.js license](presentation/assets/Three-LICENSE.txt).
