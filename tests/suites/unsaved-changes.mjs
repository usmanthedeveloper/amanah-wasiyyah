// The save button shows when the saved file is behind.

export default async ({ cmd, ev, g, ok, nat, save }) => {
  const button = () => g(`S('#btn-save').textContent+'|'+S('#btn-save').classList.contains('unsaved')`);
  await ev(`S('#btn-new').click()`);
  ok('new and empty: plain', await button() === 'Save file|false');
  await nat('A');
  ok('typed something, never saved: stands out', await button() === 'Save file|true');
  await save('u.html');
  ok('saved: plain again', await button() === 'Save file|false');
  await nat('B');
  ok('changed since: says Save changes', await button() === 'Save changes|true');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 360, height: 700, deviceScaleFactor: 1, mobile: true });
  ok('phone: fits on one line', await g(`(()=>{const b=S('#btn-save');return b.scrollWidth<=b.clientWidth&&b.offsetHeight===S('#btn-print').offsetHeight&&document.documentElement.scrollWidth<=360})()`));
  await ev(`S('#btn-close').click();byText('Continue').click()`);
  ok('still shown after coming back to the draft', (await button()).endsWith('|true'));
  const ratio = await g(`(()=>{const s=getComputedStyle(S('#btn-save')),l=c=>{const v=c.match(/\\d+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]},a=l(s.color),b=l(s.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})()`);
  ok('text is easy to read on the colour', ratio >= 4.5);
};
