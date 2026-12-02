## Why this change is needed

Describe the concrete research or participant problem.

## What changes

Describe the resulting behavior, affected sources, and any changed scientific claims.
For source updates, include the upstream commit, file or theorem, and the exact claim scope.

## Compatibility and evidence

- Open-Science baseline: **v1.4.0**.
- Identify any main-only feature as a future dependency.
- Link relevant research-task, product-gap, or release-check records.
- If artifacts changed, identify the exact package/version and its inspection and benchmark records.

## Validation

Record commands actually run and their results. Mark checks not run explicitly.

```text
npm ci
npm test
npm run validate
```

For a prepared release candidate, also record:

```text
npm run release:check -- --dir <staged-directory> --expected-commit <tag-commit>
```

Repository validation does not substitute for the v1.4.0 desktop benchmark or independent mathematical review.

## Review checks

- [ ] Original outputs and subsequent corrections remain distinguishable.
- [ ] Source claims, executed checks, and finite numerical observations have accurate labels.
- [ ] No credentials, private data, or invented verification evidence are included.
- [ ] Any release write remains an explicit action; this PR does not publish a release.
