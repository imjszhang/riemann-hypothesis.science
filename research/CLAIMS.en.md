# Claims and evidence

**English** · [简体中文](CLAIMS.md) · [Source register](SOURCES.en.md)

This is a translation of the project's claim register. Each entry retains the scope, date and evidence level of its source. The entries span several project stages. In particular, the original experiment plan in C-004 and the later numerical results in C-014 have different scopes. The package target in C-007 belongs to the [historical project](../docs/archive/open-science/README.md).

For each public claim, identify the author, the version and the work actually performed here. This register records those distinctions. It does not certify a proof.

| ID | Statement | Evidence and limits at the time recorded |
|---|---|---|
| C-001 | OpenAI/math Family 003 presents a zero-free result for the zeta function in `Re(s) > 7/8` and associated formal material. | The project read pinned upstream documents and entry points. See OAI-003, OAI-CONFIG and OAI-SOLUTION. No local verification run was recorded. |
| C-002 | The 7/8 zero-free half-plane and the full Riemann hypothesis (RH) are different propositions. | Compare the exact statements. A boundary of 7/8 gives no percentage of progress toward RH. |
| C-003 | The formal scope of Family 003 includes related Dirichlet and Hecke results. Some applications in the paper are outside that scope. | Based on OAI-003. Retain the condition concerning the pole at 1 for the principal character and the precise scope of the Landau–Siegel conclusion. |
| C-004 | The project planned a finite numerical experiment to explain zeros and error. | The initial plan was `not-run`. A plan supplies neither numerical results nor a proof of RH. |
| C-005 | `zetazero` returns numerical approximations to zeros on the critical line. | The tool's documented construction fixes the real part at 1/2. Its output cannot independently rule out zeros off that line. |
| C-006 | Lean FRO and the Mathlib Initiative issued a verification statement about Alpöge's full RH result. | Independent external statement. See LEAN-RH and MIT-RH. Attribute it separately from OpenAI's results and the project's own checks. |
| C-007 | The native package lifecycle targeted Open-Science 1.4.5 from 2026-12-20, following 1.4.0. | Product acceptance target. Prior 1.4.0 results establish no compatibility guarantee for 1.4.5. The full 1.4.5 lifecycle remained pending in this record. |
| C-008 | Version v0.1.0 initialized the repository. | Delivery covered project files. It made no acceptance claim for a research package, film or mathematical verification. |
| C-009 | On 2026-12-12, OpenAI/math committed Family 384 at `2c4c41bc28c6b9ea621a8ca587988cfff55c269c`. The authors claim a proof and formalization of the extended Riemann hypothesis for Dedekind ζ functions of all number fields, including classical RH and GRH for primitive Dirichlet characters, with critical-line consequences for Hecke and Artin L-functions. | Author statement, preprint (December 11, 2026 edition) and formal targets supplied by the authors. The project read the scope, abstract, introduction, Theorem 1.1, Corollary 1.2 and Lean target files. The local Lean/Comparator replay was **`not-run`**. The search recorded on 2026-12-27 found no external check page for Family 384. |
| C-010 | The register records the announcement of Alpöge's full RH proof on 2026-11-20, the Lean FRO / Mathlib Initiative statement on 2026-11-21 and an MIT page describing reconstruction and kernel checks. The shorter proof (lsernau/grh-lean, announced 2026-11-25) has a separate MIT page updated 2026-12-24. | External statements and check pages. The work has different authorship from OpenAI's 7/8 result and Family 384. Keep verification records and institutional attributions separate. |
| C-011 | The MIT pages located on 2026-12-27 concerned Alpöge's original and shorter proofs. The search found no direct evidence there of a check of OpenAI Family 384. | The earlier review retrieved both pages and compared their titles, summaries and source links. Do not reuse the old film's “MIT verified ✓” label. |
| C-012 | arXiv:2612.41354 examines criteria and obstacles for the quasi-Riemann hypothesis for automorphic L-functions without proving QRH. The result in arXiv:2612.39589 assumes RH. arXiv:2612.39031 offers a survey perspective. | Abstracts only. None of these records provides verification of Family 384 or the 7/8 result. |
| C-013 | On 2026-12-27, the Clay Mathematics Institute page showed “Active” and mentioned numerical checks of 10 trillion zeros. It displayed no acceptance of a proof or award. | A dated observation of one institution's page. Finite checks cannot establish the theorem. The page alone does not settle the status of a proof. |
| C-014 | For the first 100 zeros, the browser tools and frozen data differed by at most about 1.1e-13. For zeros 200, 500 and 1,000 and for 48 evaluations of ζ off the critical line, the largest relative error compared with mpmath was about 1.6e-13. Spacing statistics for zeros 300–500 matched the independent Python script (mean 1.0014, RMS against Poisson 0.3881, RMS against GUE 0.0770). | The project recorded actual browser and clean Python 3.13 runs. These checks cover the implementation and finite sample only. They cannot rule out zeros elsewhere or prove RH or the 7/8 statement. |

## How to report the evidence

- Name the family and the precise claim. The 7/8 result in Family 003 and the 2026-12-12 claim in Family 384 about Dedekind ζ are separate. Retain the authorship and the local verification status of Family 384. The register supplies no basis for attributing an MIT check of Alpöge's work to OpenAI or claiming general acceptance.
- A sample of 100 zeros tests a finite calculation. A zero-free theorem makes a statement over an infinite region.
- A matching hash identifies a file. A third party's log records what that party reported running.
- A Comparator challenge can use `sorry` in a target template. Inspect the solution and the verification outcome before drawing a conclusion.
- Assess package import and scientific validity separately. Check a film's playback and the accuracy of its statements separately as well.
- Before describing RH as unresolved or claiming recognition by Clay, check current primary sources and name the institution, date and conclusion. A single old page or community statement is insufficient.

## Recording new work

For each new computation or proof check, record a run ID, input version, parameters, environment, evidence location and limits. A reviewer should be able to trace each conclusion. Merely changing “planned” to “complete” loses that evidence.
