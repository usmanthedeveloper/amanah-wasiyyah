// The soft ticks in the menu, and when each section was last updated.
import fs from 'node:fs';

export default async ({ base, cmd, ev, g, ok, nav, save, open }) => {
  const tick = t => g(`(()=>{const e=[...document.querySelectorAll('.nav-item')].find(b=>b.querySelector('.nav-label').textContent==='${t}').querySelector('.nav-count');return e?e.textContent:''})()`);
  const date = () => g(`S('#section-date').hidden?'':S('#section-date').textContent`);
  const goTo = t => ev(`[...document.querySelectorAll('.nav-item')].find(b=>b.querySelector('.nav-label').textContent==='${t}').click()`);

  // The date and time now, allowing for the minute turning over during a check.
  const isNow = async () => { const shown = await date(); return g(`[0,60000].some(ago=>${JSON.stringify(shown)}==='Last updated '+new Date(Date.now()-ago).toLocaleString(undefined,{day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'}))`); };

  await ev(`S('#btn-new').click()`);
  ok('a new file has no ticks and no dates', await g(`!S('.nav-count')&&Object.keys(state.dates).length===0`) && await date() === '');
  await ev(`setv(fld('Nationality'),'X')`);
  ok('the tick and date appear while typing', await tick('About me') === '✓' && await isNow());
  await ev(`setv(fld('Nationality'),'')`);
  ok('both go when it is emptied again', await tick('About me') === '' && await date() === '');
  await ev(`setv(fld('Nationality'),'X')`);

  await goTo('Debts'); await ev(`S('.btn.add').click()`);
  ok('an empty entry does not count', await tick('Debts') === '' && await date() === '');
  await ev(`setv(fld('Person / organisation'),'Ali')`);
  ok('a list shows how many', await tick('Debts') === '✓ 1');
  await goTo('Janazah wishes');
  ok('looking at a section does not date it', await date() === '' && await g(`!('janazah' in state.dates)&&Object.keys(state.dates).sort().join()==='debts,me'`));

  await ev(`state.dates.debts='2026-03-12T12:00:00.000Z'`);
  await save('d1.html'); await ev(`S('#btn-close').click()`); await open('d1.html');
  await goTo('Debts');
  ok('the date is kept in the file', /12/.test(await date()) && /2026/.test(await date()) && await g(`state.dates.debts==='2026-03-12T12:00:00.000Z'`));
  const shownIn = async zone => { await cmd('Emulation.setTimezoneOverride', { timezoneId: zone }); await ev(`state.dates.debts='2026-03-12T22:30:00.000Z';renderPanel()`); return date(); };
  const london = await shownIn('Europe/London'), karachi = await shownIn('Asia/Karachi');
  ok('stored in UTC, shown in local time: ' + london + ' / ' + karachi, /12/.test(london) && /10:30|22:30/.test(london) && /13/.test(karachi) && /0?3:30/.test(karachi) && await g(`state.dates.debts==='2026-03-12T22:30:00.000Z'`));
  await cmd('Emulation.setTimezoneOverride', { timezoneId: '' });
  await ev(`state.dates.debts='2026-03-12T12:00:00.000Z';saveDraftNow();renderPanel()`);
  ok('a protected file does not show the dates', !/2026-03-12/.test(fs.readFileSync('d1.html', 'utf8')));
  await nav(base); await ev(`byText('Continue').click()`);
  ok('and in the browser draft', await g(`state.dates.debts==='2026-03-12T12:00:00.000Z'`));
  await goTo('Debts'); await ev(`setv(fld('Person / organisation'),'Omar')`);
  ok('changing it brings the date up to today', await isNow());
  await save('d2.html');
  await ev(`state.dates.debts=state.dates.me='2026-03-12T12:00:00.000Z';S('#btn-history').click();byText('Restore').click()`);
  await ev(`if(S('#dlg-history').open){[...document.querySelectorAll('.version')].at(-1).querySelector('button').click();byText('Restore this version').click()}`);
  ok('restoring a version dates only what it changed', await g(`state.data.debts[0].person==='Ali'&&!state.dates.debts.startsWith('2026-03-12')&&state.dates.me.startsWith('2026-03-12')`));

  // A file saved before dates were kept.
  const file = (extra) => JSON.stringify({ app: 'Amanah', version: 1, encrypted: false, savedAt: '2026-06-02T12:00:00Z', data: { me: { nationality: 'A' }, debts: [{ person: 'B' }] }, history: [{ savedAt: '2026-05-01T12:00:00Z', data: { me: { nationality: 'A' }, debts: [] } }], ...extra });
  fs.writeFileSync('older.amanah', file({})); await open('older.amanah', null);
  ok('older file: dated from its saved versions, and no guess for the rest', await g(`state.dates.debts==='2026-06-02T12:00:00Z'&&!state.dates.me`) && await date() === '' && await tick('About me') === '✓');
  fs.writeFileSync('odd.amanah', file({ dates: { me: 'nonsense', debts: 5 } })); await open('odd.amanah', null);
  ok('damaged dates are ignored', await date() === '' && await g(`state.dates.debts==='2026-06-02T12:00:00Z'`));
  await ev(`S('#btn-new')&&S('#btn-close').click()`);
  ok('closing forgets the dates', await g(`Object.keys(state.dates).length===0`));
};
