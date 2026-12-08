# Riemann Hypothesis 2026 — Proof Verification

**Evidence snapshot · 23 November 2026**

The Lean and Mathlib communities certified the formal statement and proof of the Riemann hypothesis released by Levent Alpöge on 20 November. The principal theorem targets Mathlib’s existing definition. Related declarations cover Dirichlet L-functions. This study matched the declarations to the external verification records and independently computed finite zeta and prime-distribution experiments. The full proof export was checked by external groups. Clay’s problem page still listed RH as unsolved on the snapshot date. [Joint statement](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/) · [Verification records](https://math.mit.edu/~drew/grh/) · [Clay](https://www.claymath.org/millennium/riemann-hypothesis/)

## Which zeros does the theorem cover?

For s = σ + it with σ > 1, ζ(s) equals the absolutely convergent series Σ n⁻ˢ and the Euler product over primes. Analytic continuation extends it meromorphically, with a simple pole at 1. The zeros at −2, −4, … are trivial. For every other zero the standard RH statement gives σ = ½. The completed function ξ(s) = ½s(s−1)π^(−s/2)Γ(s/2)ζ(s) satisfies ξ(s) = ξ(1−s). Conjugation and this symmetry pair zeros across the real axis and critical line. A symmetric pair can still lie away from that line, so the universal assertion requires a separate argument. [DLMF](https://dlmf.nist.gov/25.10) · [Mathlib definition](https://github.com/leanprover-community/mathlib4/blob/v4.33.1/Mathlib/NumberTheory/LSeries/RiemannZeta.lean)

Riemann’s 1859 paper connected prime counting with zeta zeros through an explicit formula. A zero with real part σ contributes at a scale involving x^σ. This helps explain why a uniform restriction on those real parts matters for prime-count error terms. Figure 14 measures a finite weighted prime-power sum, while the 2026 proof controls a more specialized weighted expression. [1859 paper](https://www.claymath.org/library/historical/riemann/german/Zeta.pdf)

## From a weighted sum to RH

Alpöge’s announcement describes using chains of theta lifts to play a role analogous to multiplicity in Stepanov’s function-field argument. His suggested chain length for a von Mangoldt sum of length X is on the scale √X. In Rubinstein’s version-two reading guide, sections I.5–I.8, an endpoint cost X/m competes with a cost m accumulated over m steps. Their two-term sum is minimized at m = √X by the arithmetic–geometric mean inequality. At X = 10,000 the minimum is 200. The interactive chain-length control and Figure 21 isolate this calculation. Other terms in the published bound depend on the auxiliary parameters k and n. [Author’s note](https://alpo.ge/remark.pdf) · [Rubinstein’s working exposition](https://www.math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/)

The guide combines the weighted inequality (M) with two auxiliary character estimates B and C. Its reduction obtains Estimate A, bounds the weighted error G(x) on sufficiently long intervals, and uses that control to exclude zeta zeros to the right of ½. The functional equation supplies the reflection to the other side. The guide traces (M) to thirteen hypotheses and identifies material still to be written out. Figure 19 diagrams this **expository reduction**. Figure 17 separately draws import edges extracted from the actual Lean source. [Guide, version 2](https://www.math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/zeta-paper_v2.pdf)

## Results of the local experiments

| Question | Experiment and observed result | Figures |
|---|---|---|
| Do the low zeros agree with a reference? | Compute the first 100 indexed ordinates at 45 working decimal digits, then match the archived LMFDB rows. The first is 14.13472514173469… and the hundredth is 236.52422966581621…. The maximum absolute difference, at the printed reference precision, is 2.2132 × 10⁻³¹ or less. | 1, 6, 7 |
| Can a different search recover crossings? | At 501 grid points from 8 to 54, form the real Hardy function. Refine every detected sign change with Brent’s method. All eleven heights agree with the indexed calculation within 4.84 × 10⁻¹³. Even-multiplicity zeros or close pairs could evade a sign scan. | 2, 3 |
| How accurately does the smooth count track the list? | At 0.25-height intervals from 10 through 236.5, the sampled count minus T/(2π)·[log(T/(2π))−1]−7/8 ranged from −0.9400 to 0.9517. The mean of 99 locally normalized gaps was 1.00376. The count uses the indexed list and carries no separate completeness certificate. | 8–10 |
| What changes across the critical strip? | A 49 × 131 grid sampled σ from 0 to 1 and t from 10 to 36. The magnitudes give the lectern relief, and the arguments give the cyclic phase map. The grid supports interpretation of shape at its stated resolution. | 4, 5 |
| How much do prime-count approximations miss by? | A sieve and a distinct combinatorial count agreed at six powers of ten. At x = 10⁶, π(x) = 78,498. Li(x) overshot by 129.55 and x/log x undershot by 6,115.59. Here Li(x) = Ei(log x). The Chebyshev sum ψ(x) was 999,586.60. | 11–14 |
| How fast does the Euler product converge? | With primes through 999,983 the absolute truncation error was about 0.033785 at σ = 1.25 and 1.11 × 10⁻⁷ at σ = 2. Real σ > 1 throughout. At σ = 3 the result approaches the precision limits of a double-precision product. | 15 |
| Does the functional equation survive a precision sweep? | Each side was assembled with Euler–Maclaurin sums at four nonsingular complex points. The largest absolute residual fell from 2.00 × 10⁻¹⁹ at 20 digits to 8.24 × 10⁻³⁹ at 40 digits (rounded). | 16 |

The high-precision root routine, Hardy function and reference table have distinct roles. The two local root searches use the same mpmath library. The decimal comparison uses the separately archived LMFDB data. The sampled finite experiments provide no general zero-free theorem. [LMFDB reference](https://www.lmfdb.org/zeros/zeta/)

## How the formal result was checked

The pinned source entry point, `Main.lean`, contains five theorems. A local script extracted their types and proof terms, matched their names to the external comparator output, and inspected the reported axiom dependencies. All five use `propext`, `Classical.choice` and `Quot.sound`. Four downloaded MIT logs matched their published SHA-256 sums. The comparator log reports 1,468,418 accepted solution declarations. The nanoda process log records exit status zero. Figures 17 and 18 show the source slice and audit matrix. [Pinned source](https://github.com/leanprover-community/riemann-hypothesis/blob/40e56bab026552e089d7afcfeff08d2defb9c005/src/Main.lean) · [MIT evidence](https://math.mit.edu/~drew/grh/)

Matching a downloaded log hash verifies file identity against the published manifest. Checking its contents establishes what the external verifier reported. A local kernel replay would require the complete export and substantially larger resources. MIT reports 61,570,595,788 bytes for the unpacked solution alone and roughly 100 GB RAM for the full comparator route. This machine has 16 GiB RAM. The run therefore retained exact theorem statements, public logs, independent numerical tests and their limitations. [Resource estimate and replay status](https://math.mit.edu/~drew/grh/)

## Reproduction

Open `research_notebook.ipynb` to inspect and run the cross-checks. `calculations/analyze.py` recomputes the raw numerical tables. `calculations/verify.py` checks independent prime counts, reference decimals, declarations and hashes. `calculations/figures.py` regenerates the numbered PNG/SVG atlas. Run these from a Python environment with NumPy, SciPy, mpmath and Matplotlib. Versions appear in `results/summary.json`. Source identities, retrieval times and input hashes are in `sources/index.json`.

`Proof Classroom.html` embeds the Blender model, Three.js, the figure atlas and the formal proof reader. `scene/classroom.blend` and `scene/classroom.glb` contain the editable and exchange geometry. Open the classroom from the session’s Files panel to tour the six boards. The Evidence tab contains executable code and the records for each result.

