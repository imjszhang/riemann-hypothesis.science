# Research guide

**English** · [简体中文](README.md)

To check a mathematical claim, start with its dossier and compare it with the original source and verification record. For a repeatable first experiment, compute the first five zeros.

| Question | Where to look |
|---|---|
| How do steps, waves and lamps fit together? | [First steps](../presentation/i18n/en/guides/beginner-start.md) · [7/8 and 1/2](../presentation/i18n/en/guides/seven-eighths-guide.md) |
| Which books and courses should I try? | [Reading paths](../presentation/i18n/en/guides/resource-roadmap.md) |
| Where does the story or a claim come from? | [Story notes](HISTORY.en.md) · [Source register](SOURCES.en.md) · [Claims and evidence](CLAIMS.en.md) |
| Which records appear in the classroom? | [Library index](../presentation/library-map.en.md) · [Original snapshot](../presentation/research/archives.json) · [Updates](../presentation/research/UPDATE.en.md) |
| How can I calculate and plot the data? | [Five Python starters](starters/README.en.md) · [Classroom zero table](../presentation/assets/zeros-100.csv) |

Each translated register links back to its Chinese original and preserves the scope and dates of the earlier review.

Read the current snapshot in English from the repository root. The same IDs work with `--lang zh-CN`.

```sh
npm run classroom -- search "零点" --lang en
npm run classroom -- read claim:finite-not-proof --lang en
```

The OpenAI/math Family 003 work, the material from Alpöge and the Lean community, and OpenAI/math Family 384 have distinct claims and evidence. The project's independent Lean and Comparator replay remains `not-run`. External verification records describe work done elsewhere.

Earlier experiments, guides, films and tasks retain their original locations for traceability. See the [historical research guide](../docs/archive/open-science/research.md).
