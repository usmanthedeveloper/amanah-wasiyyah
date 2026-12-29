// The devices section, and refusing to be shown inside another site.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const options = { securityRules: true };

export default async ({ base, cmd, ev, g, ok, sleep, open, errs }) => {



 await ev(`document.querySelectorAll('#home details.how').forEach(d=>d.open=true)`);
 ok('4 device cards visible',await g(`[...document.querySelectorAll('[data-help=devices] .device')].filter(e=>e.offsetParent).length===4`));
 ok('button named on the page really exists',await g(`S('#btn-open').textContent==='Open my file to edit'`));
 await ev(`S('#devices').scrollIntoView({block:'center'})`);
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:900,deviceScaleFactor:1,mobile:true});await sleep(200);ok('phone: no sideways overflow',await g(`document.documentElement.scrollWidth<=390`));
 await ev(`document.querySelectorAll('[data-help=devices] .device')[2].scrollIntoView({block:'center'})`);

 fs.writeFileSync('frame.html',`<iframe src="${base}" width=900 height=600></iframe>`);await cmd('Page.navigate',{url:pathToFileURL(path.resolve('frame.html')).href});await sleep(900);
 ok('another page cannot embed the site',errs.some(e=>/frame-ancestors/i.test(e))); errs.length=0;
};
