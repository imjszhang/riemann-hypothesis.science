# Source register

**English** · [简体中文](SOURCES.md) · [Claims and evidence](CLAIMS.en.md) · [Story notes](HISTORY.en.md)

This translation preserves the dates, links and assessment of each entry in the original register. It describes prior source checks. It reports no new retrieval, Lean build, Comparator run or numerical experiment.

When you save an original in a working session, record the retrieval time, file SHA-256, license and location separately. Distinguish inspecting a source from reproducing the work locally.

## OpenAI/math Family 003

The initialization review pinned `main` at **`3344da59991ed94f9ba711217b29c1d760badfa6`** (upstream timestamp 2026-11-25 00:18:47 UTC). Compare revisions before updating the case or its citations.

| ID | Original source | Use and limits |
|---|---|---|
| OAI-README | [Repository overview](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/README.md) | Describes original research materials, different stages of verification and release notes. Review status varies by manuscript. |
| OAI-003 | [Family 003 formal scope](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/docs/003.md) | Describes the 7/8 result and the formal coverage. Some later applications are excluded. |
| OAI-PAPER | [Main manuscript and citation, 2026-09-30](https://github.com/openai/math/tree/3344da59991ed94f9ba711217b29c1d760badfa6/preprints/The-Quasi-Riemann-Hypothesis-September-30-2026) | The first case's primary paper on the 7/8 zero-free half-plane for zeta and related L-functions. |
| OAI-ALT | [Alternative 11/12 proof, 2026-10-05](https://github.com/openai/math/tree/3344da59991ed94f9ba711217b29c1d760badfa6/preprints/The-Quasi-Riemann-Hypothesis-October-5-2026) | Further reading. The README credits human writing assistance. A later date does not imply a stronger result. |
| OAI-CHECK | [Comparator instructions](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/ComparatorChallenges/README.md) | Official verification entry point. Requires additional tools and a matching environment. |
| OAI-CONFIG | [QuasiRiemannHypothesis.json](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/ComparatorChallenges/QuasiRiemannHypothesis.json) | Target theorem, solution module and permitted axioms. The pinned configuration leaves nanoda disabled. |
| OAI-SOLUTION | [Nonvanishing.lean](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/OAI/NumberTheory/DirichletL/Nonvanishing.lean) | Entry point to the proof. The project had yet to replay its dependencies. |
| OAI-TOOLCHAIN | [lean-toolchain](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/lean-toolchain) | This snapshot specifies Lean v4.34.1. Record any change of toolchain explicitly. |

The upstream README describes the manuscripts as original research materials. The project used the Family 003 scope document to describe what the authors formalized. Independent local verification has a separate status.

## Tools and historical package versions

The Open-Science rows record the [archived lifecycle work](../docs/archive/open-science/README.md). The standalone classroom builds independently.

| ID | Original source | Use and limits |
|---|---|---|
| OS-145 | [Open-Science v1.4.5](https://github.com/aipoch/open-science/releases/tag/v1.4.5) (commit `82fe6d4844b3dd3b916e8c8669d7f4aab598345b`) | The sole lifecycle acceptance target from 2026-12-20. Product documentation and source code alone cannot establish a successful run. |
| OS-140 | [Open-Science v1.4.0](https://github.com/aipoch/open-science/releases/tag/v1.4.0) | Historical baseline for the 2026-12-02 and 2026-12-03 checks. Those reports retain their original version. |
| OS-README | [v1.4.5 README](https://github.com/aipoch/open-science/blob/v1.4.5/README.md) | Import, Fork, export and research workflows for this version. Features on development branches may differ. |
| MPMATH | [mpmath zeta documentation](https://mpmath.org/doc/current/functions/zeta.html) | Defines `zetazero` as a numerical approximation to a zero on the critical line. Record the installed version for each experiment. |
| COMPARATOR | [Comparator documentation](https://github.com/leanprover/comparator/blob/master/README.md) | Comparison of a target with its solution, axiom checks and migration notes. Match the pinned OAI toolchain. |

## Independent sources for Alpöge and the earlier classroom

These sources concern the work described in the earlier material. They supply no verification of OpenAI's 7/8 result.

| ID | Original source | Use and limits |
|---|---|---|
| ALPOGE-NOTE | [Author's note](https://alpo.ge/remark.pdf) | Alpöge's account of the work with Claude. Keep its authorship and timeline separate. |
| LEAN-RH | [Joint statement by Lean FRO and the Mathlib Initiative](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/) | The 2026-11-21 statement on verification of the full RH statement and Alpöge's formal proof. |
| MIT-RH | [Andrew Sutherland's verification record](https://math.mit.edu/~drew/grh/) | External reconstruction, statement comparison and kernel checks. Credit these checks to the external reviewer. |
| COMMUNITY-RH | [Community repository](https://github.com/leanprover-community/riemann-hypothesis) | At the time of the register the main branch had moved to a shorter version. A separate branch retained the original. Pin the version used. |
| CLAY-RH | [Clay problem page](https://www.claymath.org/millennium/riemann-hypothesis/) | Background and the status displayed by the institution. Report formal verification statements and any prize process separately. |

The earlier classroom report used a 2026-11-23 evidence snapshot and explicitly recorded that a full local kernel replay was incomplete. It offers an example of how to organize materials. Record the source, version, author, license and changes for each asset you actually reuse.

## Updating an entry

Record the old and new commits, the reason for the change and the affected claims. If a source disappears or cannot be checked, flag the issue and keep the original entry. For contemporary claims about RH, identify the institution, date and exact conclusion. Avoid unsupported generalizations about an unresolved problem or universal acceptance.

## Sources added or revisited on 2026-12-27

The original register records retrieval and inspection on 2026-12-27, with copies in `.local/research-fetch-2026-12-27/` outside version control. These entries support the dossiers and claims in the [classroom snapshot](../presentation/research/archives.json). Source inspection did not include a local Lean build or Comparator run.

| ID | Original source | Use and limits |
|---|---|---|
| OAI-384-DOC | [Family 384 scope](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/lean/docs/384.md) | The authors list three Comparator targets covering classical RH, GRH for primitive Dirichlet characters and ERH for Dedekind ζ functions of all number fields. |
| OAI-384-PAPER | [Family 384 preprint, December 11, 2026 edition](https://github.com/openai/math/tree/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/preprints) | The review covered the abstract, introduction, Theorem 1.1, Corollary 1.2 and Section 1.2. It did not read Section 2 in full. |
| OAI-384-LEAN | [ExtendedRiemannHypothesis.lean](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/lean/OAI/NumberTheory/DedekindZeta/ExtendedRiemannHypothesis.lean) | Comparator target statement. The `sorry` placeholder occurs in the comparison template. The proof itself is separate. No local Lean replay. |
| OAI-384-HECKE-ARTIN | [HeckeArtin.lean](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/lean/OAI/NumberTheory/DedekindZeta/HeckeArtin.lean) | Hecke and Artin targets for Corollary 1.2. No local replay. |
| OAI-384-README | [openai/math README at 2c4c41bc](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/README.md) | Describes Family 384 and the repository's status as original research material. |
| OAI-HISTORY | [openai/math history.md at 2c4c41bc](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/history.md) | The authors' update history records the Family 384 commit at 2026-12-12T16:59:06Z. |
| MIT-SHORT | [Andrew Sutherland's check of the shorter proof](https://math.mit.edu/~drew/shortgrh/) | Page updated 2026-12-24, covering lsernau/grh-lean commit `72fead10` announced on 2026-11-25. The subject is Alpöge's shorter proof. It provides no check of OpenAI Family 384. |
| ARXIV-41354 | [arXiv:2612.41354](https://arxiv.org/abs/2612.41354) (Keiju Sono, 2026-12-24) | Criteria and obstacles for the quasi-Riemann hypothesis for automorphic L-functions. The paper does not prove QRH. |
| ARXIV-39589 | [arXiv:2612.39589](https://arxiv.org/abs/2612.39589) (Conrey et al., 2026-12-23) | Champions of the ζ function. The result assumes RH. |
| ARXIV-39031 | [arXiv:2612.39031](https://arxiv.org/abs/2612.39031) (Tokuhiro Eto, 2026-12-23) | A survey perspective on arithmetic tensor geometry through the work of Alpöge and OpenAI. |
| CLAY-RH-2026-12-27 | [Clay page for the Riemann hypothesis](https://www.claymath.org/millennium/riemann-hypothesis/) | On 2026-12-27 the page displayed “Active” and mentioned checks of 10 trillion zeros. No acceptance of a proof or award was displayed. |

### Additional checks recorded at that time

- The two MIT pages located on 2026-12-27 covered Alpöge's original and shorter proofs. They gave no direct support for the old “MIT verified ✓” label applied to OpenAI's extended claim in `assets/cinematic-classroom/codevideo_stage.js`. See the [claim register](CLAIMS.en.md).
- The three standalone scripts `research/starters/zero_calculator.py`, `zero_spacing.py` and `zeta_value.py` required only mpmath. The original record describes a clean Python 3.13 run with mpmath 1.4.1, with results under `.local/acceptance/2026-12-27-research-room/standalone/`.
