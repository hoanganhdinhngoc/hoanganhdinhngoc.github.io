'use strict';
// BLIND BEARING — 3D ASCII Naval Model Preview Server (Node.js Stdlib)

const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const SCRIPT_DIR = __dirname;
const ROOT_DIR = path.resolve(SCRIPT_DIR, '..');
const SUPPORTED_EXTS = new Set(['.glb', '.gpb', '.gltf', '.obj', '.stl', '.ply']);

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.gpb': 'application/octet-stream',
  '.obj': 'text/plain; charset=utf-8',
  '.stl': 'application/octet-stream',
  '.ply': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function parseArgs(argv) {
  let port = 8788;
  let host = '127.0.0.1';
  let noBrowser = false;
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--no-browser') noBrowser = true;
    else if (a === '--port' && argv[i + 1]) { port = parseInt(argv[++i], 10) || 8788; }
    else if (a === '--host' && argv[i + 1]) { host = argv[++i]; }
  }
  return { port, host, noBrowser };
}

function scanModels() {
  const models = [];
  function walk(dir) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
    catch (_) { return; }
    entries.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    for (const ent of entries) {
      if (ent.name.startsWith('.')) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (path.resolve(full) === path.resolve(SCRIPT_DIR)) continue;
        walk(full);
      } else if (ent.isFile()) {
        const ext = path.extname(ent.name).toLowerCase();
        if (!SUPPORTED_EXTS.has(ext)) continue;
        try {
          const st = fs.statSync(full);
          const relPath = path.relative(ROOT_DIR, full).split(path.sep).join('/');
          models.push({
            name: ent.name,
            relPath,
            ext,
            size: st.size,
            mtime: Math.floor(st.mtimeMs / 1000)
          });
        } catch (_) {}
      }
    }
  }
  walk(ROOT_DIR);
  models.sort((a, b) => a.relPath.toLowerCase().localeCompare(b.relPath.toLowerCase()));
  return {
    root: path.basename(ROOT_DIR) || '3D models',
    models
  };
}

function openViewerBrowser(url) {
  if (process.platform === 'win32') {
    const candidates = [
      path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(process.env.ProgramFiles || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(process.env.ProgramFiles || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env['ProgramFiles(x86)'] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env.LocalAppData || '', 'Google', 'Chrome', 'Application', 'chrome.exe')
    ];
    for (const exe of candidates) {
      if (exe && fs.existsSync(exe)) {
        try {
          const child = spawn(exe, [`--app=${url}`, '--window-size=1440,900'], { detached: true, stdio: 'ignore' });
          child.unref();
          return;
        } catch (_) {}
      }
    }
    try {
      const child = spawn('cmd', ['/c', 'start', '""', url], { detached: true, stdio: 'ignore' });
      child.unref();
    } catch (_) {}
    return;
  }
  const cmd = process.platform === 'darwin' ? 'open' : 'xdg-open';
  try {
    const child = spawn(cmd, [url], { detached: true, stdio: 'ignore' });
    child.unref();
  } catch (_) {}
}

function handleRequest(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  let reqPath;
  try { reqPath = decodeURIComponent(parsedUrl.pathname); }
  catch (_) { res.writeHead(400); res.end('Bad Request'); return; }

  if (reqPath === '/api/models') {
    const body = Buffer.from(JSON.stringify(scanModels()), 'utf8');
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': body.length
    });
    res.end(body);
    return;
  }

  if (reqPath === '' || reqPath === '/') reqPath = '/viewer.html';
  const rel = path.posix.normalize('/' + reqPath).replace(/^\/+/, '');
  const parts = rel.split('/').filter(p => p && p !== '.');
  if (parts.some(p => p === '..')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let fullPath = path.resolve(ROOT_DIR, ...parts);
  if (fullPath !== ROOT_DIR && !fullPath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const st = fs.statSync(fullPath);
    if (st.isDirectory()) fullPath = path.join(fullPath, 'viewer.html');
    const data = fs.readFileSync(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const ctype = MIME_MAP[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ctype, 'Content-Length': data.length });
    res.end(data);
  } catch (err) {
    res.writeHead(err && err.code === 'ENOENT' ? 404 : 500);
    res.end(err && err.code === 'ENOENT' ? 'Not Found' : 'Server Error');
  }
}

function listenWithFallback(server, host, preferredPort) {
  const ports = [];
  for (let p = preferredPort; p <= Math.min(preferredPort + 32, 65534); p++) ports.push(p);
  ports.push(0);

  let idx = 0;
  return new Promise((resolve, reject) => {
    function tryNext() {
      if (idx >= ports.length) return reject(new Error('No available port'));
      const port = ports[idx++];
      const onError = (err) => {
        server.removeListener('listening', onListen);
        if (err && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) tryNext();
        else reject(err);
      };
      const onListen = () => {
        server.removeListener('error', onError);
        resolve(server.address().port);
      };
      server.once('error', onError);
      server.once('listening', onListen);
      server.listen(port, host);
    }
    tryNext();
  });
}

(async () => {
  const opts = parseArgs(process.argv);
  const server = http.createServer(handleRequest);
  const actualPort = await listenWithFallback(server, opts.host, opts.port);
  const url = `http://${opts.host}:${actualPort}/viewer.html`;
  console.log(`READY ${url}`);
  console.log('Close this window to stop the ASCII Model Preview server.');
  if (!opts.noBrowser) {
    setTimeout(() => openViewerBrowser(url), 200);
  }
})();
