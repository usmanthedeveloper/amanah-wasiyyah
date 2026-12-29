// Inside a saved file: every help page is there, worded for a file, and the site is offered but not needed.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export default async ({ cmd, ev, g, until, ok, nav, nat, save }) => {
  const menu = () => g(`[...document.querySelectorAll('.nav-help .nav-label')].map(e=>e.textContent)`);
  const page = async t => { await ev(`[...document.querySelectorAll('.nav-help')].find(b=>b.textContent.includes('${t}')).click()`); return g(`S('.help-page').innerText.replace(/\\s+/g,' ')`); };
  const openFile = async f => {
    await nav(pathToFileURL(path.resolve(f)).href);
    await ev(`S('#reader-pass').value='abc123';S('#reader-go').click()`); await until(`!S('#reader-view').hidden`);
  };
  const FILE_ONLY = /this one file|Inside a saved file|Nobody knows when you open it/, SITE_ONLY = /own three files|kept automatically|bottom of this page|What a web host|Close file/;

  await ev(`S('#btn-new').click()`); await nat('X');
  const onSite = await menu();
  let text = ''; for (const t of ['How it works', 'What do I need?', 'Your privacy']) text += await page(t);
  ok('website: website wording only', !FILE_ONLY.test(text) && /own three files/.test(text) && /kept automatically/.test(text));
  await ev(`byText('About me').click()`);
  ok('website: no note about editing in the file', await g(`!S('#panel .file-note')`));

  await save('h1.html');
  // Saved from a public address, as it would be for real.
  const html = fs.readFileSync('h1.html', 'utf8');
  const live = html.replace(/<meta name="amanah-site" content="[^"]*">/, '<meta name="amanah-site" content="https://salamlegacy.com/">');
  fs.writeFileSync('h2.html', live);

  await openFile('h2.html');
  ok('reading view: Edit, Print, then New, which opens the site', await g(`(()=>{const b=[...S('.reader-bar').children].map(e=>e.textContent);return /Edit/.test(b[0])&&/Print/.test(b[1])&&/New/.test(b[2])&&S('#reader-new').href==='https://salamlegacy.com/'&&S('#reader-new').target==='_blank'})()`));
  ok('and says what New is for', /own family\? “New” opens salamlegacy.com/.test(await g(`S('.reader-note').innerText`)));
  ok('the link opens the site only, with nothing from the file in it', await g(`[...document.querySelectorAll('#reader-view a')].every(a=>a.getAttribute('href')==='https://salamlegacy.com/'&&a.rel.includes('noreferrer'))`));
  await ev(`buildPrintView()`);
  ok('it is not printed', !/make your own|salamlegacy/.test(await g(`S('#print-view').textContent`)));
  await ev(`byText('Edit').click()`);
  ok('editing in a file: says it works here, and offers the site', await g(`/edit right here, no internet needed/.test(S('#panel .file-note').innerText)&&S('#panel .file-note a').href==='https://salamlegacy.com/'&&S('#panel .file-note a').textContent==='salamlegacy.com'`));
  ok('saved file has the same 7 help pages as the website', onSite.length === 7 && JSON.stringify(await menu()) === JSON.stringify(onSite));
  text = ''; const empty = [];
  for (const t of onSite) { const x = await page(t); if (x.length < 80) empty.push(t); text += x; }
  ok('none of them is empty' + (empty.length ? ': ' + empty : ''), !empty.length);
  ok('worded for a file, with nothing only true of the website', FILE_ONLY.test(text) && !/own three files|kept automatically|bottom of this page|What a web host|this website/.test(text));
  ok('Your privacy: file wording', await page('Your privacy').then(x => /Everything is inside this one file/.test(x) && /Nothing is left in the browser/.test(x) && /Printed copies and files/.test(x) && !SITE_ONLY.test(x)));
  await ev(`byText('Debts').click()`);
  ok('the note is only on the first section', await g(`!S('#panel .file-note')`));
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
  await page('What do I need?');
  ok('phone: no sideways overflow', await g(`document.documentElement.scrollWidth<=390`));

  await openFile('h1.html');
  ok('saved without a public address: no New button', await g(`!S('#reader-new')&&!S('.reader-note')`));
  await ev(`byText('Edit').click()`);
  ok('saved without a public address: no link, and no Share page', await g(`!S('#panel .file-note')`) && (await menu()).join() === onSite.filter(t => t !== 'Share Amanah').join());
};
