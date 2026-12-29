// Times are kept in UTC and shown in this device's time zone, or in one the user chooses.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export default async ({ base, cmd, ev, g, until, ok, nav, nat, save, open }) => {
  const date = () => g(`S('#section-date').textContent`);
  const type = t => ev(`if(!S('#dlg-zone').open)S('#btn-zone').click();setv(S('#zone-search'),'${t}')`);
  const first = () => g(`S('.zone-choice')?S('.zone-choice strong').textContent:''`);
  const choose = async t => { await type(t); await ev(`S('.zone-choice').click()`); };
  await cmd('Emulation.setTimezoneOverride', { timezoneId: 'Europe/London' });
  await nav(base);
  ok('not shown on the home page', await g(`S('#zone-row').hidden`));
  await ev(`S('#btn-new').click()`); await nat('X');
  ok('starts on this device’s own time', await g(`S('#zone-name').textContent==='This device’s time (London)'&&state.zone===''`));
  await ev(`state.dates.me='2026-03-12T22:30:00.000Z';renderPanel()`);
  const own = await date();
  ok('own time: ' + own, /12/.test(own) && /10:30|22:30/.test(own));

  await ev(`state.dirty=false`); await choose('Karachi');
  const there = await date();
  ok('chosen zone moves the time and is named: ' + there, /13/.test(there) && /3:30/.test(there) && /GMT\+5|PKT/.test(there));
  ok('still UTC underneath, and changing zone does not count as updating a section', await g(`state.dates.me==='2026-03-12T22:30:00.000Z'&&state.dirty`));

  // Searching: what people might type, and what should come first.
  const wanted = { pakistan: 'Karachi', lahore: 'Karachi', LAH: 'Karachi', mumbai: 'Kolkata', delhi: 'Kolkata', makkah: 'Riyadh', mecca: 'Riyadh', saudi: 'Riyadh', uk: 'London', manchester: 'London', usa: 'Chicago', 'new york': 'New York', california: 'Los Angeles', EST: 'New York', dubai: 'Dubai', uae: 'Dubai', turkey: 'Istanbul', 'sao paulo': 'Sao Paulo', 'são': 'Sao Paulo', toronto: 'Toronto', montreal: 'Toronto', bangla: 'Dhaka', somalia: 'Mogadishu', palestine: 'Gaza', kosovo: 'Tirane', malaysia: 'Kuala Lumpur', nigeria: 'Lagos', utc: 'UTC', 'karachi pakistan': 'Karachi', 'asia/karachi': 'Karachi' };
  const missed = [];
  for (const [t, city] of Object.entries(wanted)) { await type(t); const got = await first(); if (got !== city) missed.push(`${t} gave ${got}`); }
  ok('search finds cities, countries and short names' + (missed.length ? ': ' + missed.join(', ') : ''), !missed.length);
  ok('says it is only for these times, and that they are kept in UTC',/only changes how “last updated” and “last saved” times are shown.*kept in UTC/.test(await g(`S('#dlg-zone').innerText.replace(/\\s+/g,' ')`)));
  await type('lahore');
  ok('says why it matched', await g(`S('.zone-choice small').textContent==='Pakistan · also for Lahore'`));
  await type('zzzz');
  ok('nothing found: says what to try', await first() === '' && /Nothing found/.test(await g(`S('#zone-found').textContent`)));
  await type('');
  ok('empty search offers this device’s time first', /This device/.test(await first()));
  ok('every zone in the list works in this browser, and every extra name belongs to one', await g(`(()=>{const t=COUNTRY_ZONES.split(';').flatMap(l=>l.split(' ').slice(1));return t.length>400&&new Set(t).size===t.length&&t.every(knownZone)&&Object.keys(ZONE_WORDS).every(z=>t.includes(z))})()`));
  await ev(`setv(S('#zone-search'),'tokyo');S('#zone-search').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))`);
  ok('Enter picks the best match', await g(`!S('#dlg-zone').open&&state.zone==='Asia/Tokyo'`));
  await choose('karachi');

  await save('z1.html'); await ev(`S('#btn-close').click()`);
  ok('home page: the draft’s time uses it too', /GMT\+5|PKT/.test(await g(`S('#resume').textContent`)));
  await nav(base); await ev(`byText('Continue').click()`);
  ok('kept in the browser draft', await g(`state.zone==='Asia/Karachi'&&S('#zone-name').textContent==='Karachi time'`));
  await open('z1.html');
  ok('kept in the file', await g(`state.zone==='Asia/Karachi'&&S('#zone-name').textContent==='Karachi time'`) && await date() === there);
  await ev(`S('#btn-history').click()`);
  ok('version history uses it', /GMT\+5|PKT/.test(await g(`S('#history-body').innerText`)));
  await ev(`S('#dlg-history').close()`);
  ok('a protected file does not reveal the zone', !/Karachi|GMT\+5|PKT/.test(fs.readFileSync('z1.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '')) && !fs.readFileSync('z1.html', 'utf8').match(/id="amanah-data">(.*?)<\/script>/s)[1].includes('Karachi'));

  await nav(pathToFileURL(path.resolve('z1.html')).href);
  await ev(`S('#reader-pass').value='abc123';S('#reader-go').click()`); await until(`!S('#reader-view').hidden`);
  ok('family’s view names the zone', /Last saved .*(GMT\+5|PKT)/.test(await g(`S('#reader-view').innerText`)));

  await nav(base); await ev(`byText('Continue').click()`); await choose('');
  ok('can go back to this device’s time', await date() === own);
  await choose('Karachi'); await ev(`S('#btn-close').click();S('#btn-new').click()`);
  ok('a new file starts on this device’s time again', await g(`state.zone===''&&S('#zone-name').textContent.startsWith('This device')`));
  fs.writeFileSync('bad.amanah', JSON.stringify({ app: 'Amanah', version: 1, encrypted: false, savedAt: '2026-06-02T12:00:00Z', zone: 'Mars/Base', data: { me: { nationality: 'A' } } }));
  await open('bad.amanah', null);
  ok('an unknown zone is ignored', await g(`state.zone===''&&state.data.me.nationality==='A'`));
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
  await type('a');
  ok('phone: no sideways overflow', await g(`document.documentElement.scrollWidth<=390`));
};
