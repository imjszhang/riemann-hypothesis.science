// Produce flat, validated static assets. Deployment remains an independent step.
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { cacheResearchWheels, plotTargets } from '../mcp/research-setup.mjs';

const { values } = parseArgs({ options: {
  out: { type: 'string' }, target: { type: 'string', multiple: true },
  source: { type: 'string' }, list: { type: 'boolean' }
} });
if (values.list) {
  console.log(plotTargets.join('\n'));
} else {
  if (!values.out) throw new Error('Use --out <static-site/research-deps> [--target linux-arm64-3.11] [--source <wheel folder>].');
  const dir = resolve(values.out);
  const targets = values.target ?? ['numeric'];
  const staged = new Set();
  for (const target of targets) {
    const { paths } = await cacheResearchWheels({
      dir, profile: target === 'numeric' ? 'numeric' : 'plots', target, source: values.source
    });
    for (const path of paths) staged.add(path);
  }
  console.log(JSON.stringify({ dir, targets, verifiedWheels: staged.size }));
}
