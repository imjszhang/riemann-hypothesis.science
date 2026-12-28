# Contributing

**English** · [简体中文](CONTRIBUTING.md)

Contributions are welcome for the standalone page, classroom tools, verifiable research corrections and repeatable experiments. Read the [project overview](PROJECT.en.md) and [work log](STATUS.md), then start with a specific issue.

## Research and content

Cite original sources at a fixed version. Distinguish an author's claim, your interpretation and a computation. For mathematical edits, check the [claim register](research/CLAIMS.en.md), related tasks and narration. Retain failures and corrections so others can reproduce the work.

Record authorship, source and license before adding code, figures or scenes from others. Credit Alpöge's work and the OpenAI 7/8 case separately. Exclude secrets, personal information and files you lack permission to distribute.

## Standalone classroom

Maintain English and Simplified Chinese together for reader-facing text. Share identifiers, formulas and references. See [translation maintenance](presentation/README.en.md) for source and guide hashes.

Run `npm run validate` and `npm test`. When changing the page, run `npm run presentation:build` and open the HTML alone to check the affected paths. Check Agent and speech changes with `npm run preview`.

## Historical case reviews

This section applies only to the [archived native package](docs/archive/open-science/README.md).

For a real run, copy [the template](benchmark/run.template.json) and retain evidence as described by the [benchmark specification](benchmark/specification.md). Bind the record to the input SHA-256, case commit and product version. Use `not-run` for unexecuted steps and `blocked` with a reason for environmental blockers.

A first contribution can be limited to one well-defined check. Report numerical experiments, source review, product actions and formal verification separately.

For upstream problems, first check the input and environment. Use the [gap template](upstream/gaps/GAP-TEMPLATE.md) for a reproduced issue. Describe the problem, minimal change, resulting behavior and actual checks in the PR. See the [contribution workflow](upstream/contributions/README.md).

## Review

Keep each change focused. Preserve original evidence and update the affected status and instructions. Choose tests for actual risks. External publication and messages follow the user's authorization and the maintainer's workflow.
