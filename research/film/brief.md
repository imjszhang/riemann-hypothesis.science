## Research explanation film briefing

**Suggested runtime: 5 minutes 25 seconds.** Use `presentation.html` v3 as the visual guide. It brings together two separately attributed research lines: the inherited Alpöge classroom and the OpenAI/math Family 003 study with the N20 and N40 precision experiments.

### 0:00–0:45 · The question

Open on the complex plane. Mark the critical strip \(0<\operatorname{Re}(s)<1\), then draw the critical line \(\operatorname{Re}(s)=1/2\). The Riemann hypothesis asks whether **every nontrivial zero** of the Riemann zeta function lies on that line. Keep the word *every* visible. The film will return to it when the sample points appear. Introduce the other vertical line, \(\operatorname{Re}(s)=7/8\), when explaining what it means for an open region to be zero-free.

### 0:45–1:40 · The inherited classroom and its evidence

Credit L. Alpöge and the original classroom contributors. Use the six chapters and 21 figures to orient the viewer, then open the historical reader for the five Lean declarations. Two state the zeta conclusion in different forms. The other three concern Dirichlet \(L\)-functions, including a right-half-plane nonvanishing statement and critical-strip statements for all and for primitive characters.

Show one declaration next to its archived axiom and statement-comparison entries. Explain that the external checker logs record what their providers ran and reported. The inherited local audit matched the five declarations to their logged statements and axiom lists and matched four local log checksums to the published entries. Those checks establish agreement across the archived records. Attribute the reported checker results to their providers. This project did not independently run Lean or Comparator. [Alpöge announcement](https://alpo.ge/remark.pdf) · [MIT verification files](https://math.mit.edu/~drew/grh/)

### 1:40–2:25 · The separate OpenAI/math result

Shade the region strictly to the right of \(7/8\), leaving the boundary line visible. The pinned September 30 manuscript’s Theorem 1.1 claims zero-freeness in that open half-plane for the zeta function, Dirichlet \(L\)-functions, and finite-order Hecke \(L\)-functions over \(\mathbb{Q}(\sqrt{-3})\), with the principal pole at \(s=1\) allowed. The theorem leaves the boundary itself outside its scope. For zeta, the two questions are visually distinct: can zeros occur anywhere in the shaded region, and must every nontrivial zero lie exactly on the line at \(1/2\)? Credit the theorem to the manuscript and explain Family 003 using its pinned scope document. [Pinned manuscript, Theorem 1.1](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/preprints/The-Quasi-Riemann-Hypothesis-September-30-2026/paper.pdf) · [Family 003](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/docs/003.md)

### 2:25–4:10 · What the Notebook measured

Switch between N20 and N40. The Notebook computed each indexed root approximation twice, at 30 and 60 decimal digits. That yields 40 rows for N20 and 80 for N40. For each approximation, it recorded the working-precision residual \(|\zeta(s)|\) and reevaluated the same stored binary approximation at 80 digits. The 80-digit step evaluates the function more precisely at the same point. It neither finds a new root nor rounds the point through a displayed decimal.

Plot the maximum **80-digit reevaluated residual** for each root precision on a logarithmic scale:

| Run | 30-digit roots | 60-digit roots |
|---|---:|---:|
| N20 | \(1.2760742488\times10^{-29}\) | \(1.11106111112\times10^{-59}\) |
| N40 | \(2.2735638608\times10^{-29}\) | \(1.79844175978\times10^{-59}\) |

Both samples show a decrease of roughly 30 orders of magnitude in the maximum reevaluated residual. The comparison measures how close the function values are to zero at the computed points. Show the working-precision residuals separately so viewers can distinguish changes in the root approximation from changes in evaluation precision.

### 4:10–5:25 · Evidence, limits, and how to continue

Return to the complex plane. The points appear on the critical line because `mpmath.zetazero` constructs critical-line approximations. A small residual supports the quality of an approximation at a sampled point. The experiment supplies neither an independent completeness certificate nor a search for zeros elsewhere in the strip. The unified presentation organizes the source claims, archived checks, and new measurements so each can be inspected on its own terms.

Close by showing how to Fork the session, preserve the existing runs, change one parameter such as the precision pair, and save the resulting residual comparison as a new run. The scientific limit is clear: the finite experiment establishes neither RH nor the 7/8 theorem, and assembling the presentation adds no proof verification.

**Research references.** The inherited `verification/formal_reading.md` indexes the historical statements and verification records. The actual numerical results are in `extensions/openai-7-8/runs/n20/run-report.md` and `extensions/openai-7-8/runs/n40/run-report.md`. [mpmath `zetazero` documentation](https://mpmath.org/doc/current/functions/zeta.html#zetazero)
