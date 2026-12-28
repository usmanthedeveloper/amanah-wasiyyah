// Runs the browser tests: node tests/run.mjs [part of a suite name ...]
// Each suite gets its own process, browser profile and temporary folder.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const AT_ONCE = 4;
const SUITE_TIMEOUT = 60_000;

/* The site as a host would serve it, with the rules from _headers. */
const headers = fs.readFileSync(path.join(root, '_headers'), 'utf8').split(/\r?\n/)
  .filter(l => l.startsWith('  ')).map(l => l.trim().split(/: (.*)/s).slice(0, 2));

/*
 * The app keeps everything inside one function. Most suites need to look
 * inside, so they get a copy with a small hook (window.__e) added.
 */
function serve(hooked) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
      if (!['index.html', 'app.js', 'styles.css'].includes(name)) { res.writeHead(404).end(); return; }
      let body = fs.readFileSync(path.join(root, name), 'utf8');
      if (hooked && name === 'app.js') {
        const end = /\r?\n\}\r?\n\r?\namanahApp\(\);/;
        if (!end.test(body)) throw new Error('app.js no longer ends with amanahApp(): update tests/run.mjs');
        body = body.replace(end, m => '\nwindow.__e = c => eval(c);' + m);
      }
      res.setHeader('Content-Type', types[path.extname(name)] + '; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      if (!hooked) headers.forEach(([k, v]) => res.setHeader(k, v));
      res.end(body);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://localhost:${server.address().port}/` }));
  });
}

function runSuite(name, bases) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amanah-test-'));
  return new Promise(resolve => {
    let out = '';
    const child = spawn(process.execPath, [path.join(here, 'browser.mjs'), path.join(here, 'suites', name + '.mjs'), bases.plain, bases.hooked],
      { cwd: dir, timeout: SUITE_TIMEOUT });
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    child.on('close', code => {
      try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* the system clears it later */ }
      const passed = (out.match(/^PASS /gm) || []).length;
      const good = code === 0 && passed > 0;
      console.log(`${good ? 'ok  ' : 'FAIL'} ${name} (${passed} checks)`);
      if (!good) console.log(out.split('\n').filter(l => !l.startsWith('PASS ')).join('\n').trim() || 'No result: the suite timed out or crashed.');
      resolve({ good, passed });
    });
  });
}

/* The rules are written twice: as a <meta> tag and in _headers. They must match. */
function rulesMatch() {
  const meta = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/Content-Security-Policy"\s+content="([^"]+)"/)[1];
  const header = headers.find(([k]) => k === 'Content-Security-Policy')[1];
  const good = header === meta + "; frame-ancestors 'none'";
  console.log(`${good ? 'ok  ' : 'FAIL'} security rules match in index.html and _headers`);
  return { good, passed: good ? 1 : 0 };
}

const wanted = process.argv.slice(2);
const suites = fs.readdirSync(path.join(here, 'suites')).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4))
  .filter(n => !wanted.length || wanted.some(w => n.includes(w)));
if (!suites.length) { console.error('No suite matches.'); process.exit(1); }

const plain = await serve(false), hooked = await serve(true);
const results = [rulesMatch()];
const queue = [...suites];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (queue.length) results.push(await runSuite(queue.shift(), { plain: plain.base, hooked: hooked.base }));
}));
plain.server.close(); hooked.server.close();
const failed = results.filter(r => !r.good).length;
console.log(`\n${results.reduce((n, r) => n + r.passed, 0)} checks passed. ${failed ? failed + ' part(s) FAILED.' : 'Nothing failed.'}`);
process.exit(failed ? 1 : 0);
