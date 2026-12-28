## Why this change is needed

Describe the concrete research or participant problem.

## What changes

Describe the resulting behavior, affected sources, and any changed scientific claims.
For source updates, include the upstream commit, file or theorem, and the exact claim scope.

## Compatibility and evidence

- Check the standalone classroom without historical experiment files or a desktop host.
- Identify any feature that requires the optional local preview service.
- Link relevant research-task, product-gap, or release-check records.
- For historical package work, identify the exact package, version, inspection and benchmark records.

## Validation

Record commands actually run and their results. Mark checks not run explicitly.

```text
npm ci
npm test
npm run validate
```

For an archived Open-Science release candidate, include the check below.

```text
npm run archive:release:check -- --dir <staged-directory> --expected-commit <tag-commit>
```

Repository validation does not substitute for the v1.4.5 desktop benchmark or independent mathematical review.

## Review checks

- [ ] Original outputs and subsequent corrections remain distinguishable.
- [ ] Source claims, executed checks, and finite numerical observations have accurate labels.
- [ ] No credentials, private data, or invented verification evidence are included.
- [ ] Any release write remains an explicit action; this PR does not publish a release.
