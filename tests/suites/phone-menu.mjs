// On phones, the chosen tab moves to the middle of the menu row.

export default async ({ cmd, ev, g, until, ok, sleep }) => {
  const size = (width, height, mobile) => cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  // How far the active tab is from the middle, and whether the row could scroll further that way.
  const off = () => g(`(()=>{const r=S('.sidebar'),t=S('.nav-item.active').getBoundingClientRect(),b=r.getBoundingClientRect(),d=t.left+t.width/2-b.left-b.width/2;
    const stuck=(d<0&&r.scrollLeft<=1)||(d>0&&r.scrollLeft>=r.scrollWidth-r.clientWidth-1);return {d:Math.round(Math.abs(d)),stuck,seen:t.left>=b.left-1&&t.right<=b.right+1}})()`);
  const settled = async () => { let last = -1; for (let i = 0; i < 40; i++) { const x = await g(`S('.sidebar').scrollLeft`); if (x === last) return; last = x; await sleep(70); } };

  await size(390, 844, true);
  await ev(`S('#btn-new').click()`);
  const count = await g(`document.querySelectorAll('.nav-item').length`);
  const everyTab = async name => {
    const wrong = [];
    for (let i = 0; i < count; i++) {
      await ev(`document.querySelectorAll('.nav-item')[${i}].click()`);
      await settled();
      const o = await off();
      if (!o.seen || (o.d > 3 && !o.stuck)) wrong.push(i + JSON.stringify(o));
    }
    ok(name + ': every tab is centred, or as near as the ends of the row allow' + (wrong.length ? ': ' + wrong.join(' ') : ''), !wrong.length);
  };
  await everyTab('upright');

  await ev(`document.querySelectorAll('.nav-item')[6].click()`); await settled();
  ok('the tabs before and after can both be seen', await g(`(()=>{const b=S('.sidebar').getBoundingClientRect(),n=document.querySelectorAll('.nav-item'),a=n[5].getBoundingClientRect(),c=n[7].getBoundingClientRect();return a.right>b.left+20&&c.left<b.right-20})()`));
  await ev(`byText('→').click()`); await settled();
  ok('also when using the next button', (await off()).d <= 3);

  await ev(`S('.sidebar').scrollTo({left:0,behavior:'instant'});renderNav()`); await sleep(300);
  ok('a row scrolled by hand is left alone', await g(`S('.sidebar').scrollLeft===0`));
  await ev(`S('#btn-close').click();byText('Continue').click()`); await settled();
  ok('centred again after coming back', (await off()).d <= 3);

  await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await size(844, 390, true);
  ok('sideways: the menu is a row, and all six buttons fit on one line', await g(`matchMedia('(pointer: coarse)').matches&&getComputedStyle(S('#section-nav')).display==='flex'&&new Set([...S('#actions').children].map(b=>b.offsetTop)).size===1&&document.documentElement.scrollWidth<=844`));
  await everyTab('sideways');
  await size(667, 375, true);
  ok('small phone sideways: still fits', await g(`new Set([...S('#actions').children].map(b=>b.offsetTop)).size===1&&[...S('#actions').children].every(b=>b.scrollWidth<=b.clientWidth)&&document.documentElement.scrollWidth<=667`));
  await cmd('Emulation.setTouchEmulationEnabled', { enabled: false });

  await size(1100, 800, false);
  await ev(`document.querySelectorAll('.nav-item')[3].click()`); await sleep(200);
  ok('computers: still a list down the side, which does not move sideways', await g(`getComputedStyle(S('#section-nav')).display!=='flex'&&S('.sidebar').scrollLeft===0&&document.documentElement.scrollLeft===0`));
};
