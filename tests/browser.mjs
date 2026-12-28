// Runs one suite in a real browser through its debugging protocol. Started by run.mjs.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [, , suiteFile, plainBase, hookedBase] = process.argv;
const { default: suite, options = {} } = await import(pathToFileURL(suiteFile).href);
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = options.securityRules ? plainBase : hookedBase;

const browser = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge',
].find(p => p && fs.existsSync(p));
if (!browser) { console.log('No browser found. Set BROWSER to the path of Edge or Chrome.'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = path.resolve('profile');
const proc = spawn(browser, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const stop = () => { try { proc.kill(); } catch { /* already closed */ } };
process.on('exit', stop);

let port;
for (let i = 0; i < 80 && !port; i++) {
  await sleep(250);
  try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* still starting */ }
}
const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => { ws.onopen = r; });

let id = 0, failed = 0;
const waiting = {};
const errs = [];                                       // errors the page reported
const dialogs = Object.assign([], { accept: true });   // confirm() texts, and how to answer them
const cmd = (method, params = {}) => new Promise((resolve, reject) => {
  waiting[++id] = m => (m.error ? reject(new Error(m.error.message)) : resolve(m.result));
  ws.send(JSON.stringify({ id, method, params }));
});
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id) { waiting[m.id](m); delete waiting[m.id]; return; }
  if (m.method === 'Page.javascriptDialogOpening') {
    dialogs.push(m.params.message);
    cmd('Page.handleJavaScriptDialog', { accept: dialogs.accept });
  }
  if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || 'unknown error');
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errs.push(m.params.entry.text);
};

/** Run code in the page. With the hooked site it can also see inside the app. */
const ev = async code => {
  const wrapped = `(async()=>{${code}})()`;
  const r = await cmd('Runtime.evaluate', {
    expression: `typeof window.__e==='function'?window.__e(${JSON.stringify(wrapped)}):${wrapped}`,
    awaitPromise: true, returnByValue: true,
  });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description + '\n' + code);
  return r.result.value;
};
const g = expression => ev(`return (${expression})`);
const until = async expression => {
  for (let i = 0; i < 100; i++) { if (await g(expression)) return; await sleep(100); }
  throw new Error('Waited too long for: ' + expression);
};
const ok = (name, condition) => { if (!condition) failed++; console.log((condition ? 'PASS ' : 'FAIL ') + name); };

/* Helpers inside the page: S = find, byText = visible button, fld = field by label, setv = type into it. */
const HELPERS = `
  window.nextErr = null; window.nextName = null; window.lastBlob = null;
  window.S = s => document.querySelector(s);
  window.byText = (t, r = 'button') => [...document.querySelectorAll(r)].find(b => b.textContent.includes(t) && b.offsetParent);
  window.setv = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
  window.fld = t => document.getElementById([...document.querySelectorAll('label')].find(l => l.textContent === t).htmlFor);
  const create = URL.createObjectURL;
  URL.createObjectURL = b => { window.lastBlob = b; return create.call(URL, b); };
  window.showSaveFilePicker = undefined; // saves become downloads, caught in lastBlob
`;
/* Stand-ins for the save and open windows, using the browser's private file storage. */
const FAKE_PICKER = `
  window.picked = [];
  const dir = () => navigator.storage.getDirectory();
  window.showSaveFilePicker = async o => {
    picked.push(o.suggestedName);
    if (window.nextErr) { const n = nextErr; nextErr = null; throw new DOMException('x', n); }
    return (await dir()).getFileHandle(window.nextName || o.suggestedName, { create: true });
  };
  window.showOpenFilePicker = async () => [await (await dir()).getFileHandle(window.nextName)];
  window.txt = async n => (await (await (await dir()).getFileHandle(n)).getFile()).text();
  window.enc1 = async n => JSON.parse(new DOMParser().parseFromString(await txt(n), 'text/html').getElementById('amanah-data').textContent);
  window.names = async () => { const r = []; for await (const k of (await dir()).keys()) r.push(k); return r.sort().join(); };
`;
const nav = async url => {
  await cmd('Runtime.evaluate', { expression: 'window.__old = true' });
  await cmd('Page.navigate', { url });
  for (let i = 0; i < 100; i++) {
    await sleep(100);
    const r = await cmd('Runtime.evaluate', { expression: `!window.__old && document.readyState === 'complete'`, returnByValue: true }).catch(() => null);
    if (r?.result.value) break;
  }
  await ev(HELPERS + (options.fakeFilePicker ? FAKE_PICKER : ''));
};

/* Shortcuts used by many suites. The Nationality field serves as "some answer". */
const nat = v => ev(`setv(fld('Nationality'), ${JSON.stringify(v)})`);
const natv = () => g(`fld('Nationality').value`);
const H = () => g('state.history.length');
const rd = f => fs.readFileSync(f, 'utf8');
/** Save as a download into file f. Returns whether the version history option was shown. */
const save = async (f, pass = 'abc123', history = true) => {
  const shown = await ev(`window.lastBlob = null; S('#btn-save').click();
    const shown = !S('#save-history-area').hidden; S('#save-history').checked = ${history};
    S('input[value=${pass ? 'encrypt' : 'plain'}]').click();
    S('#save-pass').value = S('#save-pass2').value = ${JSON.stringify(pass || '')};
    S('#btn-do-save').click(); return shown`);
  await until(`!S('#dlg-save').open`);
  fs.writeFileSync(f, await g('lastBlob.text()'));
  return shown;
};
const open = async (f, pass = 'abc123') => {
  await ev(`await openFile(new File([${JSON.stringify(rd(f))}], 'f'))`);
  if (pass) await ev(`S('#open-pass').value = '${pass}'; S('#btn-do-open').click()`);
  await until(`!S('#dlg-open').open`);
  await sleep(100);
};

try {
  for (const d of ['Page', 'Runtime', 'Log']) await cmd(d + '.enable');
  if (!options.securityRules) await cmd('Page.setBypassCSP', { enabled: true }); // the hook needs eval
  await cmd('Browser.setDownloadBehavior', { behavior: 'deny' });
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false });
  await nav(base);
  await suite({ root, base, cmd, ev, g, until, ok, sleep, nav, nat, natv, H, save, open, rd, errs, dialogs });
  const unexpected = errs.filter(e => !/favicon|404|Content Security Policy|net::ERR_FAILED/i.test(e));
  ok('no errors in the page' + (unexpected.length ? ': ' + unexpected.join(' / ') : ''), !unexpected.length);
} catch (e) {
  failed++;
  console.log('ERROR ' + e.message);
}
await Promise.race([cmd('Browser.close').catch(() => {}), sleep(1000)]);
await sleep(300);
process.exit(failed ? 1 : 0);
