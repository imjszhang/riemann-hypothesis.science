# Task 001 source reading

Read on 2026-12-02 from OpenAI/math commit
`3344da59991ed94f9ba711217b29c1d760badfa6`. This is a source reading, not a
local verification of the proof. The retrieved originals, URLs, timestamps,
byte sizes and SHA-256 values are in `.local/sources/openai-math-3344da5/`.
Pass that directory to the experiment to include those originals and their
index in the actual run's `sources/` directory.

## The claim being explained

The September 30 manuscript's Theorem 1.1 (printed page 4) claims the absence
of zeros in the **open** half-plane Re(s) > 7/8 for the Riemann zeta function,
Dirichlet L-functions, and finite-order Hecke L-functions over Q(√−3),
allowing the principal pole at s=1. The line Re(s)=7/8 is not covered.
RH is the stronger assertion that all nontrivial zeta zeros have real part
1/2. Neither statement says “87.5% of RH has been proved.”
[Pinned manuscript](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/preprints/The-Quasi-Riemann-Hypothesis-September-30-2026/paper.pdf)

The mathematical comparison above concerns the statements, not the current
community status of RH. The dated paper's general status comments should
not be presented as live status. The manuscript's proof overview describes
an initial 11/12 bound and then a refinement to 7/8; our finite experiment
does not implement that argument.

The pinned Family 003 scope document lists the same families and explicitly
excludes later applications from its formalization scope. It also describes
a separate uniform real-zero gap result; that is outside this numerical
task. The repository README presents the collection as research outputs
with differing verification coverage.
[Family 003](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/docs/003.md)
· [Repository description](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/README.md)

## Formal artifacts actually read

The configured target is `OAI.riemannZeta_ne_zero_of_seven_eighths_lt_re`.
The challenge file is a target containing `sorry`; the configuration names
`OAI.NumberTheory.DirichletL.Nonvanishing` as the solution module. Reading a
challenge placeholder does not identify a defect in the solution. The
solution entry calls `SevenEighths.ProbeFinalAssemblyUnconditional.zeta_nonzero`.
This reading does not check its dependency proof.

The permitted axioms in this configuration are `propext`, `Quot.sound` and
`Classical.choice`; `enable_nanoda` is false. The pinned Lean toolchain is
4.34.1. These are configuration facts, not this project's checker results.
[Configuration](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/ComparatorChallenges/QuasiRiemannHypothesis.json)
· [Solution entry](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/OAI/NumberTheory/DirichletL/Nonvanishing.lean)

The zeta Lean endpoint has no explicit `s ≠ 1` premise; its statement uses
Mathlib's function definition. The classical analytic description above
keeps the pole qualification. This reading does not establish the semantics
of the totalized value at the pole by replaying Lean.

## What the experiment contributes

For N indexed critical-line approximations, solve separately at 30 and 60
decimal digits. At each precision record the residual, then reevaluate the
same binary approximation at 80 digits. Keep both residuals distinct.
Saving a short decimal representation and parsing it back would change the
input; the script preserves the original mpmath object and records its exact
dyadic representation for audit.

`zetazero` constructs critical-line approximations. Seeing Re(s)=1/2 in its
output is therefore not an independent check for zeros off that line.
Finite outputs do not prove RH, the 7/8 theorem, or an independently complete
enumeration. The displayed 7/8 boundary comes from the source claim.
[mpmath documentation](https://mpmath.org/doc/current/functions/zeta.html#zetazero)

The old classroom's Alpöge / Lean materials have their own authors, proof
targets and verification logs. They are not evidence for this OpenAI target.
No old result or verification status is inherited by this experiment.

## Reading scope

Actually read: repository README, Family 003 scope, manuscript README,
manuscript abstract and introductory statement/overview (printed pages 1–5),
Comparator README/configuration/challenge, solution entry, and toolchain.
The complete 199-page PDF was downloaded and hashed but not fully reviewed.
No Lean/Comparator/kernel replay was run. The package-level Apache-2.0
LICENSE was downloaded with the fixed source snapshot; classroom assets
remain a separate licensing question.
