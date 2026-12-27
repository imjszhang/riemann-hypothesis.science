import { createServer } from 'node:http';
import { readFile, rm, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildUnifiedPresentation } from './build-unified-presentation.mjs';
import { createClassroomBridge } from '../mcp/bridge.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT_DIR = resolve(root, '.local/build');
const DEFAULT_PORT = 4173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function parseArgs(argv) {
  const opts = {
    serve: false,
    noBuild: false,
    noFilm: false,
    outDir: DEFAULT_OUT_DIR,
    port: DEFAULT_PORT
  };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--help' || flag === '-h') {
      console.log([
        'Usage: node scripts/local-presentation.mjs [options]',
        '',
        'Builds the unified presentation from checked-in data/ assets into .local/build/',
        'and optionally serves it on 127.0.0.1 for local browsing.',
        '',
        'Options:',
        '  --serve        Start a local static HTTP server after building',
        '  --no-build     Skip rebuilding and serve existing .local/build/ directly (with --serve)',
        '  --no-film      Build lightweight presentation.html without offline films',
        '  --out-dir DIR  Output directory (default: .local/build)',
        '  --port PORT    Preferred localhost port for --serve (default: 4173; falls back to free port)'
      ].join('\n'));
      process.exit(0);
    } else if (flag === '--serve') {
      opts.serve = true;
    } else if (flag === '--no-build') {
      opts.noBuild = true;
    } else if (flag === '--no-film') {
      opts.noFilm = true;
    } else if (flag === '--out-dir') {
      if (!argv[i + 1]) throw new Error('Missing value for --out-dir');
      opts.outDir = resolve(argv[++i]);
    } else if (flag === '--port') {
      const p = Number(argv[++i]);
      if (!Number.isInteger(p) || p < 0 || p > 65535) throw new Error('Invalid --port');
      opts.port = p;
    } else {
      throw new Error(`Unknown option: ${flag}`);
    }
  }
  return opts;
}

export function getCheckedInDataPaths(base = root) {
  return {
    runDirectories: {
      n20: resolve(base, 'data/runs/n20'),
      n40: resolve(base, 'data/runs/n40')
    }
  };
}

export async function buildLocalPresentation({ outDir = DEFAULT_OUT_DIR, base = root } = {}) {
  const inputs = getCheckedInDataPaths(base);
  await rm(outDir, { recursive: true, force: true });
  return buildUnifiedPresentation({
    runDirectories: inputs.runDirectories,
    outDir
  });
}

function listenOnPort(server, port) {
  return new Promise((resolvePort, reject) => {
    const onError = err => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      const addr = server.address();
      resolvePort(typeof addr === 'object' && addr ? addr.port : port);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
  });
}

async function serveDirectory(dir, preferredPort) {
  const canonicalDir = resolve(dir);
  let actualPort = preferredPort;
  const bridge = createClassroomBridge({
    rootDir: root,
    previewUrlGetter: () => `http://127.0.0.1:${actualPort}/presentation.html`
  });
  const server = createServer(async (req, res) => {
    try {
      if (await bridge.handleRequest(req, res)) return;
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'presentation.html' : urlPath.replace(/^\/+/, '');
      const target = resolve(canonicalDir, rel);
      if (target !== canonicalDir && !target.startsWith(canonicalDir + sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }
      const info = await stat(target);
      if (!info.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const bytes = await readFile(target);
      res.writeHead(200, {
        'Content-Type': MIME[extname(target).toLowerCase()] || 'application/octet-stream',
        'Content-Length': bytes.length,
        'Cache-Control': 'no-store'
      });
      res.end(bytes);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
  });

  try {
    actualPort = await listenOnPort(server, preferredPort);
  } catch (err) {
    if (err?.code === 'EADDRINUSE' && preferredPort !== 0) {
      actualPort = await listenOnPort(server, 0);
    } else {
      throw err;
    }
  }
  console.log(`Preview ready at http://127.0.0.1:${actualPort}/presentation.html`);
  console.log(`Classroom MCP bridge ready at http://127.0.0.1:${actualPort}/api/classroom/state`);
  console.log('Press Ctrl+C to stop the local server.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (!opts.noBuild) {
      const result = await buildLocalPresentation({ outDir: opts.outDir, includeFilm: !opts.noFilm });
      console.log(JSON.stringify(result, null, 2));
    }
    if (opts.serve) {
      await serveDirectory(opts.outDir, opts.port);
    }
  } catch (error) {
    console.error(error?.stack ?? error?.message ?? error);
    process.exitCode = 1;
  }
}
