# The Critical Line · Library index

**English** · [简体中文](library-map.md)

The built-in material was checked through 2026-12-27. The [research snapshot](research/archives.json) supplies dossiers and films. The [catalog](catalog.json) supplies study guides and external reading. The [east shelf](shelf.json) selects material from both and adds a Python manual, a claim register and open questions. Shelf and catalog counts refer to different collections.

Run `npm run classroom -- read ID --lang en` with a dossier, catalog or film ID below. Source and claim IDs from the snapshot work too. Use `--lang zh-CN` to read the same record in Chinese.

## Research dossiers

| Date | ID | Title |
|---|---|---|
| 2026-12-12 | `archive:oai-family-384` | OpenAI/math Family 384 · The extended Riemann hypothesis for Dedekind ζ functions |
| 2026-09-30 | `archive:oai-family-003` | OpenAI/math Family 003 · A zero-free half-plane beyond 7/8 |
| 2026-11-20 | `archive:alpoge-rh` | Alpöge’s Lean proof of RH and the external checks |
| 2026-12-24 | `archive:arxiv-2612-41354` | Sono · A criterion for QRH for automorphic L-functions |
| 2026-12-23 | `archive:arxiv-2612-39589` | Conrey et al. · Record peaks of ζ, assuming RH |
| 2026-12-23 | `archive:arxiv-2612-39031` | Eto · Arithmetic tensor geometry in the proofs by Alpöge and OpenAI |

## Catalog

| Kind | ID | Title |
|---|---|---|
| guide | `guide:beginner-start` | [First steps and tour map](i18n/en/guides/beginner-start.md) |
| guide | `guide:resource-roadmap` | [A reading path through books, courses and papers](i18n/en/guides/resource-roadmap.md) |
| knowledge | `kb:source-guide` | [The 7/8 boundary and zeros on the critical line](i18n/en/guides/seven-eighths-guide.md) |
| course-video | `course:quanta-rh-explained` | Quanta Magazine — The Riemann Hypothesis, Explained |
| course-video | `course:numberphile-rh-frenkel` | Numberphile — Riemann Hypothesis (Edward Frenkel) |
| course-video | `course:3b1b-zeta-analytic` | 3Blue1Brown — Visualizing the Riemann zeta function and analytic continuation |
| course-video | `course:mit-18-781-number-theory` | MIT OCW 18.781 — Theory of Numbers |
| course-video | `course:mit-18-785-number-theory-1` | MIT OCW 18.785 — Number Theory I |
| book | `book:du-sautoy-music-of-the-primes` | The Music of the Primes |
| book | `book:derbyshire-prime-obsession` | Prime Obsession |
| book | `book:mazur-stein-primes-rh` | Prime Numbers and the Riemann Hypothesis |
| book | `book:edwards-riemanns-zeta` | Riemann's Zeta Function |
| book | `book:titchmarsh-zeta` | The Theory of the Riemann Zeta-Function (2nd ed.) |
| literature | `lit:bombieri-clay-2000` | Problems of the Millennium: The Riemann Hypothesis |
| literature | `lit:conrey-ams-2003` | The Riemann Hypothesis (Notices of the AMS, 2003) |
| literature | `lit:riemann-1859-wilkins` | Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse (1859) |
| literature | `lit:openai-quasi-rh-2026` | The Quasi-Riemann Hypothesis (2026-09-30) |
| literature | `lit:alpoge-remark-2026` | Alpöge (2026) — Author Remark on Riemann Hypothesis |
| literature | `ref:lmfdb-zeros` | LMFDB · Table of zeros |
| literature | `ref:dlmf-zeros` | NIST DLMF · Zeros of ζ |
| literature | `ref:mpmath-zeros` | mpmath · Zeta zeros |
| literature | `ref:lean-joint-statement` | Lean FRO and Mathlib Initiative joint statement (21 November 2026) |

## Numerical tools

These are internal IDs in the [browser module](unified/research-tools.js). The classroom iPad shows the research overview and feed. For a repeatable experiment with your own inputs, see the [local scripts](../research/starters/README.en.md).

| Tool ID | Use |
|---|---|
| `zero-calculator` | Calculate zeros on the critical line by index or height and copy a Python command. |
| `zeta-viewer` | Evaluate ζ at σ + it and inspect its magnitude. |
| `prime-zero-workbench` | Compare the exact ψ(x) staircase with a truncated explicit formula and its error. |
| `spacing-stats` | Compare normalized gaps with Poisson and the Wigner approximation for GUE. |
| `data-table` | Inspect the first 100 zeros and prime counts. |

## Code and methods

| Python file | Use |
|---|---|
| [`zero_calculator.py`](../research/starters/zero_calculator.py) | Calculate zero heights and neighboring gaps. |
| [`zero_spacing.py`](../research/starters/zero_spacing.py) | Compare normalized gaps with reference curves. |
| [`zeta_value.py`](../research/starters/zeta_value.py) | Use mpmath to evaluate ζ at a chosen point. |
| [`explore_prime_waves.py`](../research/starters/explore_prime_waves.py) | Plot weighted prime steps and finite wave approximations. Override the data with `--zeros-csv`. |
| [`explore_critical_strip_map.py`](../research/starters/explore_critical_strip_map.py) | Plot the magnitude of ζ on a finite grid with reference lines and zeros. |

## Films

The target lengths come from the snapshot. Actual duration depends on shot timing and narration.

| Film ID | Title | Target | Shots |
|---|---|---|---|
| `sb:family-384` | Family 384 · From 7/8 to the critical line | 76 s | 8 |
| `sb:family-003` | Family 003 · What does 7/8 mean? | 62 s | 6 |
| `sb:alpoge-rh` | Alpöge · A Lean proof of RH and its checks | 64 s | 6 |
