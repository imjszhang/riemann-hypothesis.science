# Task 001 — actual finite precision experiment

Run: `zero-precision-84c63c47-1cb1-4f5d-8069-48618e70d2b2`

Started: 2026-12-02T15:42:58.757998+00:00; completed: 2026-12-02T15:42:59.966550+00:00.

Caller-declared context: `open-science-notebook`; operator: `Codex legacy migration extension`.
Product logs are required separately to establish Notebook/session execution.

N=40; independently recomputed root precisions=[30, 60]; reevaluation=80 dps.

| Root dps | Maximum working residual | Maximum reevaluated residual |
|---|---|---|
| 30 | 2.27356397719e-29 | 2.2735638608e-29 |
| 60 | 1.79844183784e-59 | 1.79844175978e-59 |

Reevaluation uses the original binary root object, not a displayed decimal rounded and parsed back.
The dyadic representation (sign, mantissa string, exponent, bit count) is saved in JSON/CSV for checking.

## Limits

- mpmath.zetazero constructs approximations on Re(s)=1/2; observing that real part is not an independent search for off-line zeros.
- This finite experiment proves neither RH nor the 7/8 zero-free theorem; it supplies no independent completeness certificate.
- The 7/8 boundary is a statement from the pinned OpenAI/math source, not a boundary inferred from these samples.
- Working-precision residuals include evaluation rounding. The 80-digit reevaluation retains the original binary root approximation; it does not recompute that root.
- No Lean, Comparator or independent proof-kernel replay is performed by this script.

## Continue

Fork the actual research session, change N to 40 (or change the precision pair), run into a new directory, rebuild the presentation and compare the resulting files. Preserve this run.
