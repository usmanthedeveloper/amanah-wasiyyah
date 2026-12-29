// On phones, the chosen tab moves to the middle of the menu.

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

  // Sideways the menu is a list down the left, and the chosen tab is centred up and down.
  const offList = () => g(`(()=>{const r=S('.sidebar'),t=S('.nav-item.active').getBoundingClientRect(),b=r.getBoundingClientRect(),d=t.top+t.height/2-b.top-b.height/2;
    const stuck=(d<0&&r.scrollTop<=1)||(d>0&&r.scrollTop>=r.scrollHeight-r.clientHeight-1);return {d:Math.round(Math.abs(d)),stuck,seen:t.top>=b.top-1&&t.bottom<=Math.min(b.bottom,innerHeight)+1}})()`);
  const settledList = async () => { let last = -1; for (let i = 0; i < 40; i++) { const x = await g(`S('.sidebar').scrollTop`); if (x === last) return; last = x; await sleep(70); } };
  await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await ev(`document.querySelectorAll('.nav-item')[10].click()`); await settled();
  await size(844, 390, true); await sleep(300); await settledList();
  ok('sideways: the menu is a list on the left', await g(`matchMedia('(pointer: coarse)').matches&&getComputedStyle(S('#section-nav')).display!=='flex'&&S('.sidebar').getBoundingClientRect().right<=S('#panel').getBoundingClientRect().left+1&&document.documentElement.scrollWidth<=844`));
  ok('turning the phone centres the chosen tab again', (await offList()).d <= 3);
  const wrong = [];
  for (let i = 0; i < count; i++) {
    await ev(`document.querySelectorAll('.nav-item')[${i}].click()`);
    await settledList();
    const o = await offList();
    if (!o.seen || (o.d > 3 && !o.stuck)) wrong.push(i + JSON.stringify(o));
  }
  ok('sideways: every tab is centred, or as near as the ends of the list allow' + (wrong.length ? ': ' + wrong.join(' ') : ''), !wrong.length);
  ok('sideways: the list fits between the top bar and the bottom of the screen', await g(`(()=>{const b=S('.sidebar').getBoundingClientRect();return b.top>=S('.topbar').getBoundingClientRect().bottom-1&&b.bottom<=innerHeight+1})()`));
  await ev(`S('.sidebar').scrollTo({top:0,behavior:'instant'});renderNav()`); await sleep(300);
  ok('a list scrolled by hand is left alone', await g(`S('.sidebar').scrollTop===0`));
  await cmd('Emulation.setTouchEmulationEnabled', { enabled: false });

  await size(1100, 800, false);
  await ev(`document.querySelectorAll('.nav-item')[3].click()`); await sleep(200);
  ok('computers: still a list down the side, which does not move sideways', await g(`getComputedStyle(S('#section-nav')).display!=='flex'&&S('.sidebar').scrollLeft===0&&S('.sidebar').scrollTop===0&&!S('.sidebar').style.maxHeight&&document.documentElement.scrollLeft===0`));
};
