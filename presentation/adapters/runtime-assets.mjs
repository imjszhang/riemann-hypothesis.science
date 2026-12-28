import assert from 'node:assert/strict';
import { hash, inputWithin, parseCsv } from './common.mjs';

export async function adaptRuntimeAssets({ root, config, store, inputs }) {
  assert(config && typeof config === 'object', 'Runtime scene configuration required');
  for (const key of ['glb', 'library', 'zerosCsv', 'primesCsv']) {
    assert(typeof config[key] === 'string' && config[key], `Missing scene.${key} path`);
  }

  const glbBytes = await inputWithin(root, config.glb);
  const glbResourceId = store.add(config.glb, glbBytes, {
    embedding: 'base64',
    role: 'runtime-scene',
    attribution: '3D 教室建筑模型资产。'
  });
  inputs.push({ scope: 'runtime', path: config.glb, sha256: hash(glbBytes), bytes: glbBytes.length });

  const libraryBytes = await inputWithin(root, config.library);
  const libraryResourceId = store.add(config.library, libraryBytes, {
    embedding: 'none',
    role: 'runtime-library',
    attribution: 'Three.js 运行时库（MIT License）。'
  });
  inputs.push({ scope: 'runtime', path: config.library, sha256: hash(libraryBytes), bytes: libraryBytes.length });

  const zerosBytes = await inputWithin(root, config.zerosCsv);
  const zerosRows = parseCsv(zerosBytes.toString('utf8'));
  const zeros = zerosRows.map(r => [Number(r.index), r.height]);
  assert.equal(zeros.length, 100, 'Expected 100 zeros in scene.zerosCsv');
  for (const [idx, h] of zeros) {
    assert(Number.isInteger(idx) && typeof h === 'string' && Number.isFinite(Number(h)), 'Invalid zero row');
  }
  inputs.push({ scope: 'runtime', path: config.zerosCsv, sha256: hash(zerosBytes), bytes: zerosBytes.length });

  const primesBytes = await inputWithin(root, config.primesCsv);
  const primesRows = parseCsv(primesBytes.toString('utf8'));
  const primes = primesRows.map(r => [Number(r.x), Number(r.pi), Number(r.psi)]);
  assert(primes.length > 0, 'Expected non-empty primes table in scene.primesCsv');
  inputs.push({ scope: 'runtime', path: config.primesCsv, sha256: hash(primesBytes), bytes: primesBytes.length });

  return {
    scene: { glbResourceId, libraryResourceId },
    library: libraryBytes.toString('utf8'),
    mathData: { zeros, primes }
  };
}
