import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildUnifiedPresentation } from './build-unified-presentation.mjs';
import { createClassroomBridge } from '../mcp/bridge.mjs';
import { languageOption } from '../presentation/adapters/localization.mjs';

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

function parseArgs(input) {
  const { args: argv, language, tr } = languageOption(input);
  const opts = {
    language, tr,
    serve: false,
    noBuild: false,
    outDir: DEFAULT_OUT_DIR,
    port: DEFAULT_PORT
  };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--help' || flag === '-h') {
      console.log([
        tr('Usage: node scripts/local-presentation.mjs [options]', '用法：node scripts/local-presentation.mjs [选项]'),
        '',
        tr('Build a bilingual classroom and optionally serve it on 127.0.0.1.', '生成双语教室网页，可在 127.0.0.1 开启本地预览。'),
        '',
        tr('  --serve        Start the local preview', '  --serve        启动本地预览'),
        tr('  --no-build     Serve existing files with --serve', '  --no-build     配合 --serve 直接预览已有文件'),
        tr('  --out-dir DIR  Output directory (default: .local/build)', '  --out-dir DIR  输出目录，默认 .local/build'),
        tr('  --port PORT    Preferred port (default: 4173, or a free port)', '  --port PORT    首选端口为 4173，占用时另选空闲端口'),
        tr('  --lang TAG     Help and preview link language (en or zh-CN)', '  --lang TAG     选择帮助和预览链接语言，支持 en 和 zh-CN')
      ].join('\n'));
      process.exit(0);
    } else if (flag === '--serve') {
      opts.serve = true;
    } else if (flag === '--no-build') {
      opts.noBuild = true;
    } else if (flag === '--out-dir') {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(tr('Missing value for --out-dir', '请指定 --out-dir 的路径'));
      opts.outDir = resolve(argv[++i]);
    } else if (flag === '--port') {
      const p = Number(argv[++i]);
      if (!Number.isInteger(p) || p < 0 || p > 65535) throw new Error(tr('Invalid --port', '端口 --port 需要 0 到 65535 之间的整数'));
      opts.port = p;
    } else {
      throw new Error(tr('Unknown option: ', '未知选项：') + flag);
    }
  }
  return opts;
}

export async function buildLocalPresentation({ outDir = DEFAULT_OUT_DIR } = {}) {
  return buildUnifiedPresentation({ outDir, replaceBuild: true });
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

async function serveDirectory({ outDir: dir, port: preferredPort, language, tr }) {
  const canonicalDir = resolve(dir);
  let actualPort = preferredPort;
  const previewUrlGetter = () => `http://127.0.0.1:${actualPort}/presentation.html` + (language ? '?lang=' + language : '');
  const bridge = createClassroomBridge({ rootDir: root, previewUrlGetter });
  const server = createServer(async (req, res) => {
    try {
      if (await bridge.handleRequest(req, res)) return;
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'presentation.html' : urlPath.replace(/^\/+/, '');
      const target = resolve(canonicalDir, rel);
      if (target !== canonicalDir && !target.startsWith(canonicalDir + sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(tr('Forbidden', '无法访问'));
        return;
      }
      const info = await stat(target);
      if (!info.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(tr('Not found', '找不到文件'));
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
      res.end(tr('Not found', '找不到文件'));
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
  console.log(tr('Preview ready at ', '教室预览地址为 ') + previewUrlGetter());
  console.log(tr('Classroom MCP bridge ready at ', '教室 MCP 服务地址为 ') + `http://127.0.0.1:${actualPort}/api/classroom/state`);
  console.log(tr('Press Ctrl+C to stop the local server.', '按 Ctrl+C 停止本机服务。'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (!opts.noBuild) {
      const result = await buildLocalPresentation({ outDir: opts.outDir });
      console.log(JSON.stringify(result, null, 2));
    }
    if (opts.serve) {
      await serveDirectory(opts);
    }
  } catch (error) {
    console.error(error?.stack ?? error?.message ?? error);
    process.exitCode = 1;
  }
}
